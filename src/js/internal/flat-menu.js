import { ensureId } from './ensure-id.js';

export const isDisabled = (item) =>
  item.matches(':disabled, [disabled], [aria-disabled="true"]');

export const setActiveItem = (state, index) => {
  if (state.activeIndex > -1 && state.items[state.activeIndex]) {
    state.items[state.activeIndex].classList.remove('active');
  }
  state.activeIndex = index;
  if (state.activeIndex > -1 && state.items[state.activeIndex]) {
    const activeItem = state.items[state.activeIndex];
    activeItem.classList.add('active');
    ensureId(activeItem, 'basecoat-menu-item');
    state.menu.setAttribute('aria-activedescendant', activeItem.id);
  } else {
    state.menu.removeAttribute('aria-activedescendant');
  }
};

export function revealItem(state, index) {
  setActiveItem(state, index);
  const { popover } = state;
  if (popover.scrollHeight <= popover.clientHeight) return;
  // The opening scale affects client rectangles, but scrollTop uses layout pixels.
  const rect = popover.getBoundingClientRect();
  if (!rect.height) return;
  const scale = rect.height / popover.offsetHeight;
  const item = state.items[index].getBoundingClientRect();
  const top = rect.top + popover.clientTop * scale;
  const bottom = top + popover.clientHeight * scale;
  if (item.top < top) popover.scrollTop -= Math.ceil((top - item.top) / scale);
  else if (item.bottom > bottom) popover.scrollTop += Math.ceil((item.bottom - bottom) / scale);
}

export function handleItemKey(state, event, afterActivate) {
  if (!state.items.length) {
    if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
    return;
  }

  if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing) {
    event.preventDefault();
    const key = event.key.toLocaleLowerCase();
    const now = Date.now();
    state.search = now - (state.searchAt || 0) > 700 ? key : (state.search || '') + key;
    state.searchAt = now;
    const repeated = [...state.search].every(char => char === key);
    const query = repeated ? key : state.search;
    const start = repeated ? state.activeIndex + 1 : Math.max(state.activeIndex, 0);
    for (let offset = 0; offset < state.items.length; offset++) {
      const index = (start + offset) % state.items.length;
      const item = state.items[index];
      if ((item.getAttribute('aria-label') || item.textContent.trim()).toLocaleLowerCase().startsWith(query)) {
        revealItem(state, index);
        return true;
      }
    }
    return;
  }

  let nextIndex = state.activeIndex;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    nextIndex = state.activeIndex === -1 ? 0 : Math.min(state.activeIndex + 1, state.items.length - 1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    nextIndex = state.activeIndex === -1 ? state.items.length - 1 : Math.max(state.activeIndex - 1, 0);
  } else if (event.key === 'Home') {
    event.preventDefault();
    nextIndex = 0;
  } else if (event.key === 'End') {
    event.preventDefault();
    nextIndex = state.items.length - 1;
  } else if (['Enter', ' '].includes(event.key)) {
    event.preventDefault();
    if (state.activeIndex < 0) return;
    state.items[state.activeIndex].click();
    afterActivate?.();
    return;
  } else {
    return;
  }

  if (nextIndex !== state.activeIndex) revealItem(state, nextIndex);
  return true;
}

export function toggleItem(menuItem) {
  if (menuItem.getAttribute('role') === 'menuitemcheckbox') {
    menuItem.setAttribute('aria-checked', menuItem.getAttribute('aria-checked') !== 'true');
  } else if (menuItem.getAttribute('role') === 'menuitemradio') {
    const groupSelector = '[role="group"], [role="menu"]';
    const group = menuItem.closest(groupSelector);
    group?.querySelectorAll('[role="menuitemradio"]').forEach((item) => {
      if (item.closest(groupSelector) === group) item.setAttribute('aria-checked', item === menuItem ? 'true' : 'false');
    });
  }
}
