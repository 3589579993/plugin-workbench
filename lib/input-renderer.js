const value = document.getElementById('value');
window.inputDialog.init(params => {
  document.getElementById('message').textContent = params.message;
  value.value = params.value;
  value.focus();
  value.select();
});
document.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  window.inputDialog.submit(value.value);
});
document.getElementById('cancel').onclick = () => window.inputDialog.submit(null);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') window.inputDialog.submit(null);
});
