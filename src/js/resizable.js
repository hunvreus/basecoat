(() => {
  function init(root) {
    if (root.dataset.resizableInitialized) return;
    const handle = root.children[1];
    if (root.children.length !== 3 || !handle.matches('[role="separator"]')) return;
    const controller = new AbortController();
    const { signal } = controller;

    const readPercent = (name, fallback) => {
      const raw = handle.getAttribute(name);
      if (!raw?.trim()) return fallback;
      const value = Number(raw);
      return Number.isFinite(value) ? value : fallback;
    };
    let min = readPercent('aria-valuemin', 10);
    let max = readPercent('aria-valuemax', 90);
    if (min <= 0 || max >= 100 || min >= max) {
      min = 10;
      max = 90;
    }
    let value;
    let drag;

    function setSize(percent) {
      if (!Number.isFinite(percent)) return;
      value = Math.min(max, Math.max(min, Math.round(percent * 10) / 10));
      root.style.setProperty('--_resizable-tracks', `minmax(0, ${value}fr) 1px minmax(0, ${100 - value}fr)`);
      handle.setAttribute('aria-valuenow', String(value));
    }
    const stacked = () => handle.getAttribute('aria-orientation') === 'horizontal';
    const inlineSign = () => getComputedStyle(root).direction === 'rtl' ? -1 : 1;
    function stopDrag() {
      if (!drag) return;
      const { id } = drag;
      drag = null;
      if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
    }
    handle.addEventListener('pointerdown', event => {
      if (drag || !event.isPrimary || event.button !== 0) return;
      const vertical = stacked();
      const axis = vertical ? 'height' : 'width';
      const primary = handle.previousElementSibling;
      const secondary = handle.nextElementSibling;
      if (!primary || !secondary) return;
      const length = primary.getBoundingClientRect()[axis] + secondary.getBoundingClientRect()[axis];
      if (!length) return;
      event.preventDefault();
      handle.focus({ preventScroll: true });
      handle.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId, vertical, length, value,
        origin: vertical ? event.clientY : event.clientX,
        sign: vertical ? 1 : inlineSign(),
      };
    }, { signal });
    handle.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id) return;
      const delta = (drag.vertical ? event.clientY : event.clientX) - drag.origin;
      setSize(drag.value + delta * drag.sign * 100 / drag.length);
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      handle.addEventListener(type, event => {
        if (event.pointerId === drag?.id) stopDrag();
      }, { signal });
    }
    handle.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      let next;
      switch (event.key) {
        case 'Home': next = min; break;
        case 'End': next = max; break;
        case 'ArrowLeft': if (stacked()) return; next = value - inlineSign(); break;
        case 'ArrowRight': if (stacked()) return; next = value + inlineSign(); break;
        case 'ArrowUp': if (!stacked()) return; next = value - 1; break;
        case 'ArrowDown': if (!stacked()) return; next = value + 1; break;
        default: return;
      }
      event.preventDefault();
      setSize(next);
    }, { signal });
    handle.tabIndex = 0;
    if (!handle.hasAttribute('aria-orientation')) handle.setAttribute('aria-orientation', 'vertical');
    handle.setAttribute('aria-valuemin', String(min));
    handle.setAttribute('aria-valuemax', String(max));
    setSize(readPercent('aria-valuenow', 50));
    root.setSize = setSize;
    root._destroy = () => {
      stopDrag();
      controller.abort();
      root.style.removeProperty('--_resizable-tracks');
      delete root.setSize;
    };
    root.dataset.resizableInitialized = 'true';
    root.dispatchEvent(new CustomEvent('basecoat:initialized'));
  }

  window.basecoat?.register('resizable', '.resizable:not([data-resizable-initialized])', init);
})();
