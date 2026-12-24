// Erzeugt Lerneinheiten: wählt Wörter nach Wiederholungsplan und passt die Aufgabenart an das Niveau an.
import { VERBS, PERSONS } from './data.js';
import { TOPICS } from './content.js';
import { PROMPTS } from './prompts.js';
import { state, allUnits, themes, wordId, norm, stripAcc } from './store.js';

export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = a => a[Math.floor(Math.random() * a.length)];

const ARTICLE = /^(il|lo|la|i|gli|le|un|uno|una)\s+|^(l'|un')\s*/i;
export const bare = it => it.replace(ARTICLE, '').trim();

export function collectWords(unitIds) {
  const seen = new Set(), out = [];
  for (const u of allUnits()) {
    if (unitIds && !unitIds.includes(u.id)) continue;
    for (const v of u.vocab) {
      const id = wordId(v.it);
      if (seen.has(id)) continue;
      seen.add(id); out.push({ ...v, id, unit: u.id });
    }
  }
  return out;
}

function distract(word, all, field, n) {
  const out = [], used = new Set([norm(word[field])]);
  const same = shuffle(all.filter(w => w.unit === word.unit)), other = shuffle(all.filter(w => w.unit !== word.unit));
  for (const w of [...same, ...other]) {
    const k = norm(w[field]);
    if (used.has(k) || w.id === word.id) continue;
    used.add(k); out.push(w[field]);
    if (out.length === n) break;
  }
  return out;
}

function mcFrom(q, correct, wrong, extra = {}) {
  const opts = shuffle([correct, ...wrong]);
  return { k: 'mc', q, opts, ans: opts.indexOf(correct), ...extra };
}

const tokens = s => s.trim().split(/\s+/);
const orderable = s => { const n = tokens(s || '').length; return n >= 3 && n <= 9; };

function clozeFrom(w, all, typed) {
  const b = bare(w.it);
  if (!w.ex_it || b.length < 2) return null;
  // Nur ganze Wörter ersetzen, damit zum Beispiel „tre“ nicht in „treno“ gefunden wird.
  const m = new RegExp('(^|[\\s\'’«„(])' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[\\s.,!?;:»“)])', 'i').exec(w.ex_it);
  if (!m) return null;
  const idx = m.index + m[1].length;
  const found = w.ex_it.slice(idx, idx + b.length);
  const sent = w.ex_it.slice(0, idx) + '___' + w.ex_it.slice(idx + b.length);
  const cap = found[0] !== found[0].toLowerCase();
  const fix = s => { s = bare(s); return cap ? s[0].toUpperCase() + s.slice(1) : s; };
  const wrong = distract(w, all, 'it', 2).map(fix).filter(x => norm(x) !== norm(found));
  if (!typed && wrong.length < 2) return null;
  return { k: 'cloze', sent, de: w.ex_de, opts: typed ? null : shuffle([found, ...wrong]), ans: found, items: [w.id], say: w.ex_it };
}

function orderFrom(sent, de, items, level, all) {
  const t = tokens(sent);
  let extra = [];
  if (level >= 3.2 && all) {
    const have = new Set(t.map(norm));
    extra = shuffle(all.map(w => bare(w.it)).filter(x => !x.includes(' ') && !have.has(norm(x)))).slice(0, level >= 4.2 ? 2 : 1);
  }
  return { k: 'order', de, tokens: t, bank: shuffle([...t, ...extra]), items, say: sent };
}

function wordExercise(w, eff, all, prefs, forced) {
  const n = eff < 2 ? 2 : 3;
  const itde = () => mcFrom(w.it, w.de, distract(w, all, 'de', n), { items: [w.id], say: w.it, sub: 'Was bedeutet das?', big: true, emoji: '' });
  const deit = () => mcFrom(w.de, w.it, distract(w, all, 'it', n), { items: [w.id], sub: 'Wie heißt das auf Italienisch?', big: true, emoji: w.emoji, sayAfter: w.it });
  const listen = () => { const o = mcFrom('', w.de, distract(w, all, 'de', n), { items: [w.id] }); return { ...o, k: 'listen', audio: w.it, reveal: w.it }; };
  const type = () => ({ k: 'type', de: w.de, ans: w.it, emoji: w.emoji, items: [w.id], hint: eff < 4.2 ? bare(w.it)[0] : '' });
  const speak = () => (eff >= 3.8 && w.ex_it
    ? { k: 'speak', it: w.ex_it, de: w.ex_de, items: [w.id] } : { k: 'speak', it: w.it, de: w.de, items: [w.id] });
  const order = () => (orderable(w.ex_it) ? orderFrom(w.ex_it, w.ex_de, [w.id], eff, all) : null);

  let kinds;
  if (forced) kinds = [].concat(forced);
  else if (eff < 2) kinds = ['itde', 'listen', 'itde'];
  else if (eff < 3) kinds = ['deit', 'listen', 'cloze', 'itde', 'letters'];
  else if (eff < 4) kinds = ['cloze', 'order', 'type', 'deit', 'listen', 'letters'];
  else kinds = ['type', 'order', 'clozeT', 'type', prefs.speakEx ? 'speak' : 'order'];
  const letters = () => lettersFrom(w);
  const make = { letters, itde, deit, listen, type, speak, order, cloze: () => clozeFrom(w, all, false), clozeT: () => clozeFrom(w, all, true) };
  for (const k of shuffle(kinds)) { const e = make[k](); if (e) return e; }
  return eff < 2.5 ? itde() : deit();
}

