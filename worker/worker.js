// Okuyucu için Telegram köprüsü (Cloudflare Worker).
// Gerekli ayarlar: KV bağlaması "DOCS"; Workers AI bağlaması "AI" (özet / kitaba soru, ücretsiz kota); gizli değişkenler BOT_TOKEN, APP_KEY, WEBHOOK_SECRET.
// Hiçbir şifre bu dosyada yoktur.
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization,content-type,x-auth',
  'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
};
// Model listesi: önce ilki denenir; erişim/kaldırılma/boş yanıt olursa sıradakine geçilir. Değiştirmek için bu satırı düzenle
// (ya da Worker ayarlarında AI_MODELS değişkenini virgülle ayrılmış model adlarıyla ver). Katalog: developers.cloudflare.com/workers-ai/models
const MODELS = ['@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
const RATES = { '@cf/mistralai/mistral-small-3.1-24b-instruct': [31876, 50488], '@cf/meta/llama-4-scout-17b-16e-instruct': [24545, 77273], '@cf/meta/llama-3.3-70b-instruct-fp8-fast': [26668, 204805] };
const BUDGET = 10000; // Workers AI ücretsiz günlük hak (nöron), UTC 00:00'da yenilenir
const GUEST_CAP = 9000; // Google ile girenler ortak hakkın bu kadarını kullanabilir; kalanı sahibe ayrılır
const USER_BUDGET = 1500; // kullanıcı başına günlük nöron (yaklaşık 6 soru)
// Google OAuth istemci kimliği herkese açıktır (gizli değil). Belirteç bu uygulama için verilmemişse reddedilir.
const GOOGLE_CID = '1057961440597-vpejh576rq30v6opsci46bpadr4k380d.apps.googleusercontent.com';
const tokCache = new Map(); // belirteç özeti -> { sub, exp }
async function sha(x) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))].map(b => b.toString(16).padStart(2, '0')).join(''); }
// Google erişim belirtecini Google'a doğrulat; bu uygulama için verilmiş ve openid kapsamlıysa kullanıcının sabit kimliğini (sub) döndürür.
async function googleUser(tok) {
  if (!tok || tok.length > 4096 || !/^[\w.~+\/-]+=*$/.test(tok)) return null;
  const hk = await sha(tok), c = tokCache.get(hk);
  if (c && c.exp > Date.now()) return c.sub;
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(tok));
  if (!r.ok) return null;
  const t = await r.json().catch(() => null);
  if (!t || (t.aud !== GOOGLE_CID && t.azp !== GOOGLE_CID) || !t.sub || !(Number(t.expires_in) > 0)) return null;
  if (tokCache.size > 500) tokCache.clear();
  tokCache.set(hk, { sub: String(t.sub), exp: Date.now() + Math.min(Number(t.expires_in), 300) * 1000 });
  return String(t.sub);
}
const userKey = (sub) => 'aiu:' + new Date().toISOString().slice(0, 10) + ':' + sub;
async function userLeft(env, sub, glob) {
  const s = (await env.DOCS.get(userKey(sub), 'json')) || { n: 0, neu: 0 };
  const avg = s.n ? Math.max(60, s.neu / s.n) : 250;
  const room = Math.min(USER_BUDGET - s.neu, GUEST_CAP - glob.neu);
  return { n: s.n, neu: Math.round(s.neu), budget: USER_BUDGET, left: Math.max(0, Math.floor(room / avg)), u: s };
}
const aiKey = () => 'ai:' + new Date().toISOString().slice(0, 10);
async function aiLeft(env) {
  const s = (await env.DOCS.get(aiKey(), 'json')) || { n: 0, neu: 0 };
  const avg = s.n ? Math.max(60, s.neu / s.n) : 250;
  return { n: s.n, neu: Math.round(s.neu), budget: BUDGET, left: Math.max(0, Math.floor((BUDGET - s.neu) / avg)) };
}
async function aiAdd(env, st, neu) {
  const n = st.n + 1, tot = st.neu + neu;
  await env.DOCS.put(aiKey(), JSON.stringify({ n, neu: tot }), { expirationTtl: 172800 });
  return aiLeft(env);
}
// Sabit sürede karşılaştırma (anahtar tahmin saldırılarına karşı)
async function safeEq(a, b) {
  const e = new TextEncoder(), h = async x => new Uint8Array(await crypto.subtle.digest('SHA-256', e.encode(x)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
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
    // Herkes: yalnızca yapay zekâ uçları, Google belirteciyle (x-auth: google). Sahip anahtarı her şeye yetkilidir.
    let guest = null;
    const authH = req.headers.get('authorization') || '';
    if (req.headers.get('x-auth') === 'google') {
      if (!(url.pathname === '/ai' || url.pathname === '/ai-left')) return json({ error: 'yetkisiz' }, 401);
      const sub = await googleUser(authH.replace(/^Bearer /, '')).catch(() => null);
      if (!sub) return json({ error: 'yetkisiz' }, 401);
      guest = sub;
    } else if (!(await safeEq(authH, 'Bearer ' + env.APP_KEY))) return json({ error: 'yetkisiz' }, 401);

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
    if (req.method === 'GET' && url.pathname === '/ai-left') {
      if (!guest) return json(await aiLeft(env));
      const u = await userLeft(env, guest, await aiLeft(env)); delete u.u; return json(u);
    }
    if (req.method === 'POST' && url.pathname === '/ai') {
      if (!env.AI) return json({ error: 'AI bağlaması yok' }, 501);
      const b = await req.json().catch(() => ({}));
      const system = String(b.system || '').slice(0, 2000), user = String(b.user || '').slice(0, 24000);
      if (!user) return json({ error: 'boş' }, 400);
      const st = await aiLeft(env);
      let ul = null;
      if (guest) {
        ul = await userLeft(env, guest, st);
        if (ul.left <= 0) { delete ul.u; return json({ error: 'Bugünkü ücretsiz hakkın doldu', left: ul }, 429); }
      }
      if (st.neu >= BUDGET) return json({ error: 'Bugünkü ücretsiz hak doldu', left: st }, 429);
      const errs = [];
      for (const model of (env.AI_MODELS ? env.AI_MODELS.split(',').map(x => x.trim()).filter(Boolean) : MODELS)) {
        try {
          const r = await env.AI.run(model, { messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: 700, temperature: 0.3 });
          const text = (r && (r.response || (r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content))) || '';
          if (!text) { errs.push(model.split('/').pop() + ': boş yanıt'); continue; }
          const us = (r && r.usage) || {}, rt = RATES[model] || [30000, 50000];
          const neu = us.neurons || ((us.prompt_tokens || (system.length + user.length) / 3) * rt[0] + (us.completion_tokens || String(text).length / 3) * rt[1]) / 1e6;
          const all = await aiAdd(env, st, neu);
          if (guest) {
            const nu = { n: ul.u.n + 1, neu: ul.u.neu + neu };
            await env.DOCS.put(userKey(guest), JSON.stringify(nu), { expirationTtl: 172800 });
            const l2 = await userLeft(env, guest, all); delete l2.u;
            return json({ text: String(text), model: model.split('/').pop(), left: l2 });
          }
          return json({ text: String(text), model: model.split('/').pop(), left: all });
        } catch (e) { errs.push(model.split('/').pop() + ': ' + String(e && e.message || e).slice(0, 160)); }
      }
      const m = errs.join(' | ');
      console.error('ai', m);
      return json({ error: m }, /allocation|limit|quota|neuron|capacity/i.test(m) ? 429 : 502);
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/doc/')) {
      await env.DOCS.delete('doc:' + decodeURIComponent(url.pathname.slice(5)));
      return json({ ok: true });
    }
    return json({ error: 'bulunamadı' }, 404);
  },
};
