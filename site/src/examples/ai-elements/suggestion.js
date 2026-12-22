const replies = new Map([
  ['Add a dark mode toggle', 'Added a button to the header that calls window.basecoat.theme.toggle().'],
  ['Fix the failing build', 'The build failed on a missing import in settings.js. I added it and the build passes.'],
  ['Write tests for the form', 'Added four tests in signup-form.test.ts. They cover the empty, invalid and valid states.'],
  ['Switch to Nova', 'Switched the Basecoat import to basecoat-css/nova.css. The markup stays the same.'],
  ['Add a loading state', 'Added Basecoat skeletons to the dashboard while the data loads.'],
  ['Find unused dependencies', 'Three packages are not imported anywhere: lodash, moment and classnames. Should I remove them?'],
]);
const turn = form.querySelector('[aria-live]');
function showReply(prompt) {
  turn.hidden = false;
  turn.querySelector('.bubble p').textContent = prompt;
  turn.querySelector(':scope > p').textContent = replies.get(prompt) ?? 'This demo only knows the suggestions. Pick one.';
}
for (const button of form.querySelectorAll('.scroll-fade-x button')) {
  button.onclick = () => {
    field.value = button.textContent;
    form.requestSubmit();
  };
}
form.addEventListener('submit', () => showReply(field.value.trim()), true);
