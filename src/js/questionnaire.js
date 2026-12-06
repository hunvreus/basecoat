(() => {
  const groupMessage = 'Please answer this question.';

  function initQuestionnaire(form) {
    if (form.dataset.questionnaireInitialized) return;
    const steps = () => Array.from(form.querySelectorAll(':scope > fieldset')).filter(step => !step.disabled);
    const footer = form.querySelector(':scope > footer');
    const next = footer?.querySelector('[data-next]');
    const previous = footer?.querySelector('[data-previous]');
    const skip = footer?.querySelector('[data-skip]');
    const submit = footer?.querySelector('[type="submit"]');
    const progress = form.querySelector(':scope > output');
    if (!submit || !form.querySelector(':scope > fieldset') || (steps().length > 1 && !next)) return;

    const controller = new AbortController();
    const { signal } = controller;
    // Keep the explanation readable after the transient native constraint is cleared.
    const message = document.createElement('p');
    message.setAttribute('role', 'alert');
    let current;
    let lostFocus;
    form.addEventListener('focusout', event => {
      lostFocus = !event.relatedTarget && event.target.matches(':disabled') ? stepOf(event.target) : null;
    }, { signal });
    function show(step, focus = true) {
      const items = steps();
      const index = items.indexOf(step);
      if (index < 0 && (step || items.length)) return;
      observer.takeRecords();
      if (step !== current || !step?.hasAttribute('data-required')) message.remove();
      current = step;
      for (const fieldset of form.querySelectorAll(':scope > fieldset')) fieldset.hidden = fieldset !== step;
      const last = index === items.length - 1;
      if (next) next.hidden = last;
      submit.hidden = !last || index < 0;
      if (previous) previous.hidden = index <= 0;
      if (skip) skip.hidden = last || !step.hasAttribute('data-optional');
      if (progress) progress.value = items.length ? 'Question ' + (index + 1) + ' of ' + items.length : '';
      if (!items.length) return;
      if (focus) {
        let control = step.querySelector(':is(input:not([type="hidden"]), select, textarea, button):not(:disabled)');
        if (control?.type === 'radio' && control.name) {
          control = Array.from(step.elements).find(field => field.type === 'radio' && field.name === control.name && field.checked && !field.matches(':disabled')) || control;
        }
        (control || (last ? submit : next))?.focus();
      }
      form.dispatchEvent(new CustomEvent('basecoat:step', { bubbles: true, detail: { step, index, count: items.length } }));
    }
    function advance() {
      if (!withGroupErrors([current], () => Array.from(current.elements).every(
        field => !field.willValidate || field.reportValidity()
      ), true)) return;
      show(steps()[steps().indexOf(current) + 1]);
    }

    function stepOf(control) {
      return control.closest('form.questionnaire > fieldset');
    }
    // Programmatic value changes do not fire input. Compute group constraints
    // during validation so a previous answer never leaves a stale error.
    function withGroupErrors(items, validate, report = false) {
      const errors = [];
      try {
        for (const step of items) {
          if (!step.hasAttribute('data-required')) continue;
          const choices = Array.from(step.elements).filter(field => field.willValidate && field.matches('input, textarea, select'));
          if (!choices.length || choices.some(field => field.matches('[type="radio"], [type="checkbox"]') ? field.checked : field.value.trim())) continue;
          const first = choices[0];
          if (!first.validity.customError) {
            first.setCustomValidity(groupMessage);
            errors.push(first);
          }
        }
        const valid = validate();
        const target = document.activeElement;
        if (!valid && report && errors.includes(target)) {
          const step = stepOf(target);
          if (message.parentElement !== step) {
            message.textContent = '';
            step.append(message);
          }
          message.textContent = groupMessage;
        } else if (valid) message.remove();
        return valid;
      } finally {
        for (const field of errors) {
          if (!field.willValidate || field.validationMessage === groupMessage) field.setCustomValidity('');
        }
      }
    }
    // These native methods check individual controls. Include our group rule
    // when an application calls either method on this questionnaire.
    for (const name of ['checkValidity', 'reportValidity']) {
      const original = form[name];
      const descriptor = Object.getOwnPropertyDescriptor(form, name);
      const validate = () => withGroupErrors(steps(), () => original.call(form), name === 'reportValidity');
      form[name] = validate;
      signal.addEventListener('abort', () => {
        if (form[name] !== validate) return;
        if (descriptor) Object.defineProperty(form, name, descriptor);
        else delete form[name];
      }, { once: true });
    }
    form.refresh = () => {
      const items = steps();
      const step = items.includes(current) ? current : items[0];
      const restore = current?.contains(document.activeElement) || (lostFocus === current && document.activeElement === document.body);
      lostFocus = null;
      show(step, step !== current && restore);
    };
    const observer = new MutationObserver(records => {
      if (records.some(({ target, attributeName, oldValue }) =>
        target.parentElement === form && target.tagName === 'FIELDSET' &&
        target.hasAttribute(attributeName) !== (oldValue !== null))) form.refresh();
    });
    observer.observe(form, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['disabled', 'data-required'] });
    form.addEventListener('input', event => {
      if (message.parentElement === stepOf(event.target)) message.remove();
    }, { signal });
    next?.addEventListener('click', advance, { signal });
    previous?.addEventListener('click', () => show(steps()[steps().indexOf(current) - 1]), { signal });
    skip?.addEventListener('click', () => {
      for (const field of current.elements) {
        if (field.matches('input[type="radio"], input[type="checkbox"]')) field.checked = false;
        else if (field.matches('select')) field.selectedIndex = -1;
        else if (field.matches('textarea, input:not([type="hidden"], [type="button"], [type="submit"], [type="reset"])')) field.value = '';
      }
      show(steps()[steps().indexOf(current) + 1]);
    }, { signal });
    form.addEventListener('keydown', event => {
      if (!current || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.target.isContentEditable) return;
      if (form.dataset.shortcuts && !event.target.matches('textarea, select, input:not([type="radio"], [type="checkbox"])')) {
        const keys = form.dataset.shortcuts === 'numbers' ? '123456789' : 'abcdefghijklmnopqrstuvwxyz';
        const index = event.key.length === 1 ? keys.indexOf(event.key.toLowerCase()) : -1;
        const choice = current.querySelectorAll('input:is([type="radio"], [type="checkbox"]):not(:disabled)')[index];
        if (choice) {
          event.preventDefault();
          choice.focus();
          choice.click();
        }
      }
      if (event.key === 'Enter' && next && !next.hidden && event.target.matches('input') && ['text', 'email', 'url', 'tel', 'search', 'password', 'number'].includes(event.target.type)) {
        event.preventDefault();
        if (!next.disabled) advance();
      }
    }, { signal });
    // Reveal an invalid earlier step before the browser tries to focus its control.
    form.addEventListener('invalid', event => {
      const firstInvalid = Array.from(form.elements).find(field => field.willValidate && !field.validity.valid);
      if (firstInvalid !== event.target) return;
      const step = stepOf(firstInvalid);
      if (step !== current && steps().includes(step)) show(step, false);
    }, { capture: true, signal });
    form.addEventListener('reset', event => {
      setTimeout(() => {
        if (!event.defaultPrevented && !signal.aborted) {
          message.remove();
          show(steps().find(step => step.hasAttribute('data-current')) || steps()[0], false);
        }
      });
    }, { signal });
    // Native submission checks control constraints before dispatching submit.
    form.addEventListener('submit', event => {
      if (form.noValidate || event.submitter?.formNoValidate) return;
      if (!form.reportValidity()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true, signal });
    form.showStep = step => show(step);
    show(steps().find(step => step.hasAttribute('data-current')) || steps()[0], false);
    form._destroy = () => {
      controller.abort();
      observer.disconnect();
      message.remove();
      for (const step of form.querySelectorAll(':scope > fieldset')) {
        step.hidden = false;
      }
      for (const button of [previous, next, skip, submit]) if (button) button.hidden = false;
      delete form.showStep;
      delete form.refresh;
    };
    form.dataset.questionnaireInitialized = 'true';
  }
  window.basecoat?.register('questionnaire', 'form.questionnaire', initQuestionnaire);
})();