// Buchstabensalat: das Wort aus einzelnen Buchstaben legen.
function lettersFrom(w) {
  const b = bare(w.it);
  if (/[^a-zàèéìòù]/i.test(b) || b.length < 4 || b.length > 9) return null;
  const t = [...b.toLowerCase()];
  let bank = shuffle(t);
  for (let i = 0; i < 5 && bank.join('') === t.join(''); i++) bank = shuffle(t);
  return { k: 'order', join: '', de: w.de, emoji: w.emoji, tokens: t, bank, items: [w.id], say: w.it, tip: `Das Wort beginnt mit „${b.slice(0, 2).toLowerCase()}“.` };
}

function verbPool(units, level) {
  const own = units.flatMap(u => u.verbs || []);
  const base = VERBS.slice(0, Math.min(VERBS.length, 2 + Math.round(level * 2.5)));
  const seen = new Set();
  return [...own, ...base].filter(v => !seen.has(v.inf) && seen.add(v.inf));
}

function verbExercise(v, level, i = Math.floor(Math.random() * 6)) {
  const form = v.forms[i];
  const typed = level >= 3.6;
  const wrong = shuffle([...new Set(v.forms)].filter(f => f !== form)).slice(0, level < 2 ? 2 : 3);
  return {
    k: 'cloze', sent: `${PERSONS[i]} ___`, de: `${v.inf} = ${v.de}`, title: 'Welche Verbform passt?',
    opts: typed ? null : shuffle([form, ...wrong]), ans: form, items: [`v:${v.inf}:${i}`],
    say: `${PERSONS[i].split(' / ')[0]} ${form}`, explain: `${v.inf}: ${v.forms.join(', ')}`,
  };
}

function fromPool(x, level) {
  if (x.type === 'mc') {
    const correct = x.opts[x.ans], opts = shuffle(x.opts);
    return { k: 'mc', q: x.q, opts, ans: opts.indexOf(correct), explain: x.explain, xid: x.id, items: [] };
  }
  if (x.type === 'cloze') return { k: 'cloze', sent: x.sent, de: x.de, opts: level >= 4.4 ? null : shuffle(x.opts), ans: x.answer, explain: x.explain, xid: x.id, items: [], say: x.sent.replace('___', x.answer) };
  if (x.type === 'order') return { ...orderFrom(x.sent, x.de, [], level, null), xid: x.id };
  return { k: 'type', de: x.de, ans: x.it, items: [], xid: x.id, hint: '' };
}

export function storyExercises(story) {
  return [
    { k: 'read', title: story.title, it: story.it, de: story.de },
    ...story.questions.map(q => { const c = q.opts[q.ans], opts = shuffle(q.opts); return { k: 'mc', q: q.q, opts, ans: opts.indexOf(c), items: [], sub: 'Frage zum Text' }; }),
  ];
}

