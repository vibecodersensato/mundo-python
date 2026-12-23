export function showLoadError(message) {
  const existing = document.getElementById('load-error-alert');
  if (existing) {
    existing.remove();
  }

  const root = document.getElementById('app') || document.body;
  const box = document.createElement('div');
  box.id = 'load-error-alert';
  box.className = 'alert-error';
  box.setAttribute('role', 'alert');

  const title = document.createElement('h2');
  title.className = 'alert-error__title';
  title.textContent = 'ERRO AO CARREGAR';

  const body = document.createElement('p');
  body.textContent =
    message ||
    'Não foi possível carregar um recurso da fase. Tente recarregar a página.';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'alert-error__action';
  button.textContent = 'RECARREGAR';
  button.addEventListener('click', () => window.location.reload());

  box.append(title, body, button);
  root.appendChild(box);
}
