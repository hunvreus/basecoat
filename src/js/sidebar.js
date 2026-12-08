(() => {
  const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]';
  const getFocusable = (el) => [...(el?.querySelectorAll(FOCUSABLE) || [])].filter(
    (node) => node.tabIndex >= 0 && !node.closest('[hidden], [inert], [aria-hidden="true"]') && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden'
  );

  const initSidebar = (sidebarComponent) => {
    if (sidebarComponent.dataset.sidebarInitialized && typeof sidebarComponent.toggle === 'function') return;

    const initialOpen = sidebarComponent.hasAttribute('data-initial-open')
      ? sidebarComponent.dataset.initialOpen !== 'false'
      : sidebarComponent.getAttribute('aria-hidden') !== 'true';
    const parsedBreakpoint = parseInt(sidebarComponent.dataset.breakpoint, 10);
    const breakpoint = Number.isNaN(parsedBreakpoint) ? 768 : parsedBreakpoint;
    const mediaQuery = breakpoint > 0 && window.matchMedia
      ? window.matchMedia(`(width < ${breakpoint}px)`)
      : null;

    let desktopOpen = initialOpen;
    let mobileOpen = sidebarComponent.dataset.initialMobileOpen === 'true';
    let opener;
    const inertSiblings = new Set();
    const isMobile = () => Boolean(mediaQuery?.matches);
    const isOpen = () => (isMobile() ? mobileOpen : desktopOpen);
    const getNav = () => sidebarComponent.querySelector(':scope > nav');

    const clearBackgroundInert = () => {
      for (const el of inertSiblings) el.inert = false;
      inertSiblings.clear();
    };

    const setBackgroundInert = (active) => {
      clearBackgroundInert();
      if (!active) return;
      let current = sidebarComponent;
      while (current && current !== document.body && current.parentElement) {
        for (const sibling of current.parentElement.children) {
          if (sibling !== current && !sibling.inert && sibling.tagName !== 'SCRIPT' && sibling.tagName !== 'STYLE') {
            sibling.inert = true;
            inertSiblings.add(sibling);
          }
        }
        current = current.parentElement;
      }
    };

    const updateState = () => {
      const open = isOpen();
      sidebarComponent.setAttribute('aria-hidden', String(!open));
      if (sidebarComponent.id) {
        for (const trigger of document.querySelectorAll(`button[aria-controls~="${CSS.escape(sidebarComponent.id)}"]`)) {
          trigger.setAttribute('aria-expanded', String(open));
        }
      }
      sidebarComponent.toggleAttribute('inert', !open);
      setBackgroundInert(isMobile() && open);
    };

    const focusSidebar = () => {
      const nav = getNav();
      if (!nav) return;
      const focusables = getFocusable(nav);
      const current = nav.querySelector('[aria-current="page"]');
      const target = (current && focusables.includes(current)) ? current : focusables[0];
      if (target) target.focus();
      else {
        if (!nav.hasAttribute('tabindex')) nav.tabIndex = -1;
        nav.focus({ preventScroll: true });
      }
    };

    const setState = (state, restoreFocus = false) => {
      const next = Boolean(state);
      const mobile = isMobile();
      const prev = mobile ? mobileOpen : desktopOpen;
      const focusInside = sidebarComponent.contains(document.activeElement);

      if (mobile) {
        if (next && !prev) opener = document.activeElement instanceof HTMLElement && !focusInside ? document.activeElement : null;
        mobileOpen = next;
      } else {
        desktopOpen = next;
      }

      updateState();

      if (mobile && next && !prev) {
        focusSidebar();
      } else if (mobile && !next && prev && (restoreFocus || focusInside)) {
        if (opener?.isConnected && opener !== document.body && !sidebarComponent.contains(opener)) opener.focus({ preventScroll: true });
        else if (focusInside) document.activeElement.blur();
        opener = null;
      } else if (!next && focusInside) {
        document.activeElement.blur();
      }
    };

    sidebarComponent.open = () => setState(true);
    sidebarComponent.close = () => setState(false);
    sidebarComponent.toggle = () => setState(!isOpen());

    const handleClick = (event) => {
      const nav = getNav();
      if (isMobile() && event.target.closest('a, button') && !event.target.closest('[data-keep-mobile-sidebar-open]')) {
        setState(false);
      } else if (event.target === sidebarComponent || (nav && !nav.contains(event.target))) {
        setState(false, isMobile());
      }
    };

    const handleKeydown = (event) => {
      if (!isMobile() || !mobileOpen || event.defaultPrevented || document.querySelector('dialog:modal')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setState(false, true);
      } else if (event.key === 'Tab') {
        const focusables = getFocusable(getNav());
        event.preventDefault();
        if (!focusables.length) return focusSidebar();
        const index = focusables.indexOf(document.activeElement);
        const next = index === -1
          ? focusables[event.shiftKey ? focusables.length - 1 : 0]
          : focusables[(index + (event.shiftKey ? -1 : 1) + focusables.length) % focusables.length];
        next.focus();
      }
    };

    const handleMediaChange = () => {
      const focusInside = sidebarComponent.contains(document.activeElement);
      updateState();
      if (!isOpen() && focusInside) document.activeElement.blur();
    };

    mediaQuery?.addEventListener('change', handleMediaChange);
    document.addEventListener('keydown', handleKeydown);
    sidebarComponent.addEventListener('click', handleClick);

    sidebarComponent._destroy = () => {
      clearBackgroundInert();
      mediaQuery?.removeEventListener('change', handleMediaChange);
      document.removeEventListener('keydown', handleKeydown);
      sidebarComponent.removeEventListener('click', handleClick);
      delete sidebarComponent.open;
      delete sidebarComponent.close;
      delete sidebarComponent.toggle;
    };

    updateState();
    sidebarComponent.dataset.sidebarInitialized = 'true';
    sidebarComponent.dispatchEvent(new CustomEvent('basecoat:initialized'));
  };

  if (window.basecoat) {
    window.basecoat.register('sidebar', '.sidebar', initSidebar);
  }
})();