// mode: mix | review | listen | order | speak | verbs
export function buildSession(p, { unitIds = null, mode = 'mix', len } = {}) {
  len = len || lenFor(p, p.prefs.min);
  const L = p.level, now = Date.now();
  const units = allUnits().filter(u => !unitIds || unitIds.includes(u.id));
  const words = collectWords(unitIds), all = collectWords(null);
  const st = w => p.items[w.id];

  if (mode === 'verbs') {
    const pool = verbPool(units, L);
    return Array.from({ length: len }, () => verbExercise(pick(pool), L));
  }

  const due = words.filter(w => st(w) && st(w).due <= now).sort((a, b) => st(a).box - st(b).box || st(a).due - st(b).due);
  const fresh = words.filter(w => !st(w));
  const later = words.filter(w => st(w) && st(w).due > now).sort((a, b) => st(a).due - st(b).due);

  const forced = { listen: 'listen', speak: 'speak', order: 'order' }[mode];
  let chosen;
  if (mode === 'review') chosen = [...due, ...later].slice(0, len);
  else if (forced) {
    const ok = w => mode !== 'order' || orderable(w.ex_it);
    chosen = [...due, ...shuffle(later), ...fresh].filter(ok).slice(0, len);
  } else {
    const target = Math.ceil(len * 0.7);
    let nNew = L < 2 ? 2 : L < 3.5 ? 3 : 4;
    if (due.length < target - nNew) nNew = Math.min(5, target - due.length);
    const f = fresh.slice(0, nNew);
    chosen = [...due.slice(0, target - f.length), ...f];
    if (chosen.length < target) chosen.push(...later.slice(0, target - chosen.length));
  }

  const cards = [], body = [];
  for (const w of chosen) {
    const s = st(w), box = s ? s.box : 0;
    const eff = L + (box - 1.5) * 0.35 + (Math.random() - 0.5) * 0.6;
    if (!s && !forced) { cards.push({ k: 'card', w }); body.push(wordExercise(w, 1, all, p.prefs, 'itde')); }
    else body.push(wordExercise(w, eff, all, p.prefs, forced));
  }

  if (mode === 'mix') {
    // Aufgaben aus dem Unterricht (von der KI erzeugt), passend zum Niveau und möglichst noch nicht gelöst.
    const pool = units.flatMap(u => u.pool || []).filter(x => Math.abs(x.level - L) <= 1.4)
      .map(x => ({ x, r: (p.done[x.id] || 0) * 10 + Math.abs(x.level - L) + Math.random() }))
      .sort((a, b) => a.r - b.r).slice(0, Math.max(2, Math.floor(len * (unitIds ? 0.5 : 0.35)))).map(o => fromPool(o.x, L));
    body.push(...pool);
    if (L >= 1.8 && !unitIds || units.some(u => (u.verbs || []).length)) {
      const vp = verbPool(units, L);
      body.push(verbExercise(pick(vp), L));
    }
    const m = chosen.filter(w => w.de.length < 26 && w.it.length < 26);
    if (m.length >= 4) {
      const pairs = shuffle(m).slice(0, L < 3 ? 4 : 5);
      body.push({ k: 'match', pairs: pairs.map(w => [w.it, w.de]), items: pairs.map(w => w.id) });
    }
  }
  const rest = shuffle(body).slice(0, len);
  return [...cards.filter(c => rest.some(e => e.items && e.items.includes(c.w.id))), ...rest];
}

export function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Nachsichtige Prüfung getippter Antworten: Akzente, Artikel und kleine Tippfehler führen nicht zum Fehler.
export function checkTyped(given, answer) {
  const g = norm(given);
  if (!g) return { ok: false };
  let best = { ok: false };
  for (const alt of answer.split(/\s+\/\s+/)) {
    const a = norm(alt);
    if (g === a) return { ok: true };
    const g2 = stripAcc(g), a2 = stripAcc(a);
    if (g2 === a2) best = { ok: true, note: 'Richtig! Achte noch auf den Akzent.' };
    else if (!best.ok && norm(bare(g)) === norm(bare(a))) best = { ok: true, note: 'Richtig! Denke noch an den Artikel.' };
    else if (!best.ok && a2.length >= 5 && lev(g2, a2) <= (a2.length >= 12 ? 2 : 1)) best = { ok: true, note: 'Fast perfekt, nur ein kleiner Tippfehler.' };
  }
  return best;
}

export function similar(heard, target) {
  const a = stripAcc(norm(heard)), b = stripAcc(norm(target));
  if (!a || !b) return 0;
  return 1 - lev(a, b) / Math.max(a.length, b.length);
}

// ---------- Persönliches Training ----------
export const lenFor = (p, min) => Math.max(5, Math.min(36, Math.round(min * 60 / Math.max(15, Math.min(60, p.pace || 28)))));

export const topicById = id => TOPICS.find(t => t.id === id);
const gid = (t, i) => `g:${t.id}:${i}`;
// „l'“ und „un'“ stehen ohne Leerzeichen vor dem nächsten Wort.
const fill = (sent, a) => sent.replace(/___( ?)/, (m, sp) => (a.endsWith("'") ? a : a + sp));

