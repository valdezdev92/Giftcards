const login = document.getElementById('history-login');
const list = document.getElementById('history-list');
const items = document.getElementById('history-items');
const status = document.getElementById('history-status');
const more = document.getElementById('history-more');
let next = null;

function renderCard(card) {
  const item = document.createElement('li');
  const title = document.createElement('h3');
  title.textContent = 'Para ' + card.recipient;
  const sender = document.createElement('p');
  sender.textContent = 'De ' + card.sender;
  const message = document.createElement('p');
  message.className = 'history-message';
  message.textContent = card.message;
  const actions = document.createElement('div');
  actions.className = 'actions';
  const open = document.createElement('a');
  open.href = '/c/' + encodeURIComponent(card.id);
  open.textContent = 'Abrir tarjeta';
  const qr = document.createElement('a');
  qr.href = '/api/history/' + encodeURIComponent(card.id) + '/qr';
  qr.download = '';
  qr.textContent = 'Descargar QR';
  actions.append(open, qr);
  item.append(title, sender, message, actions);
  items.append(item);
}

async function loadCards(before) {
  more.disabled = true;
  try {
    const response = await fetch('/api/history' + (before ? '?before=' + before : ''), { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) {
      login.hidden = response.status !== 401;
      list.hidden = true;
      items.replaceChildren();
      status.textContent = data.error;
      return;
    }

    if (!before) items.replaceChildren();
    data.cards.forEach(renderCard);
    next = data.next;
    more.hidden = next === null;
    login.hidden = true;
    list.hidden = false;
    status.textContent = items.childElementCount ? '' : 'Todavía no hay tarjetas guardadas.';
  } catch {
    status.textContent = 'No pudimos cargar las tarjetas. Vuelve a intentarlo.';
  } finally {
    more.disabled = false;
  }
}

login.addEventListener('submit', async event => {
  event.preventDefault();
  const button = login.querySelector('button');
  button.disabled = true;
  try {
    const response = await fetch('/api/history/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: login.elements.password.value })
    });
    if (!response.ok) {
      status.textContent = (await response.json()).error;
      return;
    }
    login.reset();
    await loadCards();
  } catch {
    status.textContent = 'No pudimos iniciar sesión. Vuelve a intentarlo.';
  } finally {
    button.disabled = false;
  }
});

more.addEventListener('click', () => loadCards(next));
document.getElementById('history-logout').addEventListener('click', async () => {
  try {
    const response = await fetch('/api/history/session', { method: 'DELETE' });
    if (!response.ok) throw new Error();
    await loadCards();
  } catch {
    status.textContent = 'No pudimos cerrar la sesión. Vuelve a intentarlo.';
  }
});

loadCards();
