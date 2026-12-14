// Camper App – KI-Assistent: Fragen rund ums Campen, mit eigenem Schlüssel für Claude (Anthropic) oder Gemini (Google)
// Der Schlüssel bleibt nur auf diesem Handy. Auf Wunsch gehen ungefährer Standort, Fahrzeug und Orte aus der Karte mit.
{
const A = window.App, { esc, store, toast, $ } = A;
const PROV = {
  claude: { name: 'Claude (Anthropic)', models: [['claude-haiku-5-5', 'Claude Haiku 5.5 – schnell & günstig'], ['claude-sonnet-5-5', 'Claude Sonnet 5.5 – gründlicher']], keyUrl: 'https://console.anthropic.com', keyHint: 'beginnt mit sk-ant-' },
  gemini: { name: 'Gemini (Google)', models: [['gemini-3.8-flash', 'Gemini 3.8 Flash'], ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite – sparsam']], keyUrl: 'https://aistudio.google.com/apikey', keyHint: 'aus Google AI Studio' } };
let S = Object.assign({ prov: 'claude', model: '', keys: {}, ctx: true }, store.get('ai', {}));
let chat = store.get('aiChat', []);
const save = () => store.set('ai', S);
const saveChat = () => { chat = chat.slice(-30); store.set('aiChat', chat); };
const model = () => S.model || PROV[S.prov].models[0][0];
const key = () => (S.keys[S.prov] || '').trim();
let busy = false, lastNear = [];

const QUICK = ['Wo kann ich heute Nacht in der Nähe stehen?', 'Was kann man hier in der Gegend unternehmen?', 'Was muss ich für dieses Land beim Wohnmobil beachten?', 'Was koche ich heute mit wenig Zutaten im Wohnmobil?'];

// ---------- Hintergrundwissen für die KI ----------
async function context() {
  const v = A.vehicle ? A.vehicle() : null, lines = [];
  lines.push('Heute: ' + new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.');
  if (v) lines.push(`Fahrzeug: ${v.name}, Höhe ${v.height} m, Breite ${v.width} m, Länge ${v.length} m, Gewicht ${v.weight} t${v.fuel ? ', ' + v.fuel : ''}.`);
  lastNear = [];
  if (S.ctx) {
    const c = A.me ? { lng: A.me[0], lat: A.me[1] } : A.map.getCenter();
    const place = await Promise.race([A.revGeo(c.lat, c.lng), A.sleep(3000).then(() => '')]);
    lines.push(`${A.me ? 'Standort' : 'Kartenausschnitt'}: ungefähr ${c.lat.toFixed(2)}, ${c.lng.toFixed(2)}${place ? ' (' + place + ')' : ''}.`);
    lastNear = A.nearby ? A.nearby(25) : [];
    if (lastNear.length) lines.push('Orte aus der Karte der App (Name – Art – Entfernung von der Kartenmitte – Preis falls bekannt):\n' + lastNear.map(o => `- ${o.name} – ${o.kind} – ${o.km.toFixed(1)} km${o.price != null ? ' – ' + (o.price ? o.price.toFixed(0) + ' €' : 'kostenlos') : ''}`).join('\n'));
  }
  return lines.join('\n');
}
const SYSTEM = `Du bist der Camping-Assistent der „Camper App“ für Reisen mit dem Wohnmobil. Antworte auf Deutsch, kurz, freundlich und praktisch – die Antwort wird auf einem Handy gelesen (höchstens etwa 150 Wörter, kurze Listen sind gut).
Berücksichtige die Maße und das Gewicht des Fahrzeugs bei Straßen, Plätzen, Fähren und Regeln (z. B. über 3,5 t).
Erfinde keine Plätze, Adressen, Preise oder Öffnungszeiten. Nutze bevorzugt die mitgeschickten Orte aus der Karte und nenne sie mit genau diesem Namen. Wenn du unsicher bist, sag es und empfiehl, es vor Ort oder beim Betreiber zu prüfen.
Bei Gasgeruch, Gas- oder 230-V-Problemen zuerst auf Sicherheit hinweisen und einen Fachbetrieb empfehlen. Bei Notfällen: Notruf 112.`;

// ---------- Anfrage ----------
function errText(code, text) {
  let msg = ''; try { const j = JSON.parse(text); msg = (j.error && (j.error.message || j.error.type)) || j.message || ''; } catch (e) { msg = String(text || '').slice(0, 160); }
  if (code === 0) return 'Keine Verbindung zum KI-Dienst. Internet prüfen und nochmal versuchen.';
  if (code === 401 || code === 403) return 'Der Schlüssel wurde nicht angenommen. Bitte in den Einstellungen prüfen.' + (msg ? ` (${msg})` : '');
  if (code === 429) return 'Zu viele Anfragen oder das Guthaben/Kontingent ist aufgebraucht. Später nochmal versuchen.' + (msg ? ` (${msg})` : '');
  if (code === 404) return 'Dieses Modell gibt es beim Anbieter nicht (mehr). Bitte in den Einstellungen ein anderes wählen.' + (msg ? ` (${msg})` : '');
  return `Fehler ${code}${msg ? ': ' + msg : ''}`;
}
async function askClaude(sys, msgs) {
  const url = 'https://api.anthropic.com/v1/messages';
  const body = JSON.stringify({ model: model(), max_tokens: 1024, system: sys, messages: msgs.map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })) });
  const hdr = (ver, bearer) => Object.assign({ 'anthropic-version': ver }, bearer ? { authorization: 'Bearer ' + key() } : { 'x-api-key': key() },
    window.CamperBridge ? {} : { 'anthropic-dangerous-direct-browser-access': 'true' });
  let r = await A.aiPost(url, hdr('2026-10-21'), body);
  if (r.code === 400 && /version/i.test(r.text)) r = await A.aiPost(url, hdr('2023-06-01'), body);
  if (r.code === 401) { const r2 = await A.aiPost(url, hdr('2026-10-21', true), body); if (r2.code !== 401) r = r2; }
  if (r.code < 200 || r.code > 299) throw new Error(errText(r.code, r.text));
  const j = JSON.parse(r.text);
  return (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
}
async function askGemini(sys, msgs) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:generateContent`;
  const body = JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: msgs.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })), generationConfig: { maxOutputTokens: 1024 } });
  const r = await A.aiPost(url, { 'x-goog-api-key': key() }, body);
  if (r.code < 200 || r.code > 299) throw new Error(errText(r.code, r.text));
  const j = JSON.parse(r.text), c = j.candidates && j.candidates[0];
  const t = c && c.content && (c.content.parts || []).map(p => p.text || '').join('').trim();
  if (!t) throw new Error(c && c.finishReason === 'SAFETY' ? 'Der Anbieter hat die Antwort blockiert. Bitte anders fragen.' : 'Keine Antwort erhalten.');
  return t;
}
async function send(q) {
  q = (q || '').trim(); if (!q || busy) return;
  if (!key()) { settings(); toast('Bitte zuerst einen Schlüssel eintragen'); return; }
  busy = true; chat.push({ role: 'user', text: q, t: Date.now() }); saveChat(); render(true);
  try {
    const sys = SYSTEM + '\n\n' + await context();
    const msgs = chat.filter(m => m.role !== 'err').slice(-12);
    const a = S.prov === 'gemini' ? await askGemini(sys, msgs) : await askClaude(sys, msgs);
    const near = lastNear.filter(o => o.name.length > 3 && a.includes(o.name)).slice(0, 6).map(o => ({ name: o.name, kind: o.kind, lat: o.lat, lon: o.lon }));
    chat.push({ role: 'assistant', text: a, t: Date.now(), near });
  } catch (e) {
    chat.push({ role: 'err', text: e.name === 'AbortError' ? 'Die Antwort hat zu lange gedauert. Bitte nochmal versuchen.' : (e.message || 'Unbekannter Fehler'), t: Date.now() });
  }
  busy = false; saveChat(); render(true);
}

// ---------- Darstellung ----------
function md(t) {
  const out = []; let list = null;
  esc(t).split('\n').forEach(line => {
    const l = line.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/, '<b>$1</b>');
    const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (m) { if (!list) { list = []; } list.push(`<li>${m[1]}</li>`); return; }
    if (list) { out.push(`<ul style="margin:4px 0;padding-left:20px">${list.join('')}</ul>`); list = null; }
    out.push(l.trim() ? `<p style="margin:4px 0">${l}</p>` : '');
  });
  if (list) out.push(`<ul style="margin:4px 0;padding-left:20px">${list.join('')}</ul>`);
  return out.join('');
}
document.head.insertAdjacentHTML('beforeend', `<style>
.aiw{display:flex;flex-direction:column;gap:10px;padding-bottom:6px}
.aib{max-width:88%;padding:10px 13px;border-radius:18px;line-height:1.45;font-size:15px;box-shadow:0 3px 10px rgba(21,93,166,.12)}
.aib.u{align-self:flex-end;background:linear-gradient(180deg,#4DB0FA,#2490EC);color:#fff;border-bottom-right-radius:6px}
.aib.a{align-self:flex-start;background:rgba(255,255,255,.9);border:1px solid #fff;border-bottom-left-radius:6px}
.aib.e{align-self:flex-start;background:#fde3e1;color:#b3261e}
.aib .tools{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.aib .tools button{border:1.5px solid #b4d3f1;background:#fff;border-radius:14px;padding:5px 10px;font-weight:700;color:var(--deep);font-size:13px;display:inline-flex;align-items:center;gap:4px;cursor:pointer}
.aib .tools .ms{font-size:17px}
#aiIn{display:flex;gap:8px;align-items:flex-end;position:sticky;bottom:0;padding:8px 0 4px;background:linear-gradient(180deg,rgba(232,243,253,0),rgba(232,243,253,.96) 30%)}
#aiIn textarea{flex:1;font:inherit;font-size:16px;padding:11px 12px;border-radius:16px;border:1.5px solid #b4d3f1;background:#fff;min-height:48px;max-height:140px;resize:none}
#aiIn .b3{width:48px;height:48px;display:grid;place-items:center;color:var(--acc);border-radius:15px;flex:none}
#aiIn .b3.on{color:#fff}
.dots::after{content:'…';animation:aiDots 1.2s infinite steps(4)}@keyframes aiDots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
</style>`);
function bubbles() {
  if (!chat.length) return `<div class="box"><h3>Frag einfach</h3><p style="margin:2px 0 8px">Zum Beispiel:</p><div class="chipsel">${QUICK.map(q => `<button data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`;
  return chat.map((m, i) => m.role === 'user' ? `<div class="aib u">${esc(m.text)}</div>`
    : m.role === 'err' ? `<div class="aib e">${esc(m.text)}</div>`
    : `<div class="aib a">${md(m.text)}<div class="tools"><button data-say="${i}"><span class="ms">volume_up</span>Vorlesen</button><button data-copy="${i}"><span class="ms">content_copy</span>Kopieren</button>${(m.near || []).map((o, k) => `<button data-near="${i}|${k}"><span class="ms">location_on</span>${esc(o.name)}</button>`).join('')}</div></div>`).join('')
    + (busy ? '<div class="aib a"><span class="dots">Denke nach</span></div>' : '');
}
let body = null;
function render(scroll) {
  if (!body || !A.page.isOpen || !$('#aiList')) return;
  $('#aiList').innerHTML = bubbles();
  const sb = $('#aiSend'); if (sb) sb.disabled = busy;
  if (scroll) body.scrollTop = body.scrollHeight;
}
function open() {
  body = A.page.open('KI-Assistent', `<div class="seg" style="justify-content:space-between;align-items:center"><span class="muted">${esc(PROV[S.prov].name)} · ${esc(model())}</span>
      <span style="display:flex;gap:7px"><button class="b3" id="aiNew" style="padding:8px 12px;font-weight:700;color:var(--deep)"><span class="ms" style="font-size:19px;vertical-align:-4px">add_comment</span> Neu</button><button class="b3" id="aiSet" style="padding:8px 12px;color:var(--acc)" aria-label="Einstellungen"><span class="ms" style="font-size:20px">settings</span></button></span></div>
    ${key() ? '' : `<div class="box"><h3>Einmal einrichten</h3><p style="margin:2px 0">Der Assistent braucht einen eigenen Schlüssel von Anthropic (Claude) oder Google (Gemini). Die Nutzung rechnet der Anbieter über dein Konto ab.</p><div class="btns"><button class="b3 btn on" id="aiSetup"><span class="ms">key</span>Schlüssel eintragen</button></div></div>`}
    <div class="aiw" id="aiList"></div>
    <div id="aiIn"><textarea id="aiQ" rows="1" placeholder="Frage stellen …"></textarea>${window.AndroidBridge && AndroidBridge.listen ? '<button class="b3" id="aiMic" aria-label="Sprechen"><span class="ms">mic</span></button>' : ''}<button class="b3 on" id="aiSend" aria-label="Senden"><span class="ms">send</span></button></div>`);
  render(true);
  const q = $('#aiQ');
  q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(140, q.scrollHeight) + 'px'; };
  q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } };
  const go = () => { const t = q.value; q.value = ''; q.oninput(); send(t); };
  body.onclick = e => {
    const qq = e.target.closest('[data-q]'); if (qq) { send(qq.dataset.q); return; }
    if (e.target.closest('#aiSend')) { go(); return; }
    if (e.target.closest('#aiSet') || e.target.closest('#aiSetup')) { settings(); return; }
    if (e.target.closest('#aiNew')) { chat = []; saveChat(); render(); return; }
    if (e.target.closest('#aiMic')) { listen(); return; }
    const s = e.target.closest('[data-say]'); if (s) { say(chat[+s.dataset.say].text); return; }
    const c = e.target.closest('[data-copy]'); if (c) { copy(chat[+c.dataset.copy].text); return; }
    const n = e.target.closest('[data-near]'); if (n) { const [i, k] = n.dataset.near.split('|'), o = chat[+i].near[+k]; A.page.close(); A.map.flyTo({ center: [o.lon, o.lat], zoom: Math.max(A.map.getZoom(), 13) }); A.showPlace({ name: o.name, sub: o.kind, lat: o.lat, lon: o.lon }); }
  };
}
const plain = t => t.replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/^\s*[-*•]\s+/gm, '');
function say(t) {
  const p = plain(t);
  try { if (window.CamperBridge && CamperBridge.speak) { CamperBridge.speak(p); return; } } catch (e) {}
  try { const u = new SpeechSynthesisUtterance(p); u.lang = 'de-DE'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { toast('Vorlesen ist hier nicht möglich'); }
}
function copy(t) {
  try { if (window.AndroidBridge && AndroidBridge.copyText) { AndroidBridge.copyText(plain(t)); toast('Kopiert'); return; } } catch (e) {}
  (navigator.clipboard ? navigator.clipboard.writeText(plain(t)) : Promise.reject()).then(() => toast('Kopiert'), () => toast('Kopieren nicht möglich'));
}
function listen() {
  const mic = $('#aiMic'); if (!mic) return;
  window.naviVoiceState = st => { const m = $('#aiMic'); if (m) m.classList.toggle('on', st === 'listen'); };
  window.naviVoice = (text, err) => { const m = $('#aiMic'); if (m) m.classList.remove('on'); text = (text || '').split('\n')[0].trim(); if (text) { const q = $('#aiQ'); if (q) { q.value = text; q.oninput(); } send(text); if (q) q.value = ''; } else if (err) toast(err); };
  mic.classList.add('on');
  try { AndroidBridge.listen(); } catch (e) { mic.classList.remove('on'); toast('Spracheingabe nicht verfügbar'); }
}

// ---------- Einstellungen ----------
function settings() {
  const b = A.page.open('KI-Assistent einrichten', '', () => setTimeout(open, 0));
  const render = () => {
    const P = PROV[S.prov];
    b.innerHTML = `<div class="box"><h3>Anbieter</h3><div class="seg">${Object.entries(PROV).map(([k, p]) => `<button class="b3${S.prov === k ? ' on' : ''}" data-p="${k}">${esc(p.name)}</button>`).join('')}</div>
      <div class="fld"><label for="aiModel">Modell</label><select id="aiModel">${P.models.map(([id, l]) => `<option value="${id}"${model() === id ? ' selected' : ''}>${esc(l)}</option>`).join('')}${S.model && !P.models.some(m => m[0] === S.model) ? `<option value="${esc(S.model)}" selected>${esc(S.model)}</option>` : ''}</select></div>
      <div class="fld"><label for="aiOwn">Anderes Modell (optional, Modell-ID)</label><input id="aiOwn" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.model && !P.models.some(m => m[0] === S.model) ? S.model : '')}"></div>
      <div class="fld"><label for="aiKey">Schlüssel (${esc(P.keyHint)})</label><div style="display:flex;gap:8px"><input id="aiKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.keys[S.prov] || '')}" style="flex:1"><button class="b3" id="aiEye" style="width:46px;height:46px;display:grid;place-items:center;color:var(--acc);border-radius:14px;flex:none" aria-label="Schlüssel zeigen"><span class="ms">visibility</span></button></div></div>
      <a class="osm" href="${P.keyUrl}" target="_blank" rel="noopener">Schlüssel bekommst du hier: ${esc(P.keyUrl.replace('https://', ''))}</a>
      <div class="btns"><button class="b3 btn on" id="aiSave"><span class="ms">check</span>Speichern</button>${S.keys[S.prov] ? '<button class="b3 btn" id="aiDelKey"><span class="ms">delete</span>Schlüssel löschen</button>' : ''}</div></div>
      <div class="box"><h3>Was mitgeschickt wird</h3>
        <div class="ckrow"><button class="ck${S.ctx ? ' on' : ''}" id="aiCtx" aria-label="Standort und Karte mitsenden"><span class="ms">check</span></button><span class="tx">Ungefährer Standort (auf etwa 1 km gerundet), Ortsname und die Orte aus der Karte</span></div>
        <p class="muted">Immer dabei: Datum und die Maße deines aktiven Fahrzeugs. Deine Fragen gehen an den gewählten Anbieter. Der Schlüssel und der Verlauf bleiben nur auf diesem Handy.</p></div>
      <p class="muted">Die Nutzung wird vom Anbieter über dein Konto abgerechnet – Preise und eventuelle Gratis-Kontingente stehen beim Anbieter. KI-Antworten können falsch sein: Regeln, Preise und Öffnungszeiten vor Ort prüfen.</p>`;
  };
  const grab = () => { S.keys[S.prov] = $('#aiKey').value.trim(); const own = $('#aiOwn').value.trim(); S.model = own || $('#aiModel').value; if (S.model === PROV[S.prov].models[0][0]) S.model = ''; };
  render();
  b.onclick = e => {
    const p = e.target.closest('[data-p]'); if (p) { grab(); S.prov = p.dataset.p; S.model = ''; save(); render(); return; }
    if (e.target.closest('#aiEye')) { const k = $('#aiKey'); k.type = k.type === 'password' ? 'text' : 'password'; return; }
    if (e.target.closest('#aiCtx')) { S.ctx = !S.ctx; save(); e.target.closest('#aiCtx').classList.toggle('on', S.ctx); return; }
    if (e.target.closest('#aiDelKey')) { delete S.keys[S.prov]; save(); render(); toast('Schlüssel gelöscht'); return; }
    if (e.target.closest('#aiSave')) { grab(); save(); toast(key() ? 'Gespeichert' : 'Gespeichert – ohne Schlüssel geht es noch nicht'); A.page.close(); }
  };
}
A.tools.ai = open;
}
