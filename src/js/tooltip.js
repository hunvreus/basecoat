(() => {
  function initTooltip(root) {
    if (root.dataset.tooltipInitialized) return;
    const tooltip = root.querySelector(':scope > [role="tooltip"]');
    if (!tooltip) return;

    function position() {
      const anchor = root.getBoundingClientRect();
      const width = tooltip.offsetWidth;
      const style = getComputedStyle(tooltip);
      const height = tooltip.offsetHeight + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
      const left = Math.max(0, Math.min(anchor.left + (anchor.width - width) / 2, document.documentElement.clientWidth - width));
      root.style.setProperty('--tooltip-left', left - anchor.left + 'px');
      root.toggleAttribute('data-tooltip-below', anchor.top < height && innerHeight - anchor.bottom >= height);
    }
    function dismiss(event) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      root.setAttribute('data-tooltip-dismissed', '');
      stop();
    }
    function enter() {
      root.removeAttribute('data-tooltip-dismissed');
      position();
      document.addEventListener('keydown', dismiss, true);
      window.addEventListener('resize', position);
      document.addEventListener('scroll', position, true);
    }
    function stop() {
      document.removeEventListener('keydown', dismiss, true);
      window.removeEventListener('resize', position);
      document.removeEventListener('scroll', position, true);
    }
    function leave(event) {
      if (root.contains(event.relatedTarget)) return;
      if (event.type === 'focusout' ? root.matches(':hover') : root.matches(':focus-within')) return;
      stop();
    }

    root.addEventListener('pointerenter', enter);
    root.addEventListener('focusin', enter);
    root.addEventListener('pointerleave', leave);
    root.addEventListener('focusout', leave);
    root._destroy = () => {
      stop();
      root.removeEventListener('pointerenter', enter);
      root.removeEventListener('focusin', enter);
      root.removeEventListener('pointerleave', leave);
      root.removeEventListener('focusout', leave);
      root.removeAttribute('data-tooltip-dismissed');
      root.removeAttribute('data-tooltip-below');
      root.style.removeProperty('--tooltip-left');
    };
    root.dataset.tooltipInitialized = 'true';
    if (root.matches(':hover, :focus-within')) enter();
  }

  window.basecoat?.register('tooltip', '.tooltip', initTooltip);
})();
