(() => {
  function init(root) {
    if (root.dataset.resizableInitialized) return;
    const getHandle = () => root.children.length === 3 && root.children[1].matches('[role="separator"]')
      ? root.children[1] : null;
    if (!getHandle()) return;
    let handle;
    let controller;
    let min;
    let max;
    let value;
    let drag;
    const inertPanels = new Set();

    const readPercent = (name, fallback) => {
      const raw = handle.getAttribute(name);
      if (!raw?.trim()) return fallback;
      const value = Number(raw);
      return Number.isFinite(value) ? value : fallback;
    };

    function updatePanels() {
      const current = root.children.length === 3 && root.children[1] === handle
        ? [root.firstElementChild, root.lastElementChild] : [];
      for (const panel of inertPanels) {
        if (!current.includes(panel)) {
          panel.inert = false;
          inertPanels.delete(panel);
        }
      }
      current.forEach((panel, index) => {
        const closed = index === 0 ? value === 0 : value === 100;
        if (closed && !panel.inert) {
          panel.inert = true;
          inertPanels.add(panel);
        } else if (!closed && inertPanels.has(panel)) {
          panel.inert = false;
          inertPanels.delete(panel);
        }
      });
    }

    function setSize(percent) {
      if (!handle || !Number.isFinite(percent)) return;
      value = Math.min(max, Math.max(min, Math.round(percent * 10) / 10));
      root.style.setProperty('--_resizable-value', value);
      handle.setAttribute('aria-valuenow', String(value));
      updatePanels();
    }
    const stacked = () => handle.getAttribute('aria-orientation') === 'horizontal';
    const inlineSign = () => getComputedStyle(root).direction === 'rtl' ? -1 : 1;
    function stopDrag() {
      if (!drag) return;
      const { id } = drag;
      drag = null;
      if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
    }

    function startDrag(event) {
      if (drag || !event.isPrimary || event.button !== 0) return;
      const vertical = stacked();
      const axis = vertical ? 'height' : 'width';
      const primary = handle.previousElementSibling;
      const secondary = handle.nextElementSibling;
      if (!primary || !secondary) return;
      const length = primary.getBoundingClientRect()[axis] + secondary.getBoundingClientRect()[axis];
      if (!length) return;
      event.preventDefault();
      handle.focus({ preventScroll: true });
      handle.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId, vertical, length, value,
        origin: vertical ? event.clientY : event.clientX,
        sign: vertical ? 1 : inlineSign(),
      };
    }

    function moveDrag(event) {
      if (event.pointerId !== drag?.id) return;
      const delta = (drag.vertical ? event.clientY : event.clientX) - drag.origin;
      setSize(drag.value + delta * drag.sign * 100 / drag.length);
    }

    function endDrag(event) {
      if (event.pointerId === drag?.id) stopDrag();
    }

    function onKeyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      let next;
      switch (event.key) {
        case 'Home': next = min; break;
        case 'End': next = max; break;
        case 'ArrowLeft': if (stacked()) return; next = value - 5 * inlineSign(); break;
        case 'ArrowRight': if (stacked()) return; next = value + 5 * inlineSign(); break;
        case 'ArrowUp': if (!stacked()) return; next = value - 5; break;
        case 'ArrowDown': if (!stacked()) return; next = value + 5; break;
        default: return;
      }
      event.preventDefault();
      setSize(next);
    }

    function refresh() {
      const next = getHandle();
      if (next !== handle) {
        stopDrag();
        controller?.abort();
        handle = next;
        if (!handle) return updatePanels();
        controller = new AbortController();
        const { signal } = controller;
        handle.addEventListener('pointerdown', startDrag, { signal });
        handle.addEventListener('pointermove', moveDrag, { signal });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
          handle.addEventListener(type, endDrag, { signal });
        }
        handle.addEventListener('keydown', onKeyDown, { signal });
      }
      if (!handle) return;
      min = readPercent('aria-valuemin', 0);
      max = readPercent('aria-valuemax', 100);
      if (min < 0 || max > 100 || min >= max) {
        min = 0;
        max = 100;
      }
      handle.tabIndex = 0;
      if (!handle.hasAttribute('aria-orientation')) handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('aria-valuemin', String(min));
      handle.setAttribute('aria-valuemax', String(max));
      setSize(readPercent('aria-valuenow', value));
    }

    const startingSize = Number(getComputedStyle(root).getPropertyValue('--resizable-size').trim() || 50);
    value = Number.isFinite(startingSize) ? startingSize : 50;
    refresh();
    const observer = new MutationObserver(records => {
      if (records.some(record => record.type === 'childList' && record.target === root)) refresh();
      else if (records.some(record => record.type === 'attributes' && record.target.parentElement === root)) updatePanels();
    });
    observer.observe(root, { childList: true, attributes: true, attributeFilter: ['inert'], subtree: true });
    root.refresh = refresh;
    root.setSize = percent => {
      // A caller can replace the separator and resize before the observer runs.
      if (getHandle() !== handle) refresh();
      setSize(percent);
    };
    root._destroy = () => {
      stopDrag();
      controller?.abort();
      observer.disconnect();
      root.style.removeProperty('--_resizable-value');
      for (const panel of inertPanels) panel.inert = false;
      delete root.refresh;
      delete root.setSize;
    };
    root.dataset.resizableInitialized = 'true';
    root.dispatchEvent(new CustomEvent('basecoat:initialized'));
  }

  window.basecoat?.register('resizable', '.resizable:not([data-resizable-initialized])', init);
})();
