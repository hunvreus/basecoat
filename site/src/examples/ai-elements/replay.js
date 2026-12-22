const turn = document.getElementById('EXAMPLE_ID');
const replay = turn.querySelector('button');
const activity = turn.querySelector('.trace');
const answer = turn.querySelector('.message:last-of-type > div > p');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function stream(element) {
  const words = element.textContent.split(' ');
  element.textContent = '';
  element.hidden = false;
  for (const word of words) {
    element.append((element.textContent ? ' ' : '') + word);
    if (!turn.isConnected) break;
    await pause(30);
  }
}

replay.addEventListener('click', async () => {
  replay.hidden = true;
  answer.hidden = true;
  // Play activity
  if (!turn.isConnected) return;
  replay.hidden = false;
  if (document.activeElement === document.body) replay.focus({ preventScroll: true });
});
