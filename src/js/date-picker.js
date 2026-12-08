import { onFormReset } from './internal/form-reset.js';

(() => {
  const calendarOptions = new WeakMap();
  const availableDay = '.flatpickr-day:not([aria-disabled="true"], .flatpickr-disabled, .notAllowed, .hidden, .prevMonthDay, .nextMonthDay)';

  function currentDay(instance) {
    const grid = instance.daysContainer;
    return grid.querySelector(availableDay + '.selected') ||
      grid.querySelector(availableDay + '.today') || grid.querySelector(availableDay);
  }

  // Flatpickr 4 shares its month-name parsing regex between instances. Parse
  // month names using this field's locale even when another calendar is Arabic.
  function parseField(text, format, locale) {
    let numericText = text;
    let numericFormat = format;
    for (const [token, names] of [['F', locale.months.longhand], ['M', locale.months.shorthand]]) {
      if (!format.includes(token)) continue;
      const month = names.findIndex(name => text.toLocaleLowerCase().includes(name.toLocaleLowerCase()));
      if (month < 0) return undefined;
      const start = text.toLocaleLowerCase().indexOf(names[month].toLocaleLowerCase());
      numericText = text.slice(0, start) + (month + 1) + text.slice(start + names[month].length);
      numericFormat = format.replace(token, 'n');
    }
    if (!/\d/.test(numericText)) return undefined;
    const date = window.flatpickr.parseDate(numericText, numericFormat);
    if (!date) return undefined;
    const normalize = value => value.trim().toLocaleLowerCase().replace(/\b0(?=\d\b)/g, '');
    return normalize(window.flatpickr.formatDate(date, format, locale)) === normalize(text) ? date : undefined;
  }

  function mount(container, input, options) {
    // History snapshots can contain Flatpickr's rendered grid without its instance.
    container.querySelector(':scope > .flatpickr-calendar')?.remove();
    const vendor = window.flatpickr;
    const language = container.closest('[lang]')?.lang.toLowerCase().split('-')[0] || 'en';
    const english = vendor.l10ns.en;
    const locale = language === 'en'
      ? { ...english, weekdays: { ...english.weekdays, shorthand: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] } }
      : vendor.l10ns[language];
    const arrow = (label, path) => `<button type="button" aria-label="${label}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="${path}"/></svg></button>`;
    const override = input.dataset.locale || options?.locale;
    const fieldLocale = { ...vendor.l10ns.default, ...(typeof override === 'string' ? vendor.l10ns[override] : override || locale) };
    const arabic = language === 'ar';
    const instance = vendor(input, {
      locale: locale || vendor.l10ns.default,
      monthSelectorType: input.dataset.monthSelectorType || 'static',
      prevArrow: arrow(arabic ? 'الشهر السابق' : 'Previous month', 'm15 18-6-6 6-6'),
      nextArrow: arrow(arabic ? 'الشهر التالي' : 'Next month', 'm9 18 6-6-6-6'),
      ...(options?.allowInput && { parseDate: (text, format) => parseField(text, format, fieldLocale) }),
      ...options,
      inline: true, appendTo: container, disableMobile: true, closeOnSelect: false, clickOpens: false,
    });

    function firstBlockedDay(start, date) {
      if (instance.config.mode !== 'range' || instance.selectedDates.length !== 1 ||
          !(instance.config.enable || instance.config.disable.length)) return;
      const step = date < start ? -1 : 1;
      const cursor = new Date(start);
      cursor.setHours(0, 0, 0, 0);
      if (!instance.isEnabled(cursor)) return cursor;
      while (step > 0 ? cursor < date : cursor > date) {
        cursor.setDate(cursor.getDate() + step);
        if (!instance.isEnabled(cursor)) return cursor;
      }
    }

    function updateDays() {
      // Flatpickr pads a single month to six weeks. Omit entire trailing
      // weeks while preserving the outside days that finish the last row.
      const padding = container.hasAttribute('data-fixed-weeks') ? [] : instance.daysContainer.querySelectorAll(
        '.nextMonthDay:nth-child(7n+1), .nextMonthDay:nth-child(7n+1) ~ .nextMonthDay'
      );
      for (const day of padding) {
        day.hidden = true;
        day.classList.add('hidden');
      }
      if (instance.weekNumbers) {
        const visibleWeeks = (instance.days.children.length - padding.length) / 7;
        Array.from(instance.weekNumbers.children).forEach((week, i) => { week.hidden = i >= visibleWeeks; });
      }
      const days = instance.daysContainer.querySelectorAll('.flatpickr-day');
      if (!days.length) return;
      const first = days[0].dateObj;
      const last = days[days.length - 1].dateObj;
      const anchor = instance.selectedDates[0];
      // Flatpickr already marks intervening offscreen exclusions as notAllowed
      // on redraw. Check only the visible interval for the remaining days.
      const lower = first < anchor && firstBlockedDay(anchor < last ? anchor : last, first);
      const upper = last > anchor && firstBlockedDay(anchor > first ? anchor : first, last);
      for (const day of days) {
        day.setAttribute('role', 'button');
        day.setAttribute('aria-pressed', String(day.matches('.selected, .inRange')));
        if (day.matches('.flatpickr-disabled, .notAllowed') || (lower && day.dateObj <= lower) || (upper && day.dateObj >= upper)) {
          day.setAttribute('aria-disabled', 'true');
        }
        day.tabIndex = -1;
      }
      const month = instance.monthsDropdownContainer;
      if (month) month.tabIndex = 0;
      for (const year of instance.yearElements) {
        year.readOnly = !month;
        year.tabIndex = month ? 0 : -1;
      }
      const day = instance.daysContainer.contains(document.activeElement) ? document.activeElement : currentDay(instance);
      if (day) day.tabIndex = 0;
    }
    updateDays();
    const observer = new MutationObserver(updateDays);
    observer.observe(instance.daysContainer, { childList: true, subtree: true });
    instance.config.onDestroy.push(() => observer.disconnect());
    const grid = instance.daysContainer;
    const calendar = instance.calendarContainer;

    function dayFor(date) {
      return Array.from(grid.querySelectorAll(availableDay)).find(day => +day.dateObj === +date);
    }
    grid.addEventListener('focusin', event => {
      if (!event.target.dateObj) return;
      const previous = grid.querySelector('[tabindex="0"]');
      if (previous) previous.tabIndex = -1;
      event.target.tabIndex = 0;
    });

    let selectedDay;
    instance.config.onChange.push(() => {
      if (!selectedDay) return;
      const date = selectedDay;
      selectedDay = undefined;
      // Flatpickr replaces the focused node on selection. Restore the actual day
      // after its click handler runs, unless the application moved focus elsewhere.
      queueMicrotask(() => {
        if (!calendar.isConnected || calendar.closest('[inert]')) return;
        if (document.activeElement === document.body || calendar.contains(document.activeElement)) dayFor(date)?.focus();
      });
    });

    grid.addEventListener('click', event => {
      const day = event.target.closest('.flatpickr-day');
      if (!day || day.matches('.hidden')) return;
      if (day.matches('[aria-disabled="true"], .flatpickr-disabled, .notAllowed')) {
        event.stopImmediatePropagation();
        return;
      }
      const date = day.dateObj;
      selectedDay = date;
      const { mode, enable, disable } = instance.config;
      const [start, end] = instance.selectedDates;
      if (mode === 'single' && day.classList.contains('selected') && !input.required && !container.closest('.date-picker')?.querySelector('input[type="date"][required]')) {
        event.stopImmediatePropagation();
        instance.clear(true, false);
      } else if (mode === 'range' && end && !enable && !disable.length) {
        // With an existing range, edit its endpoints. Leave constrained ranges
        // to Flatpickr so its disabled-day rules continue to apply.
        event.stopImmediatePropagation();
        const firstMonth = new Date(instance.currentYear, instance.currentMonth, 1);
        if (+date === +start && +date === +end) instance.clear(true, false);
        else {
          const dates = +date === +start || +date === +end ? [date, date]
            : date < start ? [date, end] : [start, date];
          instance.setDate(dates, true);
          instance.jumpToDate(day.matches('.prevMonthDay, .nextMonthDay') ? date : firstMonth);
        }
      }
    }, true);

    function moveFocus(day, key, shift, control) {
      const date = new Date(day.dateObj);
      const horizontal = getComputedStyle(day).direction === 'rtl' ? -1 : 1;
      const offset = { ArrowLeft: -horizontal, ArrowRight: horizontal, ArrowUp: -7, ArrowDown: 7 }[key];
      const weekday = (date.getDay() - instance.l10n.firstDayOfWeek + 7) % 7;
      if (key === 'PageUp' || key === 'PageDown' || (control && offset)) {
        const forward = offset ? Math.sign(offset) : key === 'PageDown' ? 1 : -1;
        const months = shift || (control && Math.abs(offset) === 7) ? 12 : 1;
        const last = new Date(date.getFullYear(), date.getMonth() + forward * months + 1, 0);
        date.setFullYear(last.getFullYear(), last.getMonth(), Math.min(date.getDate(), last.getDate()));
      } else if (key === 'Home') date.setDate(date.getDate() - weekday);
      else if (key === 'End') date.setDate(date.getDate() + 6 - weekday);
      else if (offset) date.setDate(date.getDate() + offset);
      else return false;

      const direction = date < day.dateObj ? -1 : 1;
      // A disabled predicate may exclude every date. Bound the search to the
      // destination month and one adjacent month.
      const limit = new Date(date.getFullYear(), date.getMonth() + (direction > 0 ? 2 : -1), direction > 0 ? 0 : 1);
      while (direction > 0 ? date <= limit : date >= limit) {
        if (instance.config.minDate && date < instance.config.minDate || instance.config.maxDate && date > instance.config.maxDate) break;
        if (instance.isEnabled(date)) {
          if (firstBlockedDay(day.dateObj, date)) break;
          if (!dayFor(date)) instance.jumpToDate(date, true);
          dayFor(date)?.focus();
          break;
        }
        date.setDate(date.getDate() + direction);
      }
      return true;
    }

    calendar.addEventListener('keydown', event => {
      const target = event.target;
      if (event.key === 'Escape') {
        // Allow the browser to dismiss a parent dialog. Inline Flatpickr would
        // consume Escape itself even though its calendar cannot close.
        event.stopImmediatePropagation();
        const toggle = calendar.closest('.popover')?.querySelector(':scope > button[aria-expanded="true"]');
        if (toggle) { event.preventDefault(); toggle.click(); }
      } else if (target.matches('select, button') || target.matches('input.cur-year')) {
        event.stopImmediatePropagation();
        if (target.matches('input.cur-year') && event.key === 'Enter') {
          event.preventDefault();
          if (target.readOnly) return;
          if (target.value && target.checkValidity()) instance.changeYear(target.valueAsNumber);
          target.value = instance.currentYear;
        }
      } else if (target.dateObj) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopImmediatePropagation();
          target.click();
        } else if (event.key === 'Tab') {
          event.stopImmediatePropagation();
        } else if (moveFocus(target, event.key, event.shiftKey, event.ctrlKey)) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }
    }, true);
    // Flatpickr also treats keyup on every year caption as an edit to the first year.
    calendar.addEventListener('keyup', event => {
      if (event.target.matches('input.cur-year:read-only')) event.stopPropagation();
    }, true);
    instance.monthNav.addEventListener('focusout', event => {
      if (event.target.matches('input.cur-year')) event.target.value = new Date(instance.currentYear, instance.currentMonth + instance.yearElements.indexOf(event.target), 1).getFullYear();
    });
    return instance;
  }

  function initCalendar(root) {
    if (root.dataset.calendarInitialized || !window.flatpickr) return;
    const input = root.querySelector('input');
    if (!input) return;
    const instance = mount(root, input, calendarOptions.get(root));
    const defaults = calendarOptions.get(root)?.defaultDate;
    const removeReset = onFormReset(input, () => instance.setDate(input.value || defaults || []));
    root._destroy = () => { removeReset(); instance.destroy(); };
    root.dataset.calendarInitialized = 'true';
    root.dispatchEvent(new CustomEvent('basecoat:initialized'));
  }

  function initDatePicker(root) {
    if (root.dataset.datePickerInitialized || !window.flatpickr) return;
    const container = root.querySelector('.calendar');
    const trigger = root.querySelector('.popover > button');
    const fields = Array.from(root.querySelectorAll('input[type="date"]'));
    const input = root.querySelector('input[data-date-format]') || container?.querySelector('input');
    if (!trigger || !container || !input || !fields.length || fields.length > 2) return;

    const range = fields.length === 2;
    const editor = !container.contains(input);
    const label = trigger.querySelector('span');
    // HTML history snapshots retain the rendered label but reset native fields to their defaults.
    const placeholder = label && (label.dataset.placeholder ??= label.textContent);
    const format = new Intl.DateTimeFormat(root.closest('[lang]')?.lang || undefined, {
      month: range ? 'short' : 'long', day: range ? '2-digit' : 'numeric', year: 'numeric', timeZone: 'UTC',
    });
    const controller = new AbortController();
    const events = { signal: controller.signal };
    const instance = mount(container, input, {
      mode: range ? 'range' : 'single', showMonths: fields.length,
      allowInput: editor, dateFormat: input.dataset.dateFormat || 'Y-m-d',
    });
    function updateLabel() {
      const values = fields.filter(field => field.value).map(field => label?.dataset.dateFormat
        ? instance.formatDate(instance.parseDate(field.value, 'Y-m-d'), label.dataset.dateFormat)
        : format.format(field.valueAsDate));
      trigger.toggleAttribute('data-empty', !values.length);
      if (label) label.textContent = values.length ? values.join(' - ') : placeholder;
    }
    let committed;
    function sync() {
      const values = fields.map(field => field.value).filter(Boolean);
      instance.setDate(values, false, 'Y-m-d');
      const dates = instance.selectedDates;
      if (editor) {
        const rejected = values.length && !dates.length;
        if (rejected) input.value = instance.formatDate(instance.parseDate(values[0], 'Y-m-d'), instance.config.dateFormat);
        input.setCustomValidity(rejected ? 'Choose an available date.' : '');
      }
      const accepted = dates.map(date => instance.formatDate(date, 'Y-m-d'));
      for (const field of fields) if (field.value && !accepted.includes(field.value)) field.value = '';
      committed = fields[0].value;
      if (range && dates.length) instance.jumpToDate(dates[0]);
      updateLabel();
    }
    let notifying = false;
    instance.config.onChange.push(dates => {
      if (editor) input.setCustomValidity('');
      fields.forEach((field, i) => { field.value = dates[i] ? instance.formatDate(dates[i], 'Y-m-d') : ''; });
      committed = fields[0].value;
      updateLabel();
      notifying = true;
      try {
        for (const field of fields) {
          field.dispatchEvent(new Event('input', { bubbles: true }));
          field.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } finally { notifying = false; }
      if (trigger.getAttribute('aria-expanded') === 'true') {
        if (!root.hasAttribute('data-stay-open') && !(range && dates.length === 1)) trigger.click();
      }
    });
    if (editor) {
      const field = fields[0];
      input.addEventListener('input', () => {
        const draft = input.value;
        const value = draft.trim();
        const date = value && parseField(value, instance.config.dateFormat, instance.l10n);
        const allowed = date && instance.isEnabled(date, false);
        input.setCustomValidity(!value || allowed ? '' : date ? 'Choose an available date.' : 'Enter a valid date.');
        const iso = allowed ? instance.formatDate(date, 'Y-m-d') : '';
        if (field.value === iso) return;
        const { selectionStart, selectionEnd, selectionDirection } = input;
        field.value = iso;
        instance.setDate(allowed ? date : [], false);
        input.value = draft;
        if (selectionStart !== null) input.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
        updateLabel();
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }, events);
      function commit() {
        const [selected] = instance.selectedDates;
        if (selected) input.value = instance.formatDate(selected, instance.config.dateFormat);
        if (field.value === committed) return;
        committed = field.value;
        notifying = true;
        try { field.dispatchEvent(new Event('change', { bubbles: true })); }
        finally { notifying = false; }
      }
      input.addEventListener('blur', event => {
        event.stopImmediatePropagation();
        commit();
      }, { ...events, capture: true });
      input.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        commit();
        input.reportValidity();
      }, { ...events, capture: true });
    }
    for (const field of fields) field.addEventListener('change', () => { if (!notifying) sync(); }, events);
    root.addEventListener('click', event => {
      if (trigger.contains(event.target) && trigger.getAttribute('aria-expanded') === 'true') {
        instance.jumpToDate(instance.selectedDates[0]);
        currentDay(instance)?.focus();
      }
    }, events);
    root.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' && (event.target === trigger || (editor && event.target === input))) {
        event.preventDefault();
        if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
        else currentDay(instance)?.focus();
      }
    }, { ...events, capture: true });
    const removeReset = onFormReset(fields[0], sync);
    sync();
    root._destroy = () => {
      controller.abort();
      removeReset();
      instance.destroy();
      trigger.removeAttribute('data-empty');
      if (label) label.textContent = placeholder;
    };
    root.dataset.datePickerInitialized = 'true';
    root.dispatchEvent(new CustomEvent('basecoat:initialized'));
  }

  const basecoat = window.basecoat;
  if (!basecoat) return;
  basecoat.register('calendar', '.calendar:not(.date-picker .calendar)', initCalendar);
  basecoat.register('date-picker', '.date-picker', initDatePicker);
  basecoat.calendar = (root, options) => {
    if (root.closest('.date-picker')) throw new TypeError('basecoat.calendar() configures standalone calendars.');
    calendarOptions.set(root, options);
    if (root.dataset.calendarInitialized) {
      root._destroy();
      delete root.dataset.calendarInitialized;
    }
    initCalendar(root);
    if (root.dataset.calendarInitialized) root.dataset.basecoatComponent = 'calendar';
    return root.querySelector('input')?._flatpickr;
  };
})();