export function topicStat(p, t) {
  let seen = 0, strong = 0, ko = 0;
  t.items.forEach((_, i) => { const s = p.items[gid(t, i)]; if (s) { seen++; if (s.box >= 2) strong++; ko += s.ko; } });
  return { seen, strong, ko, pct: Math.round(100 * strong / t.items.length) };
}
export const unitPct = (p, u) => (u.vocab.length ? Math.round(100 * u.vocab.filter(v => (p.items[wordId(v.it)]?.box || 0) >= 3).length / u.vocab.length) : 0);
const unitSeen = (p, u) => u.vocab.some(v => p.items[wordId(v.it)]);

// Was ist als Nächstes dran? Begonnenes vor Neuem, Neues passend zum Niveau.
export function nextTopic(p) {
  const fit = TOPICS.filter(t => t.level <= p.level + 0.6), st = t => topicStat(p, t);
  const open = fit.filter(t => st(t).seen && st(t).pct < 70).sort((a, b) => st(b).ko - st(a).ko || st(a).pct - st(b).pct);
  return open[0] || fit.filter(t => !st(t).seen).sort((a, b) => Math.abs(a.level - p.level) - Math.abs(b.level - p.level))[0] || [...(fit.length ? fit : TOPICS)].sort((a, b) => st(a).pct - st(b).pct)[0];
}
export function nextUnit(p) {
  // Begrüßungen und Zahlen stehen nur am Anfang vorn, später sind andere Themen ergiebiger.
  const easy = u => p.level >= 1.9 && ['b-saluti', 'b-numeri'].includes(u.id);
  const own = state.units.filter(u => u.vocab.length >= 4), all = [...own, ...[...themes()].sort((a, b) => easy(a) - easy(b))];
  return own.find(u => unitPct(p, u) < 70) || all.find(u => unitSeen(p, u) && unitPct(p, u) < 70) || all.find(u => !unitSeen(p, u)) || all.sort((a, b) => unitPct(p, a) - unitPct(p, b))[0];
}

function hardWords(p) {
  return collectWords(null).filter(w => p.items[w.id] && p.items[w.id].box < 3).sort((a, b) => (p.items[b.id].ko - p.items[b.id].ok) - (p.items[a.id].ko - p.items[a.id].ok));
}
function hardItems(p) {
  return TOPICS.flatMap(t => t.items.map((x, i) => ({ t, i, s: p.items[gid(t, i)] }))).filter(o => o.s && o.s.ko && o.s.box < 3).sort((a, b) => a.s.box - b.s.box || b.s.ko - a.s.ko);
}
export const hardCount = p => hardWords(p).filter(w => p.items[w.id].ko).length + hardItems(p).length;

// Tagesempfehlung mit Begründung.
export function recommend(p) {
  const now = Date.now(), due = collectWords(null).filter(w => p.items[w.id]?.due <= now).length;
  const t = nextTopic(p), u = nextUnit(p), min = p.prefs.min;
  if (due >= 12) return { cfg: { min, focus: 'hard', topics: [], units: [], play: 'mix', diff: 0 }, title: 'Auffrischen', why: `${due} Wörter sind heute zur Wiederholung dran.` };
  const own = !u.builtin;
  return { cfg: { min, focus: 'both', topics: [t.id], units: [u.id], play: 'mix', diff: 0 }, title: `„${u.title}“ und „${t.title}“`,
    why: own ? 'Aus Ihrem Unterricht, verbunden mit passender Grammatik.' : topicStat(p, t).seen || unitSeen(p, u) ? 'Hier haben Sie zuletzt angefangen. Heute geht es weiter.' : 'Ein neues Thema, passend zu Ihrem Niveau.' };
}

// Einen ganzen Satz selbst sagen oder schreiben. Der Tipp zeigt die benötigten Wörter durcheinander.
function produceFrom(it, de, items, part, explain = '') {
  return { k: 'produce', de, ans: it, items, part, say: it, explain, tip: `Diese Wörter brauchen Sie: ${shuffle(tokens(it.replace(/[.,!?;:]/g, ''))).join(' · ')}` };
}
// Freie Sätze: passende Aufforderungen, zuletzt gestellte Fragen kommen später wieder.
export function freeTasks(p, L, n) {
  const seen = q => p.sentences.reduce((a, s) => a + (s.q === q), 0);
  return shuffle(PROMPTS).filter(x => x[0] <= L + 1).sort((a, b) => seen(a[2]) - seen(b[2]) || Math.abs(a[0] - L) - Math.abs(b[0] - L)).slice(0, n)
    .map(([, emoji, q, de, start]) => ({ k: 'free', part: 's', emoji, q, de, items: [], tip: `Ein möglicher Anfang: ${start}` }));
}
export const anyTask = () => ({ k: 'free', part: 's', any: true, emoji: '✍️', q: '', de: 'Ihr eigener Satz', items: [], tip: 'Fehlt Ihnen ein Wort, dürfen Sie es auf Deutsch einsetzen.' });

