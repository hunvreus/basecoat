(() => {
  const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]';
  const isFocusable = node => node.tabIndex >= 0 && !node.closest('[hidden], [inert], [aria-hidden="true"]')
    && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';

  const nextFocusable = (nav, from, backwards = false) => {
    const items = [...nav.querySelectorAll(FOCUSABLE)];
    if (backwards) items.reverse();
    const index = items.indexOf(from);
    const start = index !== -1 && isFocusable(from) ? index + 1 : 0;
    for (let i = 0; i < items.length; i++) {
      const item = items[(start + i) % items.length];
      if (isFocusable(item)) return item;
    }
  };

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
    const isMobile = () => Boolean(mediaQuery?.matches);
    const isOpen = () => (isMobile() ? mobileOpen : desktopOpen);
    const getNav = () => sidebarComponent.querySelector(':scope > nav');

    const updateState = () => {
      const open = isOpen();
      sidebarComponent.setAttribute('aria-hidden', String(!open));
      if (sidebarComponent.id) {
        for (const trigger of document.querySelectorAll(`button[aria-controls~="${CSS.escape(sidebarComponent.id)}"]`)) {
          trigger.setAttribute('aria-expanded', String(open));
        }
      }
      sidebarComponent.toggleAttribute('inert', !open);
    };

    const focusSidebar = (from, backwards) => {
      const nav = getNav();
      if (!nav) return;
      const current = !from && nav.querySelector('[aria-current="page"]');
      const target = current && current.matches(FOCUSABLE) && isFocusable(current)
        ? current : nextFocusable(nav, from, backwards);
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
      if (event.key !== 'Escape' && event.key !== 'Tab') return;
      if (!isMobile() || !mobileOpen || event.defaultPrevented || document.querySelector('dialog:modal')) return;
      event.preventDefault();
      if (event.key === 'Escape') {
        setState(false, true);
      } else focusSidebar(document.activeElement, event.shiftKey);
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
