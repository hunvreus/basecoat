(() => {
  const initPopover = (popoverComponent) => {
    if (popoverComponent.dataset.popoverInitialized) return;

    const trigger = popoverComponent.querySelector(':scope > button');
    const content = popoverComponent.querySelector(':scope > [data-popover]');

    if (!trigger || !content) {
      const missing = [];
      if (!trigger) missing.push('trigger');
      if (!content) missing.push('content');
      console.error(`Popover initialisation failed. Missing element(s): ${missing.join(', ')}`, popoverComponent);
      return;
    }

    const initiallyInert = content.inert;
    content.inert = initiallyInert || content.getAttribute('aria-hidden') === 'true';

    const closePopover = (focusOnTrigger = true) => {
      if (trigger.getAttribute('aria-expanded') === 'false') return;
      trigger.setAttribute('aria-expanded', 'false');
      content.inert = true;
      content.setAttribute('aria-hidden', 'true');
      if (focusOnTrigger) {
        trigger.focus();
      }
    };

    const openPopover = () => {
      document.dispatchEvent(new CustomEvent('basecoat:popover', {
        detail: { source: popoverComponent }
      }));

      trigger.setAttribute('aria-expanded', 'true');
      content.inert = false;
      content.setAttribute('aria-hidden', 'false');
      const autofocus = content.querySelector('[autofocus]');
      if (autofocus) autofocus.focus();
      else if (!popoverComponent.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    };

    const handleTriggerClick = () => {
      const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
      if (isExpanded) {
        closePopover();
      } else {
        openPopover();
      }
    };

    const handleEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || trigger.getAttribute('aria-expanded') !== 'true') return;
      const dialog = event.target.closest('dialog[open]');
      if (dialog && popoverComponent.contains(dialog) && dialog.matches(':modal')) return;
      event.preventDefault();
      event.stopPropagation();
      closePopover();
    };

    // A nested widget may stop Tab propagation while allowing native focus traversal.
    const handleTab = (event) => {
      if (event.key !== 'Tab' || trigger.getAttribute('aria-expanded') !== 'true') return;
      requestAnimationFrame(() => {
        if (!popoverComponent.contains(document.activeElement)) closePopover(false);
      });
    };

    const handleDocumentClick = (event) => {
      if (!popoverComponent.contains(event.target)) {
        closePopover(false);
      }
    };

    const handleDocumentPopover = (event) => {
      if (!popoverComponent.contains(event.detail.source)) {
        closePopover(false);
      }
    };

    trigger.addEventListener('click', handleTriggerClick);
    popoverComponent.addEventListener('keydown', handleEscape);
    popoverComponent.addEventListener('keydown', handleTab, true);
    document.addEventListener('click', handleDocumentClick);
    document.addEventListener('basecoat:popover', handleDocumentPopover);

    popoverComponent.refresh = () => {
      content.inert = content.getAttribute('aria-hidden') === 'true';
    };

    popoverComponent._destroy = () => {
      content.inert = initiallyInert;
      trigger.removeEventListener('click', handleTriggerClick);
      popoverComponent.removeEventListener('keydown', handleEscape);
      popoverComponent.removeEventListener('keydown', handleTab, true);
      document.removeEventListener('click', handleDocumentClick);
      document.removeEventListener('basecoat:popover', handleDocumentPopover);
      delete popoverComponent.refresh;
    };

    popoverComponent.dataset.popoverInitialized = true;
    popoverComponent.dispatchEvent(new CustomEvent('basecoat:initialized'));
  };

  if (window.basecoat) {
    window.basecoat.register('popover', {
      selector: '.popover:not([data-popover-initialized])',
      init: initPopover,
      refresh: (el) => el.refresh?.(),
    });
  }
})();
