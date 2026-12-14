export const getValue = option => option.dataset.value ?? option.textContent.trim();
export const getLabel = option => option.dataset.label || option.textContent.trim();
export const toSelected = option => ({ value: getValue(option), label: getLabel(option) });

// Scan only as far as each lookup needs. Keep the first match for the rest of this batch.
export function optionLookup(options, count = 1) {
  if (count < 2) return value => options.find(option => getValue(option) === value);

  const byValue = new Map();
  let index = 0;
  return value => {
    if (byValue.has(value)) return byValue.get(value);
    while (index < options.length) {
      const option = options[index++];
      const key = getValue(option);
      if (!byValue.has(key)) byValue.set(key, option);
      if (key === value) return option;
    }
  };
}