function grammarExercise(p, t, i, kind, first) {
  const [level, sent, de, ans, wrong, explain, base] = t.items[i], full = fill(sent, ans);
  const o = { items: [gid(t, i)], say: full, tip: t.rule, explain: explain || '', part: 'g' };
  if (kind === 'tf') {
    const good = Math.random() < 0.5;
    return { ...o, k: 'tf', it: good ? full : fill(sent, pick(wrong)), de, opts: ['Ja, das passt', 'Nein, da ist ein Fehler'], ans: good ? 0 : 1, full };
  }
  if (kind === 'order' && orderable(full)) return { ...o, ...orderFrom(full, de, o.items, 1, null), tip: `Der Satz beginnt mit „${tokens(full)[0]}“.` };
  if (kind === 'listen') {
    const others = shuffle(t.items.map(x => x[2]).filter(x => x !== de)).slice(0, 2);
    return { ...o, ...mcFrom('', de, others), k: 'listen', audio: full, reveal: full, tip: '' };
  }
  if (kind === 'produce') return produceFrom(full, de, o.items, 'g', explain);
  if (kind === 'speak') return { ...o, k: 'speak', it: full, de, tip: '' };
  const typed = kind === 'write';
  return { ...o, k: 'cloze', sent, full, de, ans, opts: typed ? null : shuffle([ans, ...wrong]), base: base || '', first };
}

function grammarPart(p, topics, n, play, L) {
  const now = Date.now();
  const pool = topics.flatMap(t => t.items.map((x, i) => { const s = p.items[gid(t, i)]; return { t, i, lv: x[0], box: s?.box || 0, r: Math.abs(x[0] - L) * 0.9 + (s ? s.box * 0.7 + (s.due > now ? 1.2 : 0) : 0.4) + Math.random() * 0.8 }; })).sort((a, b) => a.r - b.r);
  if (play === 'sentences') for (let i = pool.length - 1; i >= 0; i--) if (!orderable(pool[i].t.items[pool[i].i][1])) pool.splice(i, 1);
  const kindsFor = eff => ({ choose: ['cloze', 'tf'], listen: ['listen'], build: ['order'], write: ['write'], speak: ['speak'], sentences: ['produce'] }[play]
    || (eff < 2 ? ['cloze', 'tf', 'cloze', 'listen'] : eff < 3.2 ? ['cloze', 'order', 'tf', 'cloze', 'listen'] : eff < 4.2 ? ['order', 'write', 'cloze', 'tf'] : ['write', 'order', 'produce', 'tf']));
  const out = [];
  let last = '';
  for (let j = 0; j < n && pool.length; j++) {
    const o = pool[j % pool.length], kinds = kindsFor(L + (o.box - 1) * 0.4 + (j / n - 0.5));
    let kind = pick(kinds);
    if (kind === last && kinds.length > 1) kind = pick(kinds.filter(k => k !== last)) || kind;
    last = kind;
    out.push({ e: grammarExercise(p, o.t, o.i, kind), lv: o.lv + (kind === 'write' || kind === 'produce' ? 1 : kind === 'order' ? 0.6 : 0) });
  }
  return out.sort((a, b) => a.lv - b.lv).map(o => o.e);
}

const tableMatch = t => ({ k: 'match', part: 'g', pairs: shuffle(t.table).slice(0, 5), items: [] });
const usableTable = t => new Set(t.table.map(r => r[1])).size === t.table.length && t.group === 'Verben';

