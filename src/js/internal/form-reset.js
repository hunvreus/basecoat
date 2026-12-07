export function onFormReset(input, restore) {
  const controller = new AbortController();
  // Native form ownership can change after initialization, including via the form attribute.
  input.getRootNode().addEventListener('reset', event => {
    const form = event.target;
    if (input.form !== form) return;
    // A microtask can run before the default action of a user-initiated reset.
    setTimeout(() => {
      if (!event.defaultPrevented && !controller.signal.aborted && input.form === form) restore();
    });
  }, { capture: true, signal: controller.signal });
  return () => controller.abort();
}
