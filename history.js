const { createHash, createHmac, timingSafeEqual } = require('node:crypto');

const cookieName = 'giftcards_owner';
const sessionSeconds = 8 * 60 * 60;
const rowsPerPage = 20;

function sameText(left, right) {
  const hash = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(left), hash(right));
}

module.exports = function registerHistory(app, db, cardQr) {
  const password = process.env.GIFTCARDS_OWNER_PASSWORD?.trim();
  const secure = process.env.PUBLIC_URL?.startsWith('https://') ? '; Secure' : '';
  const list = db.prepare('SELECT rowid AS position, id, recipient, sender, message, theme FROM cards WHERE rowid < ? ORDER BY rowid DESC LIMIT ?');
  const exists = db.prepare('SELECT 1 FROM cards WHERE id = ?');
  let loginWindow = 0;
  let failures = 0;

  function signature(expires) {
    return createHmac('sha256', password).update('giftcards-owner:' + expires).digest('base64url');
  }

  function setSession(reply, token, maxAge) {
    reply.header('Set-Cookie', cookieName + '=' + token + '; Path=/api/history; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + secure);
  }

  function configured(reply) {
    reply.header('Cache-Control', 'no-store');
    if (password?.length >= 12) return true;
    reply.code(503).send({ error: 'El historial aún no tiene una contraseña de propietario configurada.' });
    return false;
  }

  function authorize(req, reply) {
    if (!configured(reply)) return false;
    const token = req.headers.cookie?.split(';').map(value => value.trim())
      .find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
    const [expires, proof] = token?.split('.') || [];
    if (/^\d{10,12}$/.test(expires) && proof && Number(expires) > Date.now() / 1000
        && sameText(proof, signature(expires))) return true;
    reply.code(401).send({ error: 'Inicia sesión para ver tus tarjetas.' });
    return false;
  }

  app.get('/mis-tarjetas', (_, reply) => reply.sendFile('history.html'));
  app.post('/api/history/session', (req, reply) => {
    if (!configured(reply)) return;
    if (Date.now() - loginWindow >= 60000) {
      loginWindow = Date.now();
      failures = 0;
    }
    const supplied = req.body?.password;
    if (typeof supplied !== 'string' || !sameText(supplied, password)) {
      failures++;
      if (failures > 8) return reply.code(429).send({ error: 'Demasiados intentos. Espera un minuto y vuelve a probar.' });
      return reply.code(401).send({ error: 'La contraseña es incorrecta.' });
    }
    if (failures > 8) return reply.code(429).send({ error: 'Demasiados intentos. Espera un minuto y vuelve a probar.' });
    failures = 0;
    const expires = String(Math.floor(Date.now() / 1000) + sessionSeconds);
    setSession(reply, expires + '.' + signature(expires), sessionSeconds);
    return { ok: true };
  });

  app.delete('/api/history/session', (_, reply) => {
    reply.header('Cache-Control', 'no-store');
    setSession(reply, '', 0);
    return { ok: true };
  });

  app.get('/api/history', (req, reply) => {
    if (!authorize(req, reply)) return;
    const before = req.query.before === undefined ? Number.MAX_SAFE_INTEGER : Number(req.query.before);
    if (!Number.isSafeInteger(before) || before < 1) return reply.code(400).send({ error: 'Página inválida.' });
    const cards = list.all(before, rowsPerPage + 1);
    const hasMore = cards.length > rowsPerPage;
    if (hasMore) cards.pop();
    return { cards, next: hasMore ? cards.at(-1).position : null };
  });

  app.get('/api/history/:id/qr', async (req, reply) => {
    if (!authorize(req, reply)) return;
    const { id } = req.params;
    if (!/^[A-Za-z0-9_-]{12}$/.test(id) || !exists.get(id)) return reply.code(404).send({ error: 'No encontramos esa tarjeta.' });
    const { qr } = await cardQr(id);
    return reply.type('image/svg+xml').header('Content-Disposition', 'attachment; filename="giftcards-' + id + '.svg"').send(qr);
  });
};
