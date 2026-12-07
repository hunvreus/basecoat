// Assemble only the behavior used in each copyable example at build time.
export function questionnaireSource(example) {
  const group = example.includes('/* group */');
  const skip = example.includes('data-skip');
  const progress = /<output[^>]*aria-label="Question progress"/.test(example);
  return example.trim().replace('/* steps */', `const steps = () => Array.from(form.querySelectorAll('fieldset:not(:disabled)'));
  const previous = form.querySelector('[data-previous]');
  const next = form.querySelector('[data-next]');
  const submit = form.querySelector('[type="submit"]');
  let current;
  // Reveal the relevant step before reporting its native validation errors.
  form.noValidate = true;
  function valid(step, report = false) {${group ? '\n    if (!groupAnswered(step, report)) return false;' : ''}
    const invalid = step.querySelector(':invalid');
    if (invalid && report) invalid.reportValidity();
    return !invalid;
  }
  function show(step, focus = true) {
    current = step;
    const items = steps();
    const index = items.indexOf(step);
    for (const item of form.querySelectorAll('fieldset')) item.hidden = item !== step;
    previous.hidden = index === 0;
    next.hidden = index === items.length - 1;
    submit.hidden = !next.hidden;${skip ? "\n    skip.hidden = !step.hasAttribute('data-optional');" : ''}${progress ? '\n    form.querySelector(\'[aria-label="Question progress"]\').value = (index + 1) + " / " + items.length;' : ''}${example.includes('onStep') ? '\n    onStep(step, index, items.length);' : ''}
    if (focus) step.querySelector('input, textarea, select')?.focus({ preventScroll: true });
  }
  previous.onclick = () => show(steps()[steps().indexOf(current) - 1]);
  next.onclick = () => {
    if (valid(current, true)) show(steps()[steps().indexOf(current) + 1]);
  };
  form.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('input') && !event.isComposing && !next.hidden) {
      event.preventDefault();
      next.click();
    }
  });`).replace('/* group */', `function groupAnswered(step, report) {
    if (!step.hasAttribute('data-required')) return true;
    const inputs = Array.from(step.querySelectorAll('input'));
    if (inputs.some(input => input.matches('[type=radio], [type=checkbox]') ? input.checked : input.value.trim())) return true;
    if (report) {
      inputs[0].focus();
      step.querySelector('[role=alert]').textContent = 'Choose an answer before continuing.';
    }
    return false;
  }
  form.addEventListener('input', event => {
    const step = event.target.closest('fieldset[data-required]');
    if (step && groupAnswered(step, false)) step.querySelector('[role=alert]').textContent = '';
  });`).replace('/* shortcuts */', `form.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches('select, textarea, input:not([type=radio],[type=checkbox])')) return;
    const input = Array.from(form.querySelectorAll('fieldset:not([hidden]) input[aria-keyshortcuts]'))
      .find(input => input.getAttribute('aria-keyshortcuts') === event.key.toUpperCase());
    if (input) { event.preventDefault(); input.focus(); input.click(); }
  });`);
}
