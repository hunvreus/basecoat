import { ownsMenuKey, activatePanel, available } from './internal/menu-panel.js';
import { isDisabled } from './internal/flat-menu.js';

function init(root) {
  if (root.dataset.menubarInitialized) return;
  const controller = new AbortController();
  const { signal } = controller;
  let panels = new Map();
  let current;
  let openTrigger;
  let session;
  let scrollFrame;

  function positionPanel() {
    if (!openTrigger) return;
    const panel = panels.get(openTrigger);
    const viewport = document.documentElement.clientWidth;
    const anchor = openTrigger.parentElement.getBoundingClientRect();
    const start = getComputedStyle(root).direction === 'rtl' ? viewport - anchor.right : anchor.left;
    panel.style.setProperty('--_menubar-max-width', `${viewport - 8}px`);
    const offset = Math.max(4 - start, Math.min(-4, viewport - start - panel.offsetWidth - 4));
    panel.style.setProperty('--_menubar-offset', `${offset}px`);
  }
  const resizeObserver = new ResizeObserver(positionPanel);
  function positionAfterScroll() {
    if (scrollFrame != null) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = null;
      positionPanel();
    });
  }

  function select(trigger) {
    if (current) current.tabIndex = -1;
    current = trigger;
    if (current) current.tabIndex = 0;
  }

  function close(restoreFocus = true) {
    if (!openTrigger) return;
    const trigger = openTrigger;
    const panel = panels.get(trigger);
    openTrigger = null;
    resizeObserver.disconnect();
    window.removeEventListener('resize', positionPanel);
    document.removeEventListener('scroll', positionAfterScroll, true);
    if (scrollFrame != null) cancelAnimationFrame(scrollFrame);
    scrollFrame = null;
    session?.destroy();
    session = null;
    if (restoreFocus && available(trigger) && (panel.contains(document.activeElement) || document.activeElement === document.body)) {
      trigger.focus({ preventScroll: true });
    }
    trigger.setAttribute('aria-expanded', 'false');
    panel.setAttribute('aria-hidden', 'true');
    panel.inert = true;
  }

  function refresh() {
    const next = new Map();
    for (const wrapper of root.children) {
      const trigger = wrapper.querySelector(':scope > button[role="menuitem"]');
      const panel = wrapper.querySelector(':scope > [data-popover][role="menu"]');
      if (!trigger || !panel?.id || trigger.getAttribute('aria-controls') !== panel.id) continue;
      next.set(trigger, panel);
    }
    const needsFocus = openTrigger && (root.contains(document.activeElement) || document.activeElement === document.body);
    const lostOpen = openTrigger && (next.get(openTrigger) !== panels.get(openTrigger) || !available(openTrigger));
    if (lostOpen) close(false);
    panels = next;
    for (const [trigger, panel] of panels) {
      trigger.tabIndex = -1;
      const open = trigger === openTrigger;
      trigger.setAttribute('aria-expanded', String(open));
      panel.setAttribute('aria-hidden', String(!open));
      panel.inert = !open;
      panel.tabIndex = -1;
    }
    const visible = [...panels.keys()].filter(available);
    // A bar initialized inside a closed dialog still needs an entry point when it becomes visible.
    const eligible = available(root) ? visible : [...panels.keys()].filter(trigger =>
      !isDisabled(trigger) && [trigger, trigger.parentElement].every(el =>
        !el.matches('[hidden], [inert], [aria-hidden="true"]') && getComputedStyle(el).display !== 'none'));
    select(eligible.includes(current) ? current : eligible[0]);
    if (lostOpen && needsFocus) current?.focus({ preventScroll: true });
    session?.refresh();
  }

  function show(trigger, initial) {
    if (!available(trigger)) return;
    if (openTrigger === trigger) return;
    close(false);
    select(trigger);
    document.dispatchEvent(new CustomEvent('basecoat:popover', { detail: { source: root } }));
    openTrigger = trigger;
    const panel = panels.get(trigger);
    panel.inert = false;
    panel.setAttribute('aria-hidden', 'false');
    trigger.setAttribute('aria-expanded', 'true');
    positionPanel();
    resizeObserver.observe(panel);
    resizeObserver.observe(trigger.parentElement);
    window.addEventListener('resize', positionPanel);
    document.addEventListener('scroll', positionAfterScroll, true);
    session = activatePanel(panel, () => close(), initial);
  }

  const triggerFor = node => {
    const trigger = node.closest('button[role="menuitem"]');
    return panels.has(trigger) ? trigger : null;
  };
  root.addEventListener('focusin', event => {
    const trigger = triggerFor(event.target);
    if (trigger && available(trigger)) select(trigger);
  }, { signal });
  root.addEventListener('click', event => {
    const trigger = triggerFor(event.target);
    if (!trigger || !available(trigger)) return;
    if (openTrigger === trigger) close();
    else show(trigger, event.detail === 0 ? 'first' : null);
  }, { signal });
  root.addEventListener('pointerover', event => {
    const trigger = triggerFor(event.target);
    if (event.pointerType === 'mouse' && openTrigger && trigger) show(trigger, null);
  }, { signal });
  root.addEventListener('keydown', event => {
    if (event.defaultPrevented) return;
    const trigger = triggerFor(event.target);
    if (!trigger && !ownsMenuKey(panels.get(openTrigger), event.target)) return;
    if (openTrigger && event.key === 'Tab') {
      close();
      return;
    }
    if (openTrigger && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (trigger && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      show(trigger, event.key === 'ArrowUp' ? 'last' : 'first');
      return;
    }
    const triggers = [...panels.keys()].filter(available);
    if (!triggers.length) return;
    let index = triggers.indexOf(trigger || openTrigger);
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      const forward = (event.key === 'ArrowRight') !== (getComputedStyle(root).direction === 'rtl');
      if (index < 0 && !forward) index = 0;
      index = (index + (forward ? 1 : -1) + triggers.length) % triggers.length;
    } else if (trigger && event.key === 'Home') index = 0;
    else if (trigger && event.key === 'End') index = triggers.length - 1;
    else return;
    event.preventDefault();
    if (openTrigger) show(triggers[index], 'first');
    else triggers[index].focus({ preventScroll: true });
  }, { signal });

  const dismissOutside = event => {
    if (openTrigger && !root.contains(event.target)) close(false);
  };
  document.addEventListener('pointerdown', dismissOutside, { signal, capture: true });
  document.addEventListener('focusin', dismissOutside, { signal });
  document.addEventListener('basecoat:popover', event => {
    if (!root.contains(event.detail.source)) close(false);
  }, { signal });
  refresh();
  const observer = new MutationObserver(refresh);
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'hidden', 'aria-controls', 'id'] });
  root.close = () => close();
  root.refresh = refresh;
  root._destroy = () => {
    observer.disconnect();
    close(false);
    controller.abort();
    delete root.close;
    delete root.refresh;
  };
  root.dataset.menubarInitialized = 'true';
  root.dispatchEvent(new CustomEvent('basecoat:initialized'));
}

window.basecoat?.register('menubar', { selector: '.menubar:not([data-menubar-initialized])', init });
