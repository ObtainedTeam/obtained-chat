// Telegram: één groep per merk met onderwerpen (forum). Elk chatgesprek is een onderwerp.
const api = (token, method, body) =>
  fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }).then((r) => r.json());

const esc = (s = '') => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function tg(b) {
  const token = b.secret('telegramToken');
  const chat_id = b.secret('telegramChat');
  const ok = Boolean(token && chat_id);
  return {
    ok,
    async createTopic(title) {
      if (!ok) return null;
      const r = await api(token, 'createForumTopic', { chat_id, name: title.slice(0, 120) });
      return r.ok ? r.result.message_thread_id : null;
    },
    // Telegram is alleen voor meldingen: een nieuwe vraag die het team moet beantwoorden (en het verlopen
    // van de 15 minuten). Ook "stille" berichten geven op een telefoon een melding, dus al het andere
    // (klantberichten, antwoorden van de agent, statuswijzigingen) gaat niet naar Telegram maar staat in het dashboard.
    async send(topicId, html, buttons, opts = {}) {
      if (!ok || !topicId || !opts.notify) return null;
      return api(token, 'sendMessage', {
        chat_id, message_thread_id: topicId || undefined, text: html.slice(0, 4000), parse_mode: 'HTML',
        disable_web_page_preview: true, disable_notification: !opts.notify,
        reply_markup: buttons ? { inline_keyboard: buttons } : undefined,
      });
    },
    async rename(topicId, title) {
      if (!ok || !topicId) return null;
      return api(token, 'editForumTopic', { chat_id, message_thread_id: topicId, name: title.slice(0, 120) });
    },
    answerCallback: (id, text) => ok && api(token, 'answerCallbackQuery', { callback_query_id: id, text }),
  };
}

export const controls = (id) => [[
  { text: '🙋 Overnemen', callback_data: `take:${id}` },
  { text: '🤖 Terug naar agent', callback_data: `agent:${id}` },
  { text: '✅ Afgehandeld', callback_data: `done:${id}` },
]];

export { esc };
