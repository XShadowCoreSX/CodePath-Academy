// Связь страниц с оболочкой приложения (заголовок топбара, перерисовка оболочки).

let headerSetter = null;
let shellRefresher = null;

export function bindShell({ setHeader, refreshShell }) {
  headerSetter = setHeader;
  shellRefresher = refreshShell;
}

export function setHeader(title, subtitle = '') {
  if (headerSetter) headerSetter(title, subtitle);
}

export function refreshShell() {
  if (shellRefresher) shellRefresher();
}
