function progress(line, text) {
  const title = line.querySelector('span');
  const label = title.textContent;
  const icon = line.querySelector('svg');
  const spinner = turn.querySelector('template').content.firstElementChild.cloneNode(true);
  spinner.classList.add('motion-safe:animate-spin');
  icon.replaceWith(spinner);
  title.classList.add('shimmer');
  title.textContent = text;
  return () => {
    title.textContent = label;
    title.classList.remove('shimmer');
    spinner.replaceWith(icon);
  };
}
