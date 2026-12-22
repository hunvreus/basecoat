const turn = document.getElementById('EXAMPLE_ID');
const button = turn.lastElementChild;
const form = turn.querySelector('form');
const thought = turn.querySelector('details');
const [spinner, check] = turn.querySelector('template').content.children;
spinner.classList.add('motion-safe:animate-spin');
const label = thought.querySelector('span');
const result = form.nextElementSibling;
const output = turn.querySelector('output');
button.onclick = async () => {
  const reset = !turn.firstElementChild.hidden;
  for (const message of turn.querySelectorAll('.message')) message.hidden = reset;
  button.textContent = reset ? 'Send message' : 'Reset';
  result.hidden = true;
  output.value = '';
  form.hidden = true;
  if (reset) return;
  button.hidden = true;
  thought.open = true;
  thought.querySelector('svg').replaceWith(spinner.cloneNode(true));
  label.classList.add('shimmer');
  label.textContent = 'Thinking';
  await new Promise(resolve => setTimeout(resolve, 1000));
  if (!turn.isConnected) return;
  thought.querySelector('svg').replaceWith(check.cloneNode(true));
  label.classList.remove('shimmer');
  label.textContent = 'Thought';
  thought.open = false;
  button.hidden = false;
  form.hidden = false;
  form.querySelector('button').focus({ preventScroll: true });
};
form.onsubmit = async event => {
  event.preventDefault();
  button.hidden = true;
  const approved = event.submitter.value === 'allow';
  form.hidden = true;
  result.hidden = false;
  const status = result.querySelector('span');
  if (approved) {
    status.classList.add('shimmer');
    status.textContent = 'Running rm -rf dist';
  } else {
    status.textContent = 'Denied rm -rf dist';
  }
  await new Promise(resolve => setTimeout(resolve, 600));
  if (!turn.isConnected) return;
  status.classList.remove('shimmer');
  status.textContent = approved ? 'Ran rm -rf dist' : 'Denied rm -rf dist';
  output.value = approved ? 'Removed the dist folder.' : 'Okay, I left the dist folder in place.';
  button.hidden = false;
  button.focus({ preventScroll: true });
};