function wordPart(p, words, n, play, L) {
  const now = Date.now(), all = collectWords(null), st = w => p.items[w.id];
  const order = [...words.filter(w => st(w) && st(w).due <= now).sort((a, b) => st(a).box - st(b).box), ...words.filter(w => !st(w)), ...words.filter(w => st(w) && st(w).due > now).sort((a, b) => st(a).due - st(b).due)];
  if (play === 'pairs') {
    const ok = order.filter(w => w.it.length < 26 && w.de.length < 26), out = [];
    for (let i = 0; i < Math.max(2, Math.round(n / 3)); i++) { const g = ok.slice(i * 4, i * 4 + 4); if (g.length === 4) out.push(g); else break; }
    if (!out.length && ok.length >= 3) out.push(ok.slice(0, 4));
    return out.map(g => ({ k: 'match', part: 'w', pairs: g.map(w => [w.it, w.de]), items: g.map(w => w.id) }));
  }
  if (play === 'sentences') {
    const l = order.filter(w => orderable(w.ex_it) && w.ex_de);
    return [...l.filter(st), ...l.filter(w => !st(w))].slice(0, n).flatMap(w => [...(st(w) ? [] : [{ k: 'card', part: 'w', w }]), produceFrom(w.ex_it, w.ex_de, [w.id], 'w')]).slice(0, n + 2);
  }
  const forced = { choose: ['itde', 'deit', 'cloze'], listen: ['listen'], build: ['order', 'letters'], write: ['type'], speak: ['speak'] }[play];
  const out = [], maxNew = L < 2 ? 3 : L < 3.5 ? 5 : 7;
  let fresh = 0;
  const chosen = order.filter(w => st(w) || fresh++ < maxNew).slice(0, Math.max(3, n));
  for (const w of chosen) {
    if (out.length >= n) break;
    if (!st(w)) out.push({ k: 'card', part: 'w', w });
    out.push({ ...wordExercise(w, st(w) ? L + (st(w).box - 1.5) * 0.35 : Math.min(L, 2.4), all, p.prefs, forced || (st(w) ? null : 'itde')), part: 'w' });
  }
  // Sind es wenige Wörter, kommen sie ein zweites Mal in anderer Form.
  for (let j = 0; out.length < n && j < chosen.length; j++) out.push({ ...wordExercise(chosen[j], L + 0.6, all, p.prefs, forced), part: 'w' });
  return out;
}

const withTip = e => (e.tip !== undefined || !e.items?.length || !['type', 'cloze'].includes(e.k) ? e : { ...e, tip: `Das gesuchte Wort beginnt mit „${bare(e.ans).slice(0, 2)}“.` });

export const allStories = () => allUnits().flatMap(u => (u.stories || []).map(s => ({ ...s, unit: u.id })));

// cfg: { min, focus: auto|grammar|words|both|hard, topics, units, play: mix|choose|listen|build|write|speak|pairs|read|sentences, diff: -1|0|1 }
export function buildTraining(p, cfg) {
  if (cfg.focus === 'auto') cfg = { ...recommend(p).cfg, min: cfg.min, play: cfg.play, diff: cfg.diff };
  // Ganze Sätze dauern länger, deshalb sind es weniger Aufgaben.
  const full = lenFor(p, cfg.min), n = cfg.play === 'sentences' ? Math.max(4, Math.round(full * 0.6)) : full, L = Math.max(1, Math.min(5, p.level + cfg.diff * 0.9));
  const topics = (cfg.topics.length ? cfg.topics.map(topicById).filter(Boolean) : [nextTopic(p)]);
  const chosen = cfg.units.filter(id => allUnits().some(u => u.id === id)), units = chosen.length ? chosen : [nextUnit(p).id];
  const out = [];

  if (cfg.play === 'read') {
    const count = Math.max(1, Math.round(n / 7));
    const list = allStories().sort((a, b) => (units.includes(b.unit) - units.includes(a.unit)) || (p.read[a.title] || 0) - (p.read[b.title] || 0)).slice(0, count);
    return list.flatMap(storyExercises);
  }
  if (cfg.focus === 'hard') {
    const g = hardItems(p).slice(0, Math.floor(n / 2)), kind = { listen: 'listen', build: 'order', write: 'write', speak: 'speak', sentences: 'produce' }[cfg.play];
    const due = collectWords(null).filter(w => p.items[w.id]).sort((a, b) => p.items[a.id].due - p.items[b.id].due);
    const hard = hardWords(p).filter(w => p.items[w.id].ko), ids = new Set(hard.map(w => w.id));
    out.push(...wordPart(p, [...hard, ...due.filter(w => !ids.has(w.id))], n - g.length, cfg.play, L));
    if (cfg.play !== 'pairs') out.push(...g.map(o => grammarExercise(p, o.t, o.i, kind || pick(['cloze', 'tf']))));
    if (out.length < 4) out.push(...wordPart(p, collectWords(units), n - out.length, cfg.play, L));
    return shuffle(out.filter(e => e.k !== 'card')).map(withTip);
  }
  const wn = cfg.focus === 'words' ? n : cfg.focus === 'both' ? Math.ceil(n / 2) : 0;
  if (wn) {
    const words = collectWords(units);
    out.push(...wordPart(p, words, wn, cfg.play, L));
    // Von der KI erzeugte Aufgaben eigener Lektionen einmischen.
    if (cfg.play === 'mix' || cfg.play === 'choose') out.push(...allUnits().filter(u => units.includes(u.id)).flatMap(u => u.pool || []).filter(x => Math.abs(x.level - L) <= 1.6 && (cfg.play === 'mix' || x.type === 'mc' || x.type === 'cloze'))
      .sort((a, b) => (p.done[a.id] || 0) - (p.done[b.id] || 0) || Math.random() - 0.5).slice(0, Math.max(2, Math.floor(wn / 3))).map(x => ({ ...fromPool(x, L), part: 'w' })));
  }
  if (n - wn > 0) {
    const pairs = cfg.play === 'pairs' ? topics.filter(usableTable).map(tableMatch) : [];
    out.push(...topics.map(t => ({ k: 'rule', part: 'g', t: { title: t.title, rule: t.rule, table: t.table } })));
    out.push(...pairs, ...grammarPart(p, topics, cfg.play === 'pairs' ? Math.max(3, n - wn - 2 * pairs.length) : n - wn, cfg.play === 'pairs' ? 'choose' : cfg.play, L));
  }
  if (cfg.play === 'mix' && wn) {
    const m = collectWords(units).filter(w => w.it.length < 26 && w.de.length < 26 && out.some(e => e.items?.includes(w.id)));
    if (m.length >= 4) { const g = shuffle(m).slice(0, 4); out.push({ k: 'match', part: 'w', pairs: g.map(w => [w.it, w.de]), items: g.map(w => w.id) }); }
  }
  if (cfg.play === 'sentences') {
    const free = freeTasks(p, L, Math.max(1, Math.floor(n / 4)));
    return [...out.slice(0, Math.max(3, out.length - free.length)), ...free].map(withTip);
  }
  if (cfg.play === 'mix' && L >= 3 && n >= 10) out.push(...freeTasks(p, L, 1));
  return out.map(withTip);
}

