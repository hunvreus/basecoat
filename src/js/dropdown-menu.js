import { handleItemKey, isDisabled, setActiveItem } from './internal/flat-menu.js';
import { getItems, guardMenuClick, ownsMenuKey, selectMenuItem } from './internal/menu-panel.js';

(() => {
  const states = new WeakMap();
  const getElements = (root) => {
    const trigger = root.querySelector(':scope > button');
    const popover = root.querySelector(':scope > [data-popover]');
    const menu = popover ? popover.querySelector('[role="menu"]') : null;
    return { trigger, popover, menu };
  };

  const refreshDropdownMenu = (root) => {
    const state = states.get(root);
    if (!state) return;

    const elements = getElements(root);
    if (!elements.trigger || !elements.popover || !elements.menu) {
      const missing = [];
      if (!elements.trigger) missing.push('trigger');
      if (!elements.popover) missing.push('popover');
      if (!elements.menu) missing.push('menu');
      console.error(`Dropdown menu refresh failed. Missing element(s): ${missing.join(', ')}`, root);
      return;
    }

    const previous = state.items[state.activeIndex];
    if (state.menu) setActiveItem(state, -1);
    Object.assign(state, elements);
    state.items = getItems(state.menu);
    setActiveItem(state, state.items.indexOf(previous));
  };

  const closePopover = (state, focusOnTrigger = true) => {
    if (state.trigger.getAttribute('aria-expanded') === 'false') return;
    state.trigger.setAttribute('aria-expanded', 'false');
    state.search = '';
    state.popover.setAttribute('aria-hidden', 'true');
    state.pointerSelection = false;
    if (focusOnTrigger) state.trigger.focus();
    setActiveItem(state, -1);
  };

  const openPopover = (root, state, initialSelection) => {
    document.dispatchEvent(new CustomEvent('basecoat:popover', { detail: { source: root } }));
    state.pointerSelection = false;
    state.trigger.setAttribute('aria-expanded', 'true');
    state.popover.setAttribute('aria-hidden', 'false');
    root.refresh();
    if (!root.contains(document.activeElement)) state.trigger.focus({ preventScroll: true });
    const focusedOnOpen = document.activeElement;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (state.trigger.getAttribute('aria-expanded') === 'true' && document.activeElement === focusedOnOpen) {
        state.menu.focus({ preventScroll: true });
      }
    }));

    if (initialSelection && state.items.length > 0) {
      setActiveItem(state, initialSelection === 'last' ? state.items.length - 1 : 0);
    }
  };

  const initDropdownMenu = (root) => {
    if (root.dataset.dropdownMenuInitialized) return;

    const state = { activeIndex: -1, items: [] };
    states.set(root, state);
    root.refresh = () => refreshDropdownMenu(root);

    refreshDropdownMenu(root);
    if (!state.trigger || !state.popover || !state.menu) {
      states.delete(root);
      delete root.refresh;
      return;
    }

    if (!state.menu.hasAttribute('tabindex')) state.menu.setAttribute('tabindex', '-1');

    root.open = (initialSelection) => openPopover(root, state, initialSelection === 'last' ? 'last' : 'first');
    root.close = (focusOnTrigger = true) => closePopover(state, focusOnTrigger);
    root.toggle = () => state.trigger.getAttribute('aria-expanded') === 'true' ? root.close() : root.open();

    const handleTriggerClick = (event) => {
      if (state.trigger.getAttribute('aria-expanded') === 'true') root.close();
      else openPopover(root, state, event.detail === 0 ? 'first' : false);
    };

    const handleKeydown = (event) => {
      const isExpanded = state.trigger.getAttribute('aria-expanded') === 'true';

      if (event.key === 'Escape') {
        if (!isExpanded || event.defaultPrevented) return;
        const dialog = event.target.closest('dialog[open]');
        if (dialog && root.contains(dialog) && dialog.matches(':modal')) return;
        event.preventDefault();
        event.stopPropagation();
        root.close();
        return;
      }

      if (isExpanded && event.target !== state.trigger && !ownsMenuKey(state.menu, event.target)) return;

      if (isExpanded && event.key === 'Tab') {
        state.trigger.focus({ preventScroll: true });
        root.close(false);
        return;
      }

      if (!isExpanded) {
        if (event.target !== state.trigger) return;
        if (['Enter', ' '].includes(event.key)) {
          event.preventDefault();
          root.open();
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          root.open('first');
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          root.open('last');
        }
        return;
      }

      root.refresh();
      if (event.target !== state.menu && event.target !== state.trigger) {
        setActiveItem(state, state.items.indexOf(event.target.closest('[role^="menuitem"]')));
        state.menu.focus({ preventScroll: true });
      }
      if (handleItemKey(state, event, root.close)) state.pointerSelection = false;
    };

    const handleMenuMousemove = (event) => {
      const menuItem = event.target.closest('[role^="menuitem"]');
      if (menuItem && !isDisabled(menuItem) && state.items.includes(menuItem)) {
        const index = state.items.indexOf(menuItem);
        state.pointerSelection = true;
        if (index !== state.activeIndex) setActiveItem(state, index);
      }
    };

    const handleMenuMouseleave = () => {
      if (state.pointerSelection) setActiveItem(state, -1);
      state.pointerSelection = false;
    };
    const handleMenuClick = (event) => {
      if (selectMenuItem(state.menu, event)) root.close();
    };

    const handleDocumentClick = (event) => {
      if (!root.contains(event.target)) root.close(false);
    };

    const handleDocumentPopover = (event) => {
      if (!root.contains(event.detail.source)) root.close(false);
    };

    state.trigger.addEventListener('click', handleTriggerClick);
    root.addEventListener('keydown', handleKeydown);
    state.menu.addEventListener('mousemove', handleMenuMousemove);
    state.menu.addEventListener('mouseleave', handleMenuMouseleave);
    state.menu.addEventListener('click', handleMenuClick);
    state.menu.addEventListener('click', guardMenuClick, true);
    state.menu.addEventListener('auxclick', guardMenuClick, true);
    document.addEventListener('click', handleDocumentClick);
    document.addEventListener('basecoat:popover', handleDocumentPopover);

    root._destroy = () => {
      closePopover(state, false);
      state.trigger.removeEventListener('click', handleTriggerClick);
      root.removeEventListener('keydown', handleKeydown);
      state.menu.removeEventListener('mousemove', handleMenuMousemove);
      state.menu.removeEventListener('mouseleave', handleMenuMouseleave);
      state.menu.removeEventListener('click', handleMenuClick);
      state.menu.removeEventListener('click', guardMenuClick, true);
      state.menu.removeEventListener('auxclick', guardMenuClick, true);
      document.removeEventListener('click', handleDocumentClick);
      document.removeEventListener('basecoat:popover', handleDocumentPopover);
      states.delete(root);
      delete root.refresh;
      delete root.open;
      delete root.close;
      delete root.toggle;
    };

    state.trigger.setAttribute('aria-expanded', 'false');
    state.popover.setAttribute('aria-hidden', 'true');
    root.dataset.dropdownMenuInitialized = 'true';
    root.dispatchEvent(new CustomEvent('basecoat:initialized'));
  };

  if (window.basecoat) {
    window.basecoat.register('dropdown-menu', {
      selector: '.dropdown-menu:not([data-dropdown-menu-initialized])',
      init: initDropdownMenu,
      refresh: refreshDropdownMenu,
    });
  }
})();
