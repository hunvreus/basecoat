import { isDisabled } from './internal/flat-menu.js';
(() => {
  const init = root => {
    if (root.dataset.navigationMenuInitialized) return;
    const list = root.querySelector(':scope > ul');
    if (!list) return;
    const triggers = Array.from(list.querySelectorAll(':scope > li > button'));
    const panels = new Map(triggers.map(trigger => [
      trigger,
      trigger.parentElement?.querySelector(':scope > [data-popover]'),
    ]).filter(([, panel]) => panel));
    if (!panels.size) return;

    const controller = new AbortController();
    const { signal } = controller;
    let active = null;
    let openTimer;
    let closeTimer;
    let hoverOpened = false;
    let pressingInside = false;
    const clearTimers = () => { clearTimeout(openTimer); clearTimeout(closeTimer); };
    const available = el => !isDisabled(el) &&
      el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible' && !el.closest('[inert]');
    const topItems = () => Array.from(list.querySelectorAll(':scope > li > :is(button, a[href])')).filter(available);
    const focusable = panel => Array.from(panel.querySelectorAll('a[href], button')).filter(available);
    const cancelAnimations = el => el?.getAnimations?.({ subtree: true }).forEach(animation => animation.cancel());
    const reducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const close = (restoreFocus = false) => {
      clearTimers();
      if (!active) return;
      const trigger = active;
      const panel = panels.get(trigger);
      cancelAnimations(panel);
      delete panel.dataset.instant;
      trigger.setAttribute('aria-expanded', 'false');
      panel.setAttribute('aria-hidden', 'true');
      panel.inert = true;
      active = null;
      hoverOpened = false;
      if (restoreFocus) trigger.focus({ preventScroll: true });
    };

    const show = (trigger, fromHover = false) => {
      clearTimers();
      if (isDisabled(trigger) || active === trigger) return;
      const panel = panels.get(trigger);
      if (!panel) return;
      const previous = active;
      let from = null;
      if (previous) {
        const oldPanel = panels.get(previous);
        from = oldPanel.getBoundingClientRect();
        cancelAnimations(oldPanel);
        oldPanel.dataset.instant = '';
        previous.setAttribute('aria-expanded', 'false');
        oldPanel.setAttribute('aria-hidden', 'true');
        oldPanel.inert = true;
        requestAnimationFrame(() => { if (oldPanel !== panels.get(active)) delete oldPanel.dataset.instant; });
      }
      document.dispatchEvent(new CustomEvent('basecoat:popover', { detail: { source: root } }));
      active = trigger;
      hoverOpened = fromHover;
      cancelAnimations(panel);

      if (from && from.width > 0 && from.height > 0 && typeof panel.animate === 'function' && !reducedMotion()) {
        panel.dataset.instant = '';
        panel.inert = false;
        panel.setAttribute('aria-hidden', 'false');
        trigger.setAttribute('aria-expanded', 'true');
        const to = panel.getBoundingClientRect();
        requestAnimationFrame(() => delete panel.dataset.instant);
        if (to.width > 0 && to.height > 0) {
          const timing = { duration: 350, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
          panel.animate([
            { width: `${from.width}px`, height: `${from.height}px`, transform: `translate3d(${from.left - to.left}px, ${from.top - to.top}px, 0)`, overflow: 'hidden' },
            { width: `${to.width}px`, height: `${to.height}px`, transform: 'translate3d(0px, 0px, 0)', overflow: 'hidden' },
          ], timing);
          const dir = (triggers.indexOf(trigger) < triggers.indexOf(previous) ? -1 : 1) * (getComputedStyle(root).direction === 'rtl' ? -1 : 1);
          for (const child of panel.children || []) {
            const width = `${child.offsetWidth}px`;
            child.animate?.([
              { opacity: 0, translate: `${dir * 16}px 0`, width },
              { opacity: 1, translate: '0 0', width },
            ], timing);
          }
        }
        return;
      }

      delete panel.dataset.instant;
      panel.inert = false;
      panel.setAttribute('aria-hidden', 'false');
      trigger.setAttribute('aria-expanded', 'true');
    };

    const scheduleClose = () => {
      clearTimers();
      closeTimer = setTimeout(() => {
        if (hoverOpened && !root.matches(':hover') && !panels.get(active)?.contains(document.activeElement)) close();
      }, 50);
    };

    for (const [trigger, panel] of panels) {
      trigger.setAttribute('aria-expanded', 'false');
      panel.setAttribute('aria-hidden', 'true');
      panel.inert = true;
      trigger.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse') return;
        clearTimers();
        if (active) show(trigger, true);
        else openTimer = setTimeout(() => show(trigger, true), 50);
      }, { signal });
      trigger.addEventListener('click', () => {
        if (isDisabled(trigger)) return;
        trigger.focus({ preventScroll: true });
        if (active === trigger && hoverOpened) { hoverOpened = false; return; }
        if (active === trigger) close(); else show(trigger);
      }, { signal });
      panel.addEventListener('click', event => { if (event.target.closest('a')) close(); }, { signal });
    }

    for (const link of list.querySelectorAll(':scope > li > a')) {
      link.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') close();
      }, { signal });
    }

    root.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') scheduleClose(); }, { signal });
    root.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') clearTimeout(closeTimer); }, { signal });
    // WebKit clears focus while pressing a link. Let its click finish before hiding the panel.
    root.addEventListener('mousedown', event => { pressingInside = event.button === 0; }, { signal });
    const endPress = () => { pressingInside = false; };
    document.addEventListener('mouseup', endPress, { capture: true, signal });
    root.addEventListener('dragstart', endPress, { signal });
    window.addEventListener('blur', endPress, { signal });
    root.addEventListener('focusout', event => {
      if (!active || (pressingInside && !event.relatedTarget)) return;
      const check = () => {
        if (active && !active.parentElement?.contains(document.activeElement) && (!hoverOpened || !root.matches(':hover'))) close();
      };
      if (event.relatedTarget) {
        if (!active.parentElement?.contains(event.relatedTarget) && (!hoverOpened || !root.matches(':hover'))) close();
      } else {
        requestAnimationFrame(check);
      }
    }, { signal });

    root.addEventListener('keydown', event => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && active) {
        const dialog = event.target.closest('dialog[open]');
        if (dialog && root.contains(dialog) && dialog.matches(':modal')) return;
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      }
      if (active && panels.get(active).contains(event.target) && ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(event.key)) {
        const links = focusable(panels.get(active));
        const index = links.indexOf(event.target);
        if (index >= 0 && links.length) {
          event.preventDefault();
          const rtl = getComputedStyle(root).direction === 'rtl';
          const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : (event.key === 'ArrowRight') !== rtl ? 1 : -1;
          links[(index + step + links.length) % links.length].focus();
        }
        return;
      }
      const items = topItems();
      const index = items.indexOf(event.target);
      if (index < 0) return;
      const rtl = getComputedStyle(root).direction === 'rtl';
      let next;
      if (event.key === 'ArrowRight') next = (index + (rtl ? -1 : 1) + items.length) % items.length;
      else if (event.key === 'ArrowLeft') next = (index + (rtl ? 1 : -1) + items.length) % items.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = items.length - 1;
      else if ((event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') && panels.has(event.target)) {
        event.preventDefault();
        show(event.target);
        const trigger = event.target;
        requestAnimationFrame(() => {
          if (active === trigger && document.activeElement === trigger) focusable(panels.get(trigger))[0]?.focus();
        });
        return;
      } else return;
      event.preventDefault();
      items[next].focus();
      if (active) { if (panels.has(items[next])) show(items[next]); else close(); }
    }, { signal });

    document.addEventListener('click', event => { if (!root.contains(event.target)) close(); }, { signal });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !event.defaultPrevented && active && !root.contains(event.target)) close(); }, { signal });
    document.addEventListener('basecoat:popover', event => { if (!root.contains(event.detail?.source)) close(); }, { signal });
    root.dataset.navigationMenuInitialized = 'true';
    root._destroy = () => { close(); controller.abort(); };
    root.dispatchEvent(new CustomEvent('basecoat:initialized'));
  };
  window.basecoat?.register('navigation-menu', '.navigation-menu:not([data-navigation-menu-initialized])', init);
})();