// ---------- Den ganzen Inhalt einer Lektion üben ----------
// Jeder Inhalt hat einen Schlüssel. Kurze und lange Runden arbeiten dieselbe Liste ab, so kommt nach und nach alles dran.
const sentKey = x => 's:' + norm(x.it);
export function unitParts(u) {
  const seen = new Set(), one = o => !seen.has(o.key) && seen.add(o.key);
  const words = u.vocab.map(v => ({ key: wordId(v.it), t: 'w', v: { ...v, id: wordId(v.it), unit: u.id } })).filter(one);
  const sents = (u.sentences || []).map(x => ({ key: sentKey(x), t: 's', x })).filter(one);
  const sheet = (u.pool || []).filter(x => x.sheet).map(x => ({ key: x.id, t: 'x', x })), pool = (u.pool || []).filter(x => !x.sheet).map(x => ({ key: x.id, t: 'x', x }));
  const verbs = (u.verbs || []).flatMap(v => v.forms.map((_, i) => ({ key: `v:${v.inf}:${i}`, t: 'v', v, i }))).filter(one);
  const rules = (u.grammar || []).map(g => ({ key: 'r:' + g.title, t: 'g', g })).filter(one);
  const stories = (u.stories || []).map(x => ({ key: 'l:' + x.title, t: 'l', x })).filter(one);
  // Wörter und Regeln zuerst, dazwischen laufend Sätze und Aufgaben, die Geschichten am Schluss.
  const lanes = [words, [...rules, ...verbs], [...sheet, ...pool], sents].filter(l => l.length), out = [];
  const max = Math.max(...lanes.map(l => l.length), 0);
  for (let i = 0; i < max; i++) for (const l of lanes) for (let j = Math.floor(i * l.length / max); j < Math.floor((i + 1) * l.length / max); j++) out.push(l[j]);
  return [...out, ...stories];
}
export function coverStat(p, u) {
  const parts = unitParts(u), done = new Set(p.cover[u.id] || []), open = parts.filter(x => !done.has(x.key));
  const n = { w: 0, s: 0, x: 0, v: 0, g: 0, l: 0 }; parts.forEach(x => n[x.t]++);
  return { all: parts.length, done: parts.length - open.length, open, n, pct: parts.length ? Math.floor(100 * (parts.length - open.length) / parts.length) : 0, min: open.length ? Math.max(1, Math.round(open.length * 1.2 * Math.max(15, Math.min(60, p.pace || 28)) / 60)) : 0 };
}
export function markCover(p, id, key) { const l = p.cover[id] || (p.cover[id] = []); if (!l.includes(key)) l.push(key); }

