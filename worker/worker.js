// Okuyucu için Telegram köprüsü (Cloudflare Worker).
// Gerekli ayarlar: KV bağlaması "DOCS"; Workers AI bağlaması "AI" (özet / kitaba soru, ücretsiz kota); gizli değişkenler BOT_TOKEN, APP_KEY, WEBHOOK_SECRET.
// Hiçbir şifre bu dosyada yoktur.
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization,content-type',
  'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
};
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

    // Telegram'dan gelen mesajlar
    if (req.method === 'POST' && url.pathname === '/webhook') {
      if (req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('no', { status: 403 });
      const u = await req.json().catch(() => ({}));
      const m = u.message || u.channel_post;
      const d = m && m.document;
      if (!d) return new Response('ok');
      // Yalnızca ilk yazan kişi (sen) sahibi olur; başkalarının mesajı yok sayılır.
      if (m.chat.type !== 'private') return new Response('ok');
      const owner = await env.DOCS.get('owner');
      const from = String(m.chat.id);
      if (!owner) await env.DOCS.put('owner', from);
      else if (owner !== from) return new Response('ok');
      const name = d.file_name || 'telegram.pdf';
      if (d.mime_type === 'application/pdf' || /\.pdf$/i.test(name)) {
        await env.DOCS.put('doc:' + d.file_unique_id, JSON.stringify({ uid: d.file_unique_id, fid: d.file_id, name, size: d.file_size || 0, date: (m.date || 0) * 1000 }));
        const big = (d.file_size || 0) > 20 * 1024 * 1024;
        await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/sendMessage', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ chat_id: m.chat.id, text: big ? 'Alındı ama 20 MB üstü, uygulamaya indirilemez: ' + name : 'Alındı: ' + name.replace(/\.pdf$/i, '') + '. Okuyucu uygulamasında Telegram dan getir ile ekleyebilirsin.' }),
        });
      }
      return new Response('ok');
    }

    // Uygulamadan gelen istekler
    if (req.headers.get('authorization') !== 'Bearer ' + env.APP_KEY) return json({ error: 'yetkisiz' }, 401);

    if (req.method === 'GET' && url.pathname === '/list') {
      const ks = await env.DOCS.list({ prefix: 'doc:' });
      const docs = (await Promise.all(ks.keys.map(k => env.DOCS.get(k.name, 'json')))).filter(Boolean).sort((a, b) => a.date - b.date);
      return json({ docs });
    }
    if (req.method === 'GET' && url.pathname.startsWith('/file/')) {
      const d = await env.DOCS.get('doc:' + decodeURIComponent(url.pathname.slice(6)), 'json');
      if (!d) return json({ error: 'yok' }, 404);
      const g = await (await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/getFile?file_id=' + encodeURIComponent(d.fid))).json();
      if (!g.ok) return json({ error: g.description || 'getFile' }, 502);
      const r = await fetch('https://api.telegram.org/file/bot' + env.BOT_TOKEN + '/' + g.result.file_path);
      return new Response(r.body, { status: r.status, headers: { ...CORS, 'content-type': 'application/pdf' } });
    }
    if (req.method === 'POST' && url.pathname === '/ai') {
      if (!env.AI) return json({ error: 'AI bağlaması yok' }, 501);
      const b = await req.json().catch(() => ({}));
      const system = String(b.system || '').slice(0, 2000), user = String(b.user || '').slice(0, 24000);
      if (!user) return json({ error: 'boş' }, 400);
      try {
        const r = await env.AI.run(env.AI_MODEL || '@cf/google/gemma-3-12b-it', {
          messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: 700, temperature: 0.3,
        });
        const text = (r && (r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content))) || '';
        return json({ text: String(text) });
      } catch (e) {
        const m = String(e && e.message || e);
        return json({ error: m.slice(0, 200) }, /limit|quota|neuron|capacity/i.test(m) ? 429 : 502);
      }
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/doc/')) {
      await env.DOCS.delete('doc:' + decodeURIComponent(url.pathname.slice(5)));
      return json({ ok: true });
    }
    return json({ error: 'bulunamadı' }, 404);
  },
};
