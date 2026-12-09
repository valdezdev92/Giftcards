const Fastify = require('fastify');
const { DatabaseSync } = require('node:sqlite');
const { randomBytes } = require('node:crypto');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const QRCode = require('qrcode');

const app = Fastify({ logger: true, bodyLimit: 8192 });
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'cards.sqlite'));
db.exec('PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, recipient TEXT, sender TEXT, message TEXT, theme TEXT)');
const create = db.prepare('INSERT INTO cards VALUES (?, ?, ?, ?, ?)');
const find = db.prepare('SELECT recipient, sender, message, theme FROM cards WHERE id = ?');
const property = (maxLength) => ({ type: 'string', minLength: 1, maxLength });
const themes = ['pine', 'berry', 'night'];

async function cardQr(id) {
  const cardPath = '/c/' + id;
  const base = process.env.PUBLIC_URL || 'http://localhost:' + (process.env.PORT || 3000);
  const url = new URL(cardPath, base).href;
  const qr = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 });
  return { path: cardPath, url, qr };
}

app.register(require('@fastify/static'), { root: path.join(__dirname, 'public') });
require('./suggestions')(app, db);
require('./history')(app, db, cardQr);
app.get('/health', () => ({ status: 'ok' }));
app.get('/c/:id', (_, reply) => reply.sendFile('index.html'));
app.get('/api/cards/:id', (req, reply) => {
  const card = find.get(req.params.id);
  return card || reply.code(404).send({ error: 'No encontramos esa tarjeta.' });
});
app.post('/api/cards', {
  schema: {
    body: {
      type: 'object', required: ['recipient', 'sender', 'message', 'theme'],
      properties: {
        recipient: property(60), sender: property(60), message: property(600),
        theme: { type: 'string', enum: themes }
      }
    }
  }
}, async (req, reply) => {
  const { theme } = req.body;
  const [recipient, sender, message] = ['recipient', 'sender', 'message'].map(key => req.body[key].trim());
  if (!recipient || !sender || !message) return reply.code(400).send({ error: 'Completa los tres campos.' });
  const id = randomBytes(9).toString('base64url');
  const { path, url, qr } = await cardQr(id);
  create.run(id, recipient, sender, message, theme);
  return reply.code(201).send({ path, url, qr });
});

app.listen({ port: Number(process.env.PORT || 3000), host: '0.0.0.0' }).catch(error => {
  app.log.error(error);
  process.exitCode = 1;
});