function sentenceExercise(x, L, others) {
  const o = { items: [sentKey(x)], part: 's' }, wrong = f => shuffle([...new Set(others.map(y => y[f]))].filter(t => t && norm(t) !== norm(x[f]))).slice(0, 2);
  const mean = () => (wrong('de').length === 2 ? { ...o, ...mcFrom(x.it, x.de, wrong('de'), { say: x.it, sub: 'Was bedeutet dieser Satz?' }) } : null);
  const listen = () => (wrong('de').length === 2 ? { ...o, ...mcFrom('', x.de, wrong('de')), k: 'listen', audio: x.it, reveal: x.it } : null);
  const order = () => (orderable(x.it) ? { ...o, ...orderFrom(x.it, x.de, o.items, 1, null), tip: `Der Satz beginnt mit „${tokens(x.it)[0]}“.` } : null);
  const make = { mean, listen, order, produce: () => (tokens(x.it).length <= 12 ? produceFrom(x.it, x.de, o.items, 's') : null) };
  for (const k of shuffle(L < 2 ? ['mean', 'listen'] : L < 3.4 ? ['mean', 'listen', 'order', 'order'] : ['order', 'produce', 'listen'])) { const e = make[k](); if (e) return e; }
  return mean() || order() || produceFrom(x.it, x.de, o.items, 's');
}

// min: Minuten oder 0 für alles, was in dieser Runde noch offen ist.
export function buildCover(p, u, min) {
  const L = p.level, all = collectWords(null), c = coverStat(p, u), n = min ? lenFor(p, min) : Infinity, out = [];
  const others = [...(u.sentences || []), ...allUnits().flatMap(x => x.vocab.slice(0, 6).map(v => ({ it: v.ex_it, de: v.ex_de })))];
  // Bei wenigen eigenen Sätzen helfen Beispielsätze anderer Lektionen als falsche Antworten.
  const wrongs = (u.sentences || []).length >= 3 ? u.sentences : others;
  for (const o of c.open) {
    if (out.length >= n) break;
    const ck = o.key;
    if (o.t === 'w') {
      const st = p.items[o.key];
      if (!st) out.push({ k: 'card', part: 'w', w: o.v });
      out.push({ ...wordExercise(o.v, st ? L + (st.box - 1.5) * 0.35 : Math.min(L, 2.4), all, { ...p.prefs, speakEx: false }, st ? null : 'itde'), part: 'w', ck });
    } else if (o.t === 's') out.push({ ...sentenceExercise(o.x, L, wrongs), ck });
    else if (o.t === 'v') out.push({ ...verbExercise(o.v, L, o.i), part: 'g', ck });
    else if (o.t === 'g') out.push({ k: 'rule', part: 'g', ck, t: { title: o.g.title, rule: o.g.text, table: o.g.examples.map(x => [x.de, x.it]) } });
    else if (o.t === 'l') { if (!min || out.length < n - 2 || !out.length) { const l = storyExercises(o.x); l[0].ck = ck; out.push(...l); } }
    else {
      const easy = o.x.type === 'translate' && L < 3 && orderable(o.x.it);
      out.push({ ...(easy ? { ...orderFrom(o.x.it, o.x.de, [], 1, null), xid: o.x.id } : fromPool(o.x, L)), part: o.x.type === 'translate' || o.x.type === 'order' ? 's' : 'g', ck });
    }
  }
  return out.map(withTip);
}

// ---------- Einstufung ----------
export const PLACE_LEN = 9;
// Fehler wiegen schwerer als Treffer, weil man bei drei Antworten auch richtig raten kann.
export const placeStep = (ok, i) => (ok ? 0.62 : -1.2) * Math.max(0.4, 1 - i * 0.08);
export function placeExercise(level, used) {
  const lv = Math.max(1, Math.min(5, Math.round(level)));
  const all = TOPICS.flatMap(t => t.items.map((x, i) => ({ t, i, lv: x[0], id: gid(t, i) }))).filter(o => !used.includes(o.id));
  const usedT = used.map(u => u.split(':')[1]);
  const o = shuffle(all).sort((a, b) => Math.abs(a.lv - lv) - Math.abs(b.lv - lv) || usedT.filter(x => x === a.t.id).length - usedT.filter(x => x === b.t.id).length)[0];
  return { ...grammarExercise({ items: {} }, o.t, o.i, 'cloze'), tip: '', place: o.lv, topic: o.t.id };
}
