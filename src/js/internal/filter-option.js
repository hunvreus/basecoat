export function filterOption(option, term, label) {
  const matches = !term || option.hasAttribute('data-force')
    || (option.dataset.filter || label || option.textContent).toLowerCase().includes(term)
    || option.dataset.keywords?.toLowerCase().split(/[\s,]+/).some(word => word.includes(term));
  const hidden = String(!matches);
  if (option.getAttribute('aria-hidden') !== hidden) option.setAttribute('aria-hidden', hidden);
}
