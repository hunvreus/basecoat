import { getItems, handleItemKey, isDisabled, setActiveItem, toggleItem } from './flat-menu.js';

export function available(element) {
  return !isDisabled(element) && !element.closest('[hidden], [inert], [aria-hidden="true"]')
    && element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
}

export function ownsMenuKey(menu, target) {
  if (!menu) return false;
  if (target === menu) return true;
  const item = target.closest('[role^="menuitem"]');
  return item && menu.contains(item) &&
    target.closest('[role="menu"], dialog[open], input, textarea, select, [contenteditable="true"]') === menu;
}

// One session per open panel. The owning component positions it and manages focus on close.
export function activatePanel(menu, onSelect, initialSelection) {
  const controller = new AbortController();
  const { signal } = controller;
  const state = { menu, popover: menu, items: [], activeIndex: -1 };

  function refresh() {
    const previous = state.items[state.activeIndex];
    setActiveItem(state, -1);
    state.items = getItems(menu).filter(el => el.closest('[role="menu"]') === menu && available(el));
    setActiveItem(state, state.items.indexOf(previous));
  }
  refresh();
  if (state.items.length && initialSelection) {
    setActiveItem(state, initialSelection === 'last' ? state.items.length - 1 : 0);
  }
  menu.addEventListener('keydown', event => {
    if (event.defaultPrevented || !ownsMenuKey(menu, event.target)) return;
    refresh();
    if (event.target !== menu) {
      setActiveItem(state, state.items.indexOf(event.target.closest('[role^="menuitem"]')));
      menu.focus({ preventScroll: true });
    }
    handleItemKey(state, event);
  }, { signal });
  menu.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const index = state.items.indexOf(event.target.closest('[role^="menuitem"]'));
    if (index !== state.activeIndex) setActiveItem(state, index);
  }, { signal });
  menu.addEventListener('pointerleave', () => setActiveItem(state, -1), { signal });
  menu.addEventListener('click', event => {
    const item = event.target.closest('[role^="menuitem"]');
    if (!item || item.closest('[role="menu"]') !== menu) return;
    if (!available(item)) {
      event.preventDefault();
      return;
    }
    toggleItem(item);
    onSelect();
  }, { signal });
  menu.focus({ preventScroll: true });
  return {
    refresh,
    destroy() {
      controller.abort();
      setActiveItem(state, -1);
    },
  };
}
