export const isDisabled = (item) =>
  item.hasAttribute('disabled') || item.getAttribute('aria-disabled') === 'true';

let nextItemId = 0;

export const getItems = (menu) => Array.from(menu.querySelectorAll('[role^="menuitem"]')).filter(item => !isDisabled(item));

export const setActiveItem = (state, index) => {
  if (state.activeIndex > -1 && state.items[state.activeIndex]) {
    state.items[state.activeIndex].classList.remove('active');
  }
  state.activeIndex = index;
  if (state.activeIndex > -1 && state.items[state.activeIndex]) {
    const activeItem = state.items[state.activeIndex];
    activeItem.classList.add('active');
    if (!activeItem.id) {
      let id;
      do { id = `basecoat-menu-item-${++nextItemId}`; }
      while (document.getElementById(id));
      activeItem.id = id;
    }
    state.menu.setAttribute('aria-activedescendant', activeItem.id);
  } else {
    state.menu.removeAttribute('aria-activedescendant');
  }
};

function revealItem(state, index) {
  setActiveItem(state, index);
  const item = state.items[index];
  const itemRect = item.getBoundingClientRect();
  const popoverRect = state.popover.getBoundingClientRect();
  if (itemRect.top < popoverRect.top) state.popover.scrollTop -= popoverRect.top - itemRect.top;
  else if (itemRect.bottom > popoverRect.bottom) state.popover.scrollTop += itemRect.bottom - popoverRect.bottom;
}

export function handleItemKey(state, event, afterActivate) {
  if (state.items.length === 0) return;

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
        break;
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
}

export function toggleItem(menuItem) {
  if (menuItem.getAttribute('role') === 'menuitemcheckbox') {
    menuItem.setAttribute('aria-checked', menuItem.getAttribute('aria-checked') !== 'true');
  } else if (menuItem.getAttribute('role') === 'menuitemradio') {
    const group = menuItem.closest('[role="group"], [role="menu"]');
    group?.querySelectorAll('[role="menuitemradio"]').forEach((item) => {
      if (!isDisabled(item)) item.setAttribute('aria-checked', item === menuItem ? 'true' : 'false');
    });
  }
}
