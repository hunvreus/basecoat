import { handleItemKey, isDisabled, revealItem, setActiveItem, toggleItem } from './flat-menu.js';

export function available(element) {
  return !isDisabled(element) && !element.closest('[hidden], [inert], [aria-hidden="true"]')
    && element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
}

export function getItems(menu) {
  return Array.from(menu.querySelectorAll('[role^="menuitem"]'))
    .filter(item => item.closest('[role="menu"]') === menu && available(item));
}

export function guardMenuClick(event) {
  const item = event.target.closest('[role^="menuitem"]');
  if (!item || item.closest('[role="menu"]') !== event.currentTarget || available(item)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

export function selectMenuItem(menu, event) {
  const item = event.target.closest('[role^="menuitem"]');
  if (!item || item.closest('[role="menu"]') !== menu) return false;
  if (!available(item)) {
    event.preventDefault();
    return false;
  }
  toggleItem(item);
  return true;
}

export function ownsMenuKey(menu, target) {
  if (!menu) return false;
  if (target === menu) return true;
  const item = target.closest('[role^="menuitem"]');
  return item && !target.isContentEditable && menu.contains(item) &&
    target.closest('[role="menu"], dialog[open], input, textarea, select') === menu;
}

// One session per open panel. The owning component positions it and manages focus on close.
export function activatePanel(menu, onSelect, initialSelection) {
  const controller = new AbortController();
  const { signal } = controller;
  const state = { menu, popover: menu, items: [], activeIndex: -1 };
  let pointerSelection = false;

  function refresh() {
    const previous = state.items[state.activeIndex];
    setActiveItem(state, -1);
    state.items = getItems(menu);
    setActiveItem(state, state.items.indexOf(previous));
  }
  refresh();
  if (state.items.length && initialSelection) {
    revealItem(state, initialSelection === 'last' ? state.items.length - 1 : 0);
  }
  menu.addEventListener('keydown', event => {
    if (event.defaultPrevented || !ownsMenuKey(menu, event.target)) return;
    refresh();
    if (event.target !== menu) {
      setActiveItem(state, state.items.indexOf(event.target.closest('[role^="menuitem"]')));
      menu.focus({ preventScroll: true });
    }
    if (handleItemKey(state, event)) pointerSelection = false;
  }, { signal });
  menu.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const index = state.items.indexOf(event.target.closest('[role^="menuitem"]'));
    if (index === -1 && !pointerSelection) return;
    pointerSelection = index !== -1;
    if (index !== state.activeIndex) setActiveItem(state, index);
  }, { signal });
  menu.addEventListener('pointerleave', () => {
    if (pointerSelection) setActiveItem(state, -1);
    pointerSelection = false;
  }, { signal });
  menu.addEventListener('click', guardMenuClick, { capture: true, signal });
  menu.addEventListener('auxclick', guardMenuClick, { capture: true, signal });
  menu.addEventListener('click', event => {
    if (selectMenuItem(menu, event)) onSelect();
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
