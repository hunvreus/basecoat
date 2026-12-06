export function onFormReset(input, restore) {
  const form = input.form;
  const controller = new AbortController();
  form?.addEventListener('reset', event => {
    // A microtask can run before the default action of a user-initiated reset.
    setTimeout(() => {
      if (!event.defaultPrevented && !controller.signal.aborted && input.form === form) restore();
    });
  }, { signal: controller.signal });
  return () => controller.abort();
}
