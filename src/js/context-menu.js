import { ownsMenuKey, activatePanel } from './internal/menu-panel.js';

function init(root) {
  if (root.dataset.contextMenuInitialized) return;
  const target = root.firstElementChild;
  const menu = target?.nextElementSibling;
  if (!menu?.matches('[role="menu"][popover="manual"]')) return;
  const buttonTarget = target.matches('button:not([role]), [role="button"]');
  const nativePopover = typeof menu.showPopover === 'function';
  const controller = new AbortController();
  const { signal } = controller;
  let session;
  let openListeners;
  let invoker;
  let keyboardInvocation = false;

  function close(restoreFocus = true) {
    if (!session) return;
    const shouldRestore = restoreFocus && (menu.contains(document.activeElement) || document.activeElement === document.body);
    session.destroy();
    session = null;
    openListeners.abort();
    keyboardInvocation = false;
    if (buttonTarget) target.setAttribute('aria-expanded', 'false');
    if (nativePopover && menu.matches(':popover-open')) menu.hidePopover();
    menu.hidden = true;
    if (shouldRestore && invoker?.isConnected) invoker.focus({ preventScroll: true });
  }

  function open(source, point) {
    close(false);
    invoker = source;
    document.dispatchEvent(new CustomEvent('basecoat:popover', { detail: { source: root } }));
    if (buttonTarget) target.setAttribute('aria-expanded', 'true');
    // Clear the previous geometry before the first style flush: `auto` to a length never
    // transitions, so a style pack's transition cannot animate the panel from its old spot.
    menu.style.left = menu.style.top = menu.style.transformOrigin = '';
    menu.hidden = false;
    if (nativePopover) menu.showPopover();
    const anchor = source.getBoundingClientRect();
    const rtl = getComputedStyle(target).direction === 'rtl';
    const x = point?.x ?? (rtl ? anchor.right : anchor.left);
    const y = point?.y ?? anchor.bottom;
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const bounds = document.documentElement;
    let left = rtl ? x - width : x;
    if (left + width > bounds.clientWidth - 4) left = x - width;
    else if (left < 4) left = x;
    let top = y + height > bounds.clientHeight - 4 ? (point?.y ?? anchor.top) - height : y;
    left = Math.max(4, Math.min(left, bounds.clientWidth - width - 4));
    top = Math.max(4, Math.min(top, bounds.clientHeight - height - 4));
    // A top-layer panel is fixed to the viewport. The legacy fallback is absolute within the
    // relatively positioned root, so offset by its padding box instead of probing the panel.
    let originX = 0;
    let originY = 0;
    if (!(nativePopover && menu.matches(':popover-open'))) {
      const rect = root.getBoundingClientRect();
      originX = rect.left + root.clientLeft;
      originY = rect.top + root.clientTop;
    }
    menu.style.left = `${left - originX}px`;
    menu.style.top = `${top - originY}px`;
    menu.style.transformOrigin = `${Math.max(0, Math.min(width, x - left))}px ${Math.max(0, Math.min(height, y - top))}px`;
    session = activatePanel(menu, () => close(), point ? null : 'first');
    openListeners = new AbortController();
    const options = { signal: openListeners.signal };
    document.addEventListener('pointerdown', event => {
      keyboardInvocation = false;
      if (menu.contains(event.target)) return;
      if (target.contains(event.target)) {
        if (event.button === 2) return;
        if (event.button === 0) {
          const currentSession = session;
          document.addEventListener('click', click => {
            if (session === currentSession && !menu.contains(click.target)) close(false);
          }, { ...options, once: true });
          return;
        }
      }
      close(false);
    }, { ...options, capture: true });
    document.addEventListener('scroll', event => {
      if (!menu.contains(event.target)) close();
    }, { ...options, capture: true });
    window.addEventListener('resize', () => close(), options);
    document.addEventListener('focusin', event => {
      if (!root.contains(event.target)) close(false);
    }, options);
    document.addEventListener('basecoat:popover', event => {
      if (!root.contains(event.detail.source)) close(false);
    }, options);
  }

  function accepts(event) {
    return event.target.closest('.context-menu') === root && target.contains(event.target)
      && !event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [disabled], [aria-disabled="true"]');
  }

  root.addEventListener('contextmenu', event => {
    if (session && menu.contains(event.target)) {
      event.preventDefault();
      return;
    }
    if (!accepts(event)) return;
    event.preventDefault();
    if (keyboardInvocation) return;
    const focusable = event.target.closest('button, a[href], [tabindex]');
    open(focusable && target.contains(focusable) ? focusable : target, { x: event.clientX, y: event.clientY });
  }, { signal });
  root.addEventListener('keydown', event => {
    if (event.defaultPrevented) return;
    if ((event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) && accepts(event)) {
      event.preventDefault();
      open(event.target);
      keyboardInvocation = true;
    } else if (session && ownsMenuKey(menu, event.target)) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === 'Tab') close();
    }
  }, { signal });
  menu.setAttribute('tabindex', '-1');
  menu.hidden = true;
  if (buttonTarget) target.setAttribute('aria-expanded', 'false');
  root.open = () => open(target);
  root.close = () => close();
  root.refresh = () => session?.refresh();
  root._destroy = () => {
    close(false);
    controller.abort();
    delete root.open;
    delete root.close;
    delete root.refresh;
  };
  root.dataset.contextMenuInitialized = 'true';
  root.dispatchEvent(new CustomEvent('basecoat:initialized'));
}

window.basecoat?.register('context-menu', { selector: '.context-menu:not([data-context-menu-initialized])', init });
