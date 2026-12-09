const byId = id => document.getElementById(id);
const form = byId('form');
const card = byId('card');
const envelope = byId('envelope');
const music = byId('card-music');
const musicToggle = byId('music-toggle');
const sample = byId('message').textContent;
const result = byId('result');
let shareUrl;
let qrBlob;

function render({ recipient, sender, message, theme }) {
  card.dataset.theme = theme;
  byId('to').textContent = recipient ? 'Para ' + recipient : 'Para alguien especial';
  byId('message').textContent = message || sample;
  byId('from').textContent = sender ? 'Con cariño, ' + sender : '';
}

const snow = card.querySelector('.snow');
for (let i = 0; i < 20; i++) {
  const flake = document.createElement('span');
  flake.style.left = ((i * 37) % 100) + '%';
  flake.style.top = ((i * 29) % 82) + '%';
  flake.style.setProperty('--delay', (i % 6) * 110 + 'ms');
  flake.style.setProperty('--size', (2 + i % 4) + 'px');
  snow.append(flake);
}

function values() {
  return Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
}

async function loadCard() {
  document.body.classList.add('recipient');
  card.hidden = true;
  byId('card-loading').hidden = false;
  document.querySelector('meta[name=theme-color]').content = '#162721';
  try {
    const response = await fetch('/api/cards' + location.pathname.slice(2));
    if (!response.ok) throw new Error();
    const data = await response.json();
    render(data);
    document.title = '¡Feliz Navidad, ' + data.recipient + '! · Giftcards';
    music.src = '/noche-de-paz.m4a';
    envelope.hidden = false;
  } catch {
    const error = byId('card-error');
    error.textContent = 'No pudimos abrir esta tarjeta. Revisa el enlace o vuelve a escanear el QR.';
    error.hidden = false;
  } finally {
    byId('card-loading').hidden = true;
  }
}

if (location.pathname.startsWith('/c/')) loadCard();

function playMusic() {
  // Call play within the tap handler so mobile browsers recognize the user gesture.
  music.play().catch(() => {
    musicToggle.textContent = 'Activar música';
  });
}

music.addEventListener('playing', () => {
  musicToggle.textContent = 'Silenciar música';
});

music.addEventListener('pause', () => {
  musicToggle.textContent = 'Activar música';
});

musicToggle.addEventListener('click', () => {
  if (music.paused) playMusic();
  else music.pause();
});

envelope.addEventListener('click', async () => {
  envelope.disabled = true;
  playMusic();

  if (envelope.animate && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    envelope.classList.add('opening');
    const exit = envelope.animate([
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: .62 },
      { opacity: 0, offset: 1 }
    ], { duration: 620, easing: 'linear', fill: 'forwards' });

    try {
      await exit.finished;
    } catch {
      // Reveal the card even if the animation is canceled.
    }
  }

  envelope.hidden = true;
  musicToggle.hidden = false;
  card.hidden = false;
  byId('greeting').focus({ preventScroll: true });
}, { once: true });

form.addEventListener('input', () => render(values()));
const suggestButton = byId('suggest');
let previousSample;

suggestButton.addEventListener('click', async () => {
  const field = form.elements.namedItem('message');
  const original = field.value;
  const status = byId('suggest-status');
  suggestButton.disabled = true;
  status.textContent = 'Buscando una felicitación…';

  try {
    const response = await fetch('/api/suggestions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previous: previousSample })
    });
    if (!response.ok) throw new Error();
    const suggestion = await response.json();
    if (field.value !== original) {
      status.textContent = 'Conservamos el texto que estás escribiendo.';
      return;
    }
    previousSample = suggestion.index;
    field.value = suggestion.message;
    render(values());
    status.textContent = suggestion.source === 'ai'
      ? 'Sugerencia de IA lista para editar.'
      : 'Felicitación de muestra lista para editar.';
  } catch {
    status.textContent = 'No pudimos sugerir un mensaje. Inténtalo de nuevo.';
  } finally {
    suggestButton.disabled = false;
  }
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  const submit = form.querySelector('button');
  const status = byId('status');
  submit.disabled = true;
  status.textContent = 'Creando tarjeta…';
  try {
    const response = await fetch('/api/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values())
    });
    if (!response.ok) throw new Error();
    const data = await response.json();
    shareUrl = data.url;
    if (qrBlob) URL.revokeObjectURL(qrBlob);
    qrBlob = URL.createObjectURL(new Blob([data.qr], { type: 'image/svg+xml' }));
    byId('qr').src = qrBlob;
    byId('download').href = qrBlob;
    byId('open').href = data.path;
    byId('share-status').textContent = '';
    status.textContent = '';
    result.hidden = false;
    byId('result-title').focus();
  } catch {
    status.textContent = 'No pudimos crear la tarjeta. Revisa los campos y vuelve a intentarlo.';
  } finally {
    submit.disabled = false;
  }
});

byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrl);
    byId('share-status').textContent = 'Enlace copiado.';
  } catch {
    byId('share-status').textContent = shareUrl;
  }
});

byId('print').addEventListener('click', () => window.print());
