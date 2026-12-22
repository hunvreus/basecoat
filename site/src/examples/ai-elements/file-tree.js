const tree = document.getElementById('EXAMPLE_ID');
for (const file of tree.querySelectorAll('button')) {
  file.onclick = () => {
    tree.querySelector('[aria-current]')?.removeAttribute('aria-current');
    file.setAttribute('aria-current', 'true');
  };
}
