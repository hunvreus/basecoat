for (const menu of form.querySelectorAll('.dropdown-menu')) {
  menu.addEventListener('click', event => {
    const option = event.target.closest('[role="menuitemradio"]');
    if (!option) return;
    const value = option.textContent.trim();
    menu.querySelector('input').value = value;
    menu.querySelector('button span:last-of-type').textContent = value;
  });
}
