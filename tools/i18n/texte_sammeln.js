// Sammelt deutsche Oberflächentexte aus HTML- und JS-Dateien.
// Feste Texte und Muster mit Platzhaltern {0}, {1} … (aus `${…}` und 'a'+x+'b').
// Aufruf: node extract.js out.json datei1 datei2 …
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), walk = require('acorn-walk');
const { Parser } = require('htmlparser2');

const MARK = i => `\u0001${i}\u0001`;
const found = new Map();   // text → {files:Set, n}
function add(s, file) {
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return;
  // Platzhalter neu durchnummerieren
  let k = 0; const map = {};
  s = s.replace(/\u0001(\d+)\u0001/g, (_, d) => { if (!(d in map)) map[d] = k++; return '{' + map[d] + '}'; });
  // reine Platzhalter am Rand abschneiden ist falsch (Reihenfolge), daher so lassen
  if (!isUI(s)) return;
  const e = found.get(s) || { files: new Set(), n: 0 }; e.files.add(path.basename(file)); e.n++; found.set(s, e);
}
function isUI(s) {
  const bare = s.replace(/\{\d+\}/g, ' ').replace(/\s+/g, ' ').trim();
  const letters = bare.match(/[A-Za-zÄÖÜäöüßÀ-ÿ]/g); if (!letters || letters.length < 2) return false;
  if (/^https?:|^www\.|^mailto:|^tel:|^data:|\.(js|html|css|json|png|svg|jpg|jpeg|webp|gpx|kml|csv|ov2|zip)\b/i.test(bare) && !/\s\S+\s/.test(bare)) return false;
  if (/[{}\\]|=>|\$\(|&&|\|\||==|;\S|;$/.test(bare)) return false;
  if (/(^|[^ ])\|([^ ]|$)/.test(bare)) return false;
  if (/=/.test(bare) && !/\s=\s/.test(bare)) return false;
  if (/^[a-z0-9_\-.:\/#@%+*?^$()\[\]]+$/.test(bare)) return false;          // Schlüssel, Klassen, Tags
  if (/^[a-z]+([A-Z][a-z0-9]*)+$/.test(bare)) return false;                // camelCase
  if (/^[#.\[]?[a-z][\w-]*([ >+~][#.\[]?[a-z][\w\-=\]"']*)+$/.test(bare) && /[#.>\[]/.test(bare)) return false; // CSS-Selektor
  if (/^(Noto Sans|Overpass|Material Symbols|Roboto|ui-monospace|sans-serif|monospace)/.test(bare) || /sans-serif|system-ui|monospace|\bpx\b.*,/.test(bare)) return false;
  if (/^(rgba?\(|hsla?\(|linear-gradient|radial-gradient|calc\(|translate|rotate|cubic-bezier|inset |0 \d)/.test(bare)) return false;
  if (/^#[0-9a-f]{3,8}$/i.test(bare)) return false;
  if (/^\d[\d\s.,:\-–]*[a-z%]*$/i.test(bare) && !/[A-Za-zÄÖÜäöü]{3,}/.test(bare)) return false; // reine Zahlen/Einheiten
  if (/^(application|text|image)\/[\w.+-]+$/.test(bare)) return false;
  if (/^[A-Z]{2,5}$/.test(bare)) return false;                              // Ländercodes, Abkürzungen
  if (/^(GET|POST|PUT|DELETE|json|utf-8|UTF-8)$/.test(bare)) return false;
  return /[ÄÖÜäöüß]/.test(bare) || /\s/.test(bare) || /^[A-ZÄÖÜ][a-zäöüß]{2,}/.test(bare) || /^[A-ZÄÖÜ][a-zäöüß]+[-–][A-ZÄÖÜ]/.test(bare);
}
// HTML-Bruchstück: Texte und sichtbare Attribute; Text in Symbol-Spans (.ms) überspringen
const ATTR = new Set(['placeholder', 'title', 'aria-label', 'alt', 'label', 'data-tip']);
function html(src, file) {
  const stack = []; let buf = '';
  const flush = () => { if (buf.trim()) { add(buf, file); if (/\u0001\d+\u0001/.test(buf)) buf.split(/\u0001\d+\u0001/).forEach(x => { if (x.trim()) add(x, file); }); } buf = ''; };
  const p = new Parser({
    onopentag(name, attrs) {
      flush();
      const cls = attrs.class || '';
      stack.push({ name, skip: /(^|\s)(ms|material-symbols\w*|noi18n)(\s|$)/.test(cls) || name === 'script' || name === 'style' || 'data-noi18n' in attrs });
      for (const a in attrs) if (ATTR.has(a)) add(attrs[a], file);
      if (name === 'input' && /^(button|submit)$/i.test(attrs.type || '') && attrs.value) add(attrs.value, file);
    },
    ontext(t) { if (stack.some(x => x.skip)) return; buf += t; },
    onclosetag(name) {
      // Inline-Elemente trennen den Text im DOM in eigene Textknoten, also hier auch trennen
      flush(); stack.pop();
    }
  }, { decodeEntities: true, lowerCaseTags: true, recognizeSelfClosing: true });
  p.write(src); p.end(); flush();
}
const SKIP_CALLS = /^(querySelector|querySelectorAll|closest|matches|getElementById|addEventListener|removeEventListener|createElement|createElementNS|getItem|setItem|removeItem|getAttribute|setAttribute|removeAttribute|hasAttribute|toggleAttribute|add|remove|toggle|contains|getLayer|getSource|addSource|removeLayer|removeSource|setLayoutProperty|setPaintProperty|getLayoutProperty|hasImage|addImage|removeImage|setFilter|on|off|once|fetch|log|warn|error|info|debug|postMessage|getContext|startsWith|endsWith|includes|indexOf|split|replace|replaceAll|test|match|padStart|toLocaleString|toLocaleDateString|toLocaleTimeString|localeCompare|insertAdjacentHTML|get|set|has|delete|setProperty|getPropertyValue|evaluate|execCommand)$/;
function js(src, file) {
  let ast;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowHashBang: true }); }
  catch (e) { try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }); } catch (e2) { console.error('Parse-Fehler', file, e.message); return; } }
  const handled = new WeakSet();
  const strOf = (node, parts) => {   // '+'-Kette flach machen
    if (node.type === 'BinaryExpression' && node.operator === '+') { strOf(node.left, parts); strOf(node.right, parts); return; }
    if (node.type === 'Literal' && typeof node.value === 'string') { parts.push({ t: node.value }); handled.add(node); return; }
    if (node.type === 'TemplateLiteral' && node.expressions.length === 0) { parts.push({ t: node.quasis[0].value.cooked || '' }); handled.add(node); return; }
    parts.push({ e: true });
  };
  const emit = (text, hasHtml) => { if (hasHtml) html(text, file); else add(text, file); };
  walk.fullAncestor(ast, (node, st, anc) => {
    const parent = anc[anc.length - 2];
    const skipCtx = () => {
      if (!parent) return false;
      if (parent.type === 'Property' && parent.key === node) return true;
      if (parent.type === 'MemberExpression' && parent.property === node) return true;
      if (parent.type === 'BinaryExpression' && /^(===|!==|==|!=|in|instanceof)$/.test(parent.operator)) return true;
      if (parent.type === 'SwitchCase' && parent.test === node) return true;
      if (parent.type === 'ImportDeclaration' || parent.type === 'ExportNamedDeclaration') return true;
      if (parent.type === 'CallExpression' && parent.arguments[0] === node) {
        const c = parent.callee, n = c.type === 'MemberExpression' ? (c.property.name || c.property.value) : c.name;
        if (n && SKIP_CALLS.test(n)) return true;
        if (n === 'RegExp') return true;
      }
      if (parent.type === 'NewExpression' && parent.callee.name === 'RegExp') return true;
      return false;
    };
    if (node.type === 'BinaryExpression' && node.operator === '+' && !(parent && parent.type === 'BinaryExpression' && parent.operator === '+')) {
      const parts = []; strOf(node, parts);
      if (!parts.some(p => p.t != null && /[A-Za-zÄÖÜäöü]{2}/.test(p.t))) return;
      if (parts.every(p => p.t != null)) { emit(parts.map(p => p.t).join(''), parts.some(p => /</.test(p.t))); return; }
      let i = 0; const text = parts.map(p => p.t != null ? p.t : MARK(i++)).join('');
      emit(text, /</.test(text));
      return;
    }
    if (handled.has(node)) return;
    if (node.type === 'Literal' && typeof node.value === 'string') { if (skipCtx()) return;
      // Sprachhilfe: Sätze in fremden Sprachen (Zeilen mit vielen Texten) nur in der ersten Spalte
      if (parent && parent.type === 'ArrayExpression' && parent.elements.filter(e => e && e.type === 'Literal' && typeof e.value === 'string').length >= 5 && parent.elements.indexOf(node) > 0 && /sprache\.js$/.test(file)) return;
      emit(node.value, /</.test(node.value)); return; }
    if (node.type === 'TemplateLiteral') {
      if (handled.has(node) || (parent && parent.type === 'TaggedTemplateExpression')) return;
      let text = ''; node.quasis.forEach((q, i) => { text += q.value.cooked != null ? q.value.cooked : q.value.raw; if (i < node.expressions.length) text += MARK(i); });
      if (skipCtx() && !/</.test(text)) return;
      emit(text, /</.test(text));
    }
  });
}
const out = process.argv[2], files = process.argv.slice(3);
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  if (/\.html?$/.test(f)) {
    // Skripte getrennt parsen, Rest als HTML
    const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi; let m, rest = '', last = 0;
    while ((m = re.exec(src))) { rest += src.slice(last, m.index); last = re.lastIndex; if (!/\ssrc=/.test(m[1] || '')) js(m[2], f); }
    rest += src.slice(last);
    html(rest.replace(/<style[\s\S]*?<\/style>/gi, ''), f);
  } else js(src, f);
}
const arr = [...found.entries()].map(([s, e]) => ({ s, files: [...e.files], n: e.n, p: /\{\d+\}/.test(s) }));
fs.writeFileSync(out, JSON.stringify(arr, null, 1));
console.log('Texte:', arr.length, '| davon Muster:', arr.filter(x => x.p).length, '| Zeichen:', arr.reduce((t, x) => t + x.s.length, 0));
