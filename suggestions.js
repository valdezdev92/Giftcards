const { randomInt } = require('node:crypto');

const samples = [
  'Gracias por hacer más ligeros los días intensos y más divertidos los tranquilos. ¡Que esta Navidad te regale tiempo para descansar y disfrutar!',
  'Qué gusto compartir equipo contigo. Que tus fiestas estén llenas de sobremesas largas, risas y momentos que quieras recordar.',
  'Entre pendientes, cafés y risas, fue un gusto compartir otro año contigo. ¡Te deseo una Navidad tranquila y un año nuevo lleno de buenas sorpresas!',
  'Ojalá estas fiestas encuentres tiempo para las personas y las cosas que más disfrutas. Gracias por toda la buena energía que traes al equipo.',
  'Gracias por tu apoyo y por todas las risas de este año. ¡Que tengas una Navidad bonita, con mucho descanso y algo rico para compartir!',
  'Que esta Navidad te traiga buenos ratos, buena compañía y un descanso bien merecido. ¡Me alegra que seamos compañeras de equipo!'
];

module.exports = function registerSuggestions(app, db) {
  db.exec('CREATE TABLE IF NOT EXISTS suggestion_budget (day TEXT PRIMARY KEY, used INTEGER NOT NULL)');
  const reserve = db.prepare(`INSERT INTO suggestion_budget VALUES (?, 1)
    ON CONFLICT(day) DO UPDATE SET used = used + 1 WHERE used < 60`);

  app.post('/api/suggestions', async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    const previous = Number.isInteger(req.body?.previous) ? req.body.previous : -1;
    const candidates = samples.map((_, index) => index).filter(index => index !== previous);
    const index = candidates[randomInt(candidates.length)];
    const fallback = { message: samples[index], source: 'sample', index };
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key || reserve.run(new Date().toISOString().slice(0, 10)).changes === 0) return fallback;

    try {
      const response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-5-mini',
          store: false,
          max_output_tokens: 400,
          reasoning: { effort: 'minimal' },
          instructions: 'Devuelve únicamente una felicitación de Navidad en español para una compañera de trabajo. Escribe entre 25 y 45 palabras, con tono cálido y profesional. No incluyas nombres, firmas, comillas ni formato Markdown.',
          input: 'Escribe una felicitación original. Inspiración: ' + [
            'pausa y descanso', 'gratitud por el trabajo en equipo', 'risas en la oficina',
            'sobremesa navideña', 'buenos deseos para el próximo año', 'pequeños gestos de apoyo'
          ][randomInt(6)]
        })
      });
      if (!response.ok) {
        req.log.warn({ status: response.status }, 'Suggestion provider request failed');
        return fallback;
      }
      const payload = await response.json();
      const message = payload.output?.flatMap(item => item.content || [])
        .filter(item => item.type === 'output_text')
        .map(item => item.text).join('\n').trim();
      return message && message.length <= 600 ? { message, source: 'ai' } : fallback;
    } catch (error) {
      req.log.warn({ type: error.name }, 'Suggestion provider unavailable');
      return fallback;
    }
  });
};
