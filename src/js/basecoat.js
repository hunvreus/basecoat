(() => {
  const componentRegistry = {};
  let componentSelector;
  let observer = null;
  // Mutation deferral: observer records are queued here and processed against the
  // live DOM, immediately when no lease is held, or when the last lease is released.
  let activeLeases = 0;
  let processing = false;
  const queuedAdded = new Set();
  const queuedRemoved = new Set();
  const initializedInBatch = new Map();
  const liveInstances = new WeakMap();

  const isLiveInstance = (element, componentName) =>
    liveInstances.get(element) === componentName || typeof element._destroy === 'function';

  const clearStaleInSubtree = (rootNode) => {
    const clean = (element) => {
      const name = element.dataset?.basecoatComponent;
      if (!name || isLiveInstance(element, name)) return;
      element.removeAttribute(`data-${name}-initialized`);
      delete element.dataset.basecoatComponent;
    };
    if (rootNode.nodeType === Node.ELEMENT_NODE && rootNode.hasAttribute('data-basecoat-component')) clean(rootNode);
    if (!rootNode.firstElementChild) return;
    for (const element of rootNode.querySelectorAll('[data-basecoat-component]')) clean(element);
  };

  const registerComponent = (name, selectorOrOptions, initFunction) => {
    const options = typeof selectorOrOptions === 'object'
      ? selectorOrOptions
      : { selector: selectorOrOptions, init: initFunction };

    componentSelector = null;
    componentRegistry[name] = {
      selector: options.selector,
      init: options.init,
      refresh: options.refresh,
    };
  };

  const initComponent = (element, componentName) => {
    const component = componentRegistry[componentName];
    if (!component) return;

    if (liveInstances.get(element) === componentName) {
      element.setAttribute(`data-${componentName}-initialized`, 'true');
      element.dataset.basecoatComponent = componentName;
      return;
    }

    try {
      component.init(element);
      if (element.hasAttribute(`data-${componentName}-initialized`)) {
        element.dataset.basecoatComponent = componentName;
        liveInstances.set(element, componentName);
      }
    } catch (error) {
      console.error(`Failed to initialize ${componentName}:`, error);
      if (typeof element._destroy === 'function') {
        try {
          element._destroy();
        } catch (destroyError) {
          console.error(`Failed to clean up ${componentName} after initialization error:`, destroyError);
        }
      }
      delete element._destroy;
      liveInstances.delete(element);
      element.removeAttribute(`data-${componentName}-initialized`);
      delete element.dataset.basecoatComponent;
    }
  };

  const destroyComponent = (element) => {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) return;
    const componentName = liveInstances.get(element) || element.dataset?.basecoatComponent;
    liveInstances.delete(element);

    if (typeof element._destroy === 'function') {
      try {
        element._destroy();
      } catch (error) {
        console.error('Failed to destroy Basecoat component:', error);
      }
    }

    delete element._destroy;
    if (componentName) element.removeAttribute(`data-${componentName}-initialized`);
    delete element.dataset.basecoatComponent;
  };

  const uniqueElements = (elements) => Array.from(new Set(elements));

  const getComponentElements = (componentName, selector, force = false) => {
    const elements = Array.from(document.querySelectorAll(selector));
    if (force) {
      elements.push(...document.querySelectorAll(`[data-basecoat-component="${componentName}"]`));
    }
    return uniqueElements(elements);
  };

  const initAllComponents = (options = {}) => {
    const force = options.force === true;
    clearStaleInSubtree(document);
    Object.entries(componentRegistry).forEach(([name, { selector }]) => {
      getComponentElements(name, selector, force).forEach((element) => {
        const wasComponent = element.dataset?.basecoatComponent === name;
        if (force) destroyComponent(element);
        if (wasComponent || element.matches(selector)) initComponent(element, name);
      });
    });
  };

  // Keep a partially scanned root queued so release can rescan its final DOM.
  const initNewComponents = (node) => {
    clearStaleInSubtree(node);
    // Reject plain leaves and batches of siblings cheaply. Avoid an extra walk for a single subtree.
    if (!node.firstElementChild || queuedAdded.size > 1) {
      componentSelector ??= Object.values(componentRegistry).map(component => component.selector).join(',');
      if (!componentSelector) return true;
      if (!node.matches(componentSelector) && !node.querySelector(componentSelector)) return true;
    }
    for (const [name, { selector }] of Object.entries(componentRegistry)) {
      if (!initializedInBatch.has(name)) initializedInBatch.set(name, new WeakSet());
      const seen = initializedInBatch.get(name);
      const initialize = (element) => {
        if (element.isConnected && !seen.has(element) && element.matches(selector)) {
          seen.add(element);
          initComponent(element, name);
        }
      };

      initialize(node);
      if (activeLeases || !observer) return false;
      for (const element of node.querySelectorAll(selector)) {
        initialize(element);
        if (activeLeases || !observer) return false;
      }
    }
    return true;
  };

  // Capture removed component roots when the record is seen: a removed subtree can
  // change before the queue is processed, but its initialized instances still need cleanup.
  const queueMutations = (mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node === document.head || document.head?.contains(node)) return;
        queuedAdded.add(node);
      });
      mutation.removedNodes.forEach((node) => {
        if (node.nodeType !== Node.ELEMENT_NODE || node.isConnected) return;
        if (node === document.head) return;
        if (liveInstances.has(node) || node.hasAttribute('data-basecoat-component')) queuedRemoved.add(node);
        if (!node.firstElementChild) return;
        node.querySelectorAll('[data-basecoat-component]').forEach(element => queuedRemoved.add(element));
      });
    });
  };

  // Reconcile queued work with the current DOM: destroy instances that are still
  // detached, then initialize added nodes that are still connected. Stops, leaving the
  // rest queued, if a lifecycle callback acquires a deferral lease.
  const processQueue = () => {
    if (processing || activeLeases) return;
    processing = true;

    try {
      do {
        for (const element of queuedRemoved) {
          if (activeLeases) return;
          queuedRemoved.delete(element);
          if (!element.isConnected) {
            initializedInBatch.get(liveInstances.get(element) || element.dataset?.basecoatComponent)?.delete(element);
            destroyComponent(element);
          }
        }

        if (!observer) {
          queuedAdded.clear();
          return;
        }
        for (const node of queuedAdded) {
          if (activeLeases) return;
          try {
            if (node.isConnected && !initNewComponents(node)) break;
          } catch (error) {
            console.error('Failed to initialize Basecoat components:', error);
          }
          queuedAdded.delete(node);
        }
      } while (!activeLeases && (queuedRemoved.size || queuedAdded.size));
    } finally {
      if (!queuedAdded.size) initializedInBatch.clear();
      processing = false;
    }
  };

  const deferMutations = () => {
    let held = true;
    activeLeases++;

    return () => {
      if (!held) return;
      held = false;
      activeLeases--;
      if (!activeLeases) {
        if (observer) queueMutations(observer.takeRecords());
        processQueue();
      }
    };
  };

  const refreshComponent = (element) => {
    if (!element) return;
    const liveName = liveInstances.get(element);
    if (liveName) {
      element.setAttribute(`data-${liveName}-initialized`, 'true');
      element.dataset.basecoatComponent = liveName;
    }
    if (typeof element.refresh === 'function') {
      element.refresh();
      return;
    }

    const componentName = liveName || element.dataset?.basecoatComponent;
    const component = componentName ? componentRegistry[componentName] : null;
    if (component?.refresh) {
      component.refresh(element);
    }
  };

  const startObserver = () => {
    if (observer) return;

    observer = new MutationObserver((mutations) => {
      queueMutations(mutations);
      processQueue();
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });
  };

  const stopObserver = () => {
    if (!observer) return;
    // Keep records captured during deferral so the final release can clean them up.
    if (activeLeases > 0) queueMutations(observer.takeRecords());
    observer.disconnect();
    observer = null;
  };

  const initRegisteredComponent = (componentName, options = {}) => {
    const component = componentRegistry[componentName];
    if (!component) {
      console.warn(`Component '${componentName}' not found in registry`);
      return;
    }

    const force = options.force === true;
    clearStaleInSubtree(document);
    getComponentElements(componentName, component.selector, force).forEach((element) => {
      const wasComponent = element.dataset?.basecoatComponent === componentName;
      if (force) destroyComponent(element);
      if (wasComponent || element.matches(component.selector)) initComponent(element, componentName);
    });
  };

  const initAllRegisteredComponents = (options = {}) => {
    initAllComponents(options);
  };

  const setTheme = (mode) => {
    const dark = mode === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('themeMode', dark ? 'dark' : 'light'); } catch (_) {}
    document.dispatchEvent(new CustomEvent('basecoat:themechange', { detail: { mode: dark ? 'dark' : 'light' } }));
  };

  const getTheme = () => document.documentElement.classList.contains('dark') ? 'dark' : 'light';

  window.basecoat = {
    register: registerComponent,
    init: initRegisteredComponent,
    initAll: initAllRegisteredComponents,
    refresh: refreshComponent,
    start: startObserver,
    stop: stopObserver,
    deferMutations,
    theme: {
      get: getTheme,
      set: setTheme,
      toggle: () => setTheme(getTheme() === 'dark' ? 'light' : 'dark'),
    },
  };

  document.addEventListener('DOMContentLoaded', () => {
    initAllComponents();
    startObserver();
  });
})();
