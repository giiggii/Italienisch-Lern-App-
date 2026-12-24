// Ganze Sätze prüfen, ohne Internet und ohne KI:
// compare() vergleicht mit einem Mustersatz, localCheck() sucht in freien Sätzen nach häufigen, eindeutigen Fehlern.
import { VERBS } from './data.js';
import { TOPICS } from './content.js';
import { allUnits, norm, stripAcc } from './store.js';
import { lev } from './exercises.js';

const ONES = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'];
const TENS = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
// Spracherkennung schreibt Zahlen als Ziffern, die Mustersätze enthalten Wörter.
export function numWord(n) {
  if (n < 20) return ONES[n];
  if (n === 100) return 'cento';
  if (n > 100) return String(n);
  const t = TENS[Math.floor(n / 10)], o = n % 10;
  return o === 0 ? t : (o === 1 || o === 8 ? t.slice(0, -1) : t) + (o === 3 ? 'tré' : ONES[o]);
}
const canon = t => (/^\d+$/.test(t) ? numWord(+t) : /[aeiou]nt'$/.test(t) ? t.slice(0, -1) + (t === 'vent\'' ? 'i' : 'a') : t);
const WORD = /[a-zà-öø-ÿ]+'?|\d+/g;
export const words = s => (norm(s).match(WORD) || []).map(canon);
const same = (a, b) => stripAcc(a) === stripAcc(b);

const ARTS = new Set(['il', 'lo', 'la', 'l\'', 'i', 'gli', 'le', 'un', 'uno', 'una', 'un\'']);
const PREPS = new Set(['a', 'in', 'da', 'di', 'con', 'per', 'su', 'tra', 'fra', 'al', 'allo', 'alla', 'all\'', 'ai', 'agli', 'alle', 'nel', 'nella', 'nell\'', 'nello', 'dal', 'dalla', 'dall\'', 'del', 'della', 'dell\'', 'dello', 'dei', 'delle', 'degli', 'sul', 'sulla', 'sull\'']);
const PRON = { io: 0, tu: 1, lui: 2, lei: 2, noi: 3, voi: 4, loro: 5 };
const WHO = ['ich', 'du', 'er, sie oder Sie', 'wir', 'ihr', 'sie (mehrere)'];

// Verbformen: Form -> [[Grundform, Person], ...]
const MORE_VERBS = {
  stare: 'sto stai sta stiamo state stanno', venire: 'vengo vieni viene veniamo venite vengono', volere: 'voglio vuoi vuole vogliamo volete vogliono', potere: 'posso puoi può possiamo potete possono',
  dovere: 'devo devi deve dobbiamo dovete devono', prendere: 'prendo prendi prende prendiamo prendete prendono', leggere: 'leggo leggi legge leggiamo leggete leggono', scrivere: 'scrivo scrivi scrive scriviamo scrivete scrivono',
  vedere: 'vedo vedi vede vediamo vedete vedono', bere: 'bevo bevi beve beviamo bevete bevono', dormire: 'dormo dormi dorme dormiamo dormite dormono', capire: 'capisco capisci capisce capiamo capite capiscono',
  preferire: 'preferisco preferisci preferisce preferiamo preferite preferiscono', lavorare: 'lavoro lavori lavora lavoriamo lavorate lavorano', comprare: 'compro compri compra compriamo comprate comprano',
  cucinare: 'cucino cucini cucina cuciniamo cucinate cucinano', guardare: 'guardo guardi guarda guardiamo guardate guardano', ascoltare: 'ascolto ascolti ascolta ascoltiamo ascoltate ascoltano', dire: 'dico dici dice diciamo dite dicono',
  uscire: 'esco esci esce usciamo uscite escono', sapere: 'so sai sa sappiamo sapete sanno', fare: 'faccio fai fa facciamo fate fanno', imparare: 'imparo impari impara impariamo imparate imparano', viaggiare: 'viaggio viaggi viaggia viaggiamo viaggiate viaggiano',
  amare: 'amo ami ama amiamo amate amano', partire: 'parto parti parte partiamo partite partono', aprire: 'apro apri apre apriamo aprite aprono',
};
const FORMS = new Map(), TABLE = new Map();
const addVerb = (inf, forms) => { if (TABLE.has(inf)) return; TABLE.set(inf, forms); forms.forEach((f, i) => { if (!FORMS.has(f)) FORMS.set(f, []); FORMS.get(f).push([inf, i]); }); };
VERBS.forEach(v => addVerb(v.inf, v.forms));
Object.entries(MORE_VERBS).forEach(([k, v]) => addVerb(k, v.split(' ')));

// Substantive mit Artikel. Bei „l'“ steht das Geschlecht dabei.
const FEM = new Set('acqua uscita estate isola amica arancia aranciata insalata ora idea opera aria'.split(' '));
const EXTRA = 'il libro,il telefono,il giorno,il problema,il giornale,il pranzo,il tè,il succo,il pollo,il riso,il pomodoro,il cappuccino,il cuore,il tempo,il lavoro,il centro,il museo,il signore,la birra,la pizza,la macchina,la signora,la scuola,la banca,la lingua,la famiglia,la cena,la doccia,la televisione,la foto,la radio,la lettera,la zuppa,la minestra,la torta,la verdura,la frutta,la vacanza,lo zucchero,lo studente,lo spumante,lo zaino,lo specchio,lo zio,lo yogurt,lo sport,lo spettacolo,l\'amica,l\'arancia,l\'aranciata,l\'insalata,l\'ora,l\'idea,l\'opera,l\'aria,l\'appartamento,l\'ospedale,l\'aereo,l\'orologio,l\'ufficio,l\'olio,l\'aperitivo,l\'esercizio,l\'italiano';
const NOT_NOUN = new Set(['dolce', 'caldo', 'freddo', 'sole', 'conto']);
let nounCache = null, nounKey = -1;
function nouns() {
  const units = allUnits(), key = units.reduce((n, u) => n + u.vocab.length, 0);
  if (key === nounKey) return nounCache;
  const m = new Map();
  for (const it of [...EXTRA.split(','), ...units.flatMap(u => u.vocab.map(v => v.it))]) {
    const x = norm(it).match(/^(il |lo |la |l')([a-zà-ÿ]+)$/);
    if (!x || NOT_NOUN.has(x[2]) || m.has(x[2])) continue;
    const art = x[1].trim(), g = art === 'la' ? 'f' : art === 'l\'' ? (FEM.has(x[2]) ? 'f' : EXTRA.includes(it) || units.some(u => u.builtin && u.vocab.some(v => v.it === it)) ? 'm' : '') : 'm';
    m.set(x[2], { art, g });
  }
  nounKey = key; nounCache = m; lexCache = null;
  return m;
}
const wantArt = (n, indef) => (!indef ? n.art : n.g === 'm' ? (n.art === 'lo' ? 'uno' : 'un') : n.g === 'f' ? (n.art === 'l\'' ? 'un\'' : 'una') : null);

let lexCache = null;
function lexicon() {
  nouns();
  if (lexCache) return lexCache;
  const s = new Set([...ARTS, ...PREPS, ...Object.keys(PRON), ...FORMS.keys(), ...TABLE.keys(), ...nouns().keys()]);
  const add = t => words(t).forEach(w => s.add(w));
  allUnits().forEach(u => { u.vocab.forEach(v => { add(v.it); add(v.ex_it || ''); }); (u.stories || []).forEach(x => add(x.it || '')); });
  TOPICS.forEach(t => { t.table.forEach(r => add(r[1])); t.items.forEach(x => { add(x[1].replace('___', x[3])); }); });
  return (lexCache = s);
}

// ---------- Vergleich mit einem Mustersatz ----------
function align(g, t) {
  const n = g.length, m = t.length, D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i && j ? 0 : (i + j) * 0.7)));
  const cost = (a, b) => (a === b ? 0 : same(a, b) ? 0.15 : 0.55 + 0.5 * Math.min(1, lev(a, b) / Math.max(a.length, b.length)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + cost(g[i - 1], t[j - 1]), D[i - 1][j] + 0.7, D[i][j - 1] + 0.7);
  const out = [];
  for (let i = n, j = m; i || j;) {
    if (i && j && Math.abs(D[i][j] - D[i - 1][j - 1] - cost(g[i - 1], t[j - 1])) < 1e-9) { i--; j--; out.push([g[i], t[j], i, j]); }
    else if (i && Math.abs(D[i][j] - D[i - 1][j] - 0.7) < 1e-9) { i--; out.push([g[i], null, i, -1]); }
    else { j--; out.push([null, t[j], -1, j]); }
  }
  return out.reverse();
}

function why(a, b, next) {
  const q = x => `„${x}“`;
  if (same(a, b)) return `Mit Akzent: ${q(b)}.`;
  if (ARTS.has(a) && ARTS.has(b)) return next ? `Vor ${q(next)} steht ${q(b)}.` : `Hier steht ${q(b)}.`;
  const fa = FORMS.get(a), fb = FORMS.get(b);
  if (fa && fb) { const hit = fb.find(([inf]) => fa.some(x => x[0] === inf)); return hit ? `${q(b)} ist die Form für „${WHO[hit[1]]}“.` : `Hier passt das Verb ${q(fb[0][0])}: ${q(b)}.`; }
  if (fb && TABLE.has(a)) return `Das Verb wird gebeugt: aus ${q(a)} wird ${q(b)}.`;
  if (PREPS.has(a) && PREPS.has(b)) return `Hier steht ${q(b)}, nicht ${q(a)}.`;
  if (lev(a, b) <= 2 && b.length >= 4) return a.slice(0, -1) === b.slice(0, -1) ? `Auf die Endung achten: ${q(b)}.` : `So schreibt man es: ${q(b)}.`;
  return `Statt ${q(a)} heißt es hier ${q(b)}.`;
}

// Ergebnis: ok, notes und je eine Markierung für die Wörter beider Sätze (true = Abweichung).
export function compare(given, target, { spoken = false } = {}) {
  let best = null;
  for (const alt of String(target).split(/\s+\/\s+/)) {
    const g = words(given), t = words(alt), al = align(g, t), notes = [], gBad = new Set(), tBad = new Set();
    const lex = lexicon();
    let hard = 0, soft = 0;
    al.forEach(([a, b, i, j]) => {
      if (a === b) return;
      const optional = x => x in PRON;                      // „io“, „tu“ usw. darf man weglassen oder ergänzen
      if (b === null) { if (optional(a)) return; hard++; gBad.add(i); notes.push(`„${a}“ ist hier zu viel.`); return; }
      if (a === null) { if (optional(b)) return; hard++; tBad.add(j); notes.push(`Es fehlt „${b}“.`); return; }
      if (same(a, b)) { if (spoken) return; soft++; } else if (b.length >= 5 && lev(stripAcc(a), stripAcc(b)) === 1 && !lex.has(a) && !FORMS.has(a)) soft++; else hard++;
      gBad.add(i); tBad.add(j); notes.push(why(a, b, t[j + 1]));
    });
    const order = hard > 0 && g.length === t.length && [...g].sort().join(' ') === [...t].sort().join(' ');
    // Bei einem ganz anderen Satz helfen Hinweise zu einzelnen Wörtern nicht weiter.
    const far = !order && hard > 2 && hard > t.length * 0.6;
    const r = { ok: g.length > 0 && !hard && soft <= 2, perfect: !hard && !soft, hard, notes: order ? ['Alle Wörter stimmen, nur die Reihenfolge ist anders.'] : far ? ['Ihr Satz ist ganz anders aufgebaut. Hören Sie sich den Vorschlag in Ruhe an.'] : notes.slice(0, 3), gBad: far ? [] : [...gBad], tBad: far ? [] : [...tBad], target: alt };
    if (!best || r.hard < best.hard || (r.hard === best.hard && r.perfect && !best.perfect)) best = r;
  }
  return best;
}

// Zerlegt einen Satz so in Stücke, dass sich die in compare() gemeldeten Wörter hervorheben lassen.
export function pieces(sentence, bad) {
  const out = [], s = String(sentence).normalize('NFC'), re = /[a-zà-öø-ÿ]+['’`´]?|\d+/gi, set = new Set(bad);
  let last = 0, k = 0;
  for (const m of s.matchAll(re)) { if (m.index > last) out.push([s.slice(last, m.index), false]); out.push([m[0], set.has(k++)]); last = m.index + m[0].length; }
  if (last < s.length) out.push([s.slice(last), false]);
  return out;
}

// ---------- Freie Sätze: nur Regeln, bei denen ein Fehler sehr wahrscheinlich ist ----------
const JOIN = { di: { il: 'del', lo: 'dello', la: 'della', 'l\'': 'dell\'', i: 'dei', gli: 'degli', le: 'delle' }, a: { il: 'al', lo: 'allo', la: 'alla', 'l\'': 'all\'', i: 'ai', gli: 'agli', le: 'alle' }, da: { il: 'dal', lo: 'dallo', la: 'dalla', 'l\'': 'dall\'', i: 'dai', gli: 'dagli', le: 'dalle' }, in: { il: 'nel', lo: 'nello', la: 'nella', 'l\'': 'nell\'', i: 'nei', gli: 'negli', le: 'nelle' }, su: { il: 'sul', lo: 'sullo', la: 'sulla', 'l\'': 'sull\'', i: 'sui', gli: 'sugli', le: 'sulle' } };
const ACC = { perche: 'perché', caffe: 'caffè', citta: 'città', piu: 'più', cosi: 'così', gia: 'già', puo: 'può', lunedi: 'lunedì', martedi: 'martedì', mercoledi: 'mercoledì', giovedi: 'giovedì', venerdi: 'venerdì', universita: 'università', liberta: 'libertà', menu: 'menù', 'e\'': 'è', 'pò': 'po\'', 'papa\'': 'papà', 'qual\'': 'qual' };
const FEEL = { fame: 'Hunger', sete: 'Durst', sonno: 'Müdigkeit', fretta: 'Eile', paura: 'Angst', caldo: 'warm', freddo: 'kalt' };
const AVERE = { sono: 'ho', sei: 'hai', 'è': 'ha', siamo: 'abbiamo', siete: 'avete' };
const isNum = t => /^\d+$/.test(t) || ONES.includes(t) || TENS.some(x => x && t.startsWith(x.slice(0, -1))) || t === 'cento';

export function localCheck(raw) {
  const s = String(raw || '').normalize('NFC').replace(/[’`´]/g, '\'').replace(/\s+/g, ' ').trim();
  const T = [...s.matchAll(/[A-Za-zÀ-ÖØ-öø-ÿ]+'?|\d+/g)].map(m => ({ w: m[0].toLowerCase(), i: m.index, e: m.index + m[0].length })), N = nouns(), lex = lexicon();
  const edits = [], notes = [], hints = [];
  const cap = (orig, x) => (/^[A-ZÀ-Þ]/.test(orig) ? x[0].toUpperCase() + x.slice(1) : x);
  const put = (a, b, text, note) => { if (edits.some(e => a < e.e && b > e.i)) return; edits.push({ i: a, e: b, t: cap(s.slice(a, b), text) }); notes.push(note); };
  const at = k => T[k]?.w, adj = k => T[k + 1] && /^\s*$/.test(s.slice(T[k].e, T[k + 1].i));

  T.forEach((x, k) => {
    const w = x.w, nx = adj(k) ? at(k + 1) : undefined, nn = nx !== undefined && adj(k + 1) ? at(k + 2) : undefined;
    // Akzente
    if (ACC[w] && !(w === 'papa\'' && nx)) put(x.i, x.e, ACC[w] + (w === 'qual\'' ? ' ' : ''), w === 'qual\'' ? '„Qual è“ schreibt man ohne Apostroph.' : `So schreibt man es: „${ACC[w]}“.`);
    if (nx === undefined) return;
    // Präposition und Artikel verschmelzen, der Artikel richtet sich dabei nach dem Substantiv.
    if (JOIN[w]?.[nx] && nn && lex.has(nn)) {
      const n = N.get(nn), art = n && ['il', 'lo', 'la', 'l\''].includes(nx) ? n.art : nx, j = JOIN[w][art];
      put(x.i, j.endsWith('\'') ? T[k + 2].i : T[k + 1].e, j, `Aus „${w}“ und „${art}“ wird „${j}“.`);
      return;
    }
    // Artikel
    const n = N.get(nx);
    if (n && ARTS.has(w) && !(k && JOIN[at(k - 1)]?.[w] && adj(k - 1))) {
      const indef = w.startsWith('un'), want = wantArt(n, indef), plural = ['i', 'gli', 'le'].includes(w);
      if (want && want !== w && !(plural && (/[àèéìòù]$|[^aeiou]$/.test(nx) || ['foto', 'radio', 'cinema'].includes(nx))) && !(w === 'uno' && k && at(k - 1) === 'numero')) {
        const end = want.endsWith('\'') ? T[k + 1].i : T[k].e, glue = w.endsWith('\'') && !want.endsWith('\'') ? ' ' : '';
        put(x.i, end, want + glue, `Es heißt „${want}${want.endsWith('\'') ? '' : ' '}${nx}“.`);
      }
    }
    // Pronomen und Verbform
    if (w in PRON && !(k && PREPS.has(at(k - 1)) && adj(k - 1))) {
      let v = k + 1;
      while (['non', 'mi', 'ti', 'si', 'ci', 'vi'].includes(at(v)) && adj(v)) v++;
      const f = FORMS.get(at(v)), pers = PRON[w];
      if (f && !f.some(([, p]) => p === pers) && !(w === 'loro' && N.has(at(v)))) { const [inf] = f[0], good = TABLE.get(inf)[pers]; put(T[v].i, T[v].e, good, `Zu „${w}“ gehört „${good}“ (Verb „${inf}“).`); }
    }
    // „Sono 70 anni“ statt „Ho 70 anni“ und „Sono fame“ statt „Ho fame“
    if (AVERE[w]) {
      const third = w === 'sono' && k && (at(k - 1) === 'loro'), h = third ? 'hanno' : AVERE[w];
      if (nn === 'anni' && isNum(nx) && !['che', 'fa'].includes(at(k + 3)) && !['due', 'tre', '2', '3'].includes(nx)) put(x.i, x.e, h, `Beim Alter sagt man „haben“: „${h} ${nx} anni“.`);
      else if (['fame', 'sete', 'sonno', 'fretta', 'paura'].includes(nx) || (w === 'sono' && k && at(k - 1) === 'io' && ['caldo', 'freddo'].includes(nx))) put(x.i, x.e, h, `${FEEL[nx][0].toUpperCase() + FEEL[nx].slice(1)}: Im Italienischen sagt man „${h} ${nx}“.`);
    }
    // Mi piace / mi piacciono
    if (w === 'piace' && ['i', 'gli', 'le'].includes(nx) && nn && !(N.has(nn))) put(x.i, x.e, 'piacciono', 'Bei mehreren Dingen heißt es „piacciono“.');
    if (w === 'piacciono' && ['il', 'lo', 'la', 'l\''].includes(nx) && !T.slice(k).some(y => y.w === 'e')) put(x.i, x.e, 'piace', 'Bei einer einzelnen Sache heißt es „piace“.');
    // C'è / ci sono
    if (w === 'c\'' && nx === 'è' && nn && (['i', 'gli', 'due', 'tre', 'quattro', 'cinque', 'sei', 'molti', 'molte', 'tanti', 'tante'].includes(nn) || (nn === 'le' && !N.has(at(k + 3))))) put(x.i, T[k + 1].e, 'ci sono', 'Bei mehreren Dingen heißt es „ci sono“.');
    if (w === 'ci' && nx === 'sono' && ['un', 'uno', 'una', 'un\'', 'il', 'la', 'l\'', 'lo'].includes(nn) && !T.slice(k).some(y => y.w === 'e')) put(x.i, T[k + 1].e, 'c\'è', 'Bei einer einzelnen Sache heißt es „c\'è“.');
  });

  // Unbekannte Wörter sind kein Fehler. Liegt ein bekanntes Wort sehr nahe, gibt es nur einen Hinweis.
  for (const x of T) {
    if (x.w.length < 6 || lex.has(x.w) || ACC[x.w] || /^\d/.test(x.w) || hints.length >= 2 || (x.i && /^[A-ZÀ-Þ]/.test(s[x.i]))) continue;
    const near = [...lex].find(y => y.length >= 5 && y.slice(0, -1) !== x.w.slice(0, -1) && Math.abs(y.length - x.w.length) <= 1 && lev(stripAcc(x.w), stripAcc(y)) <= 1);
    if (near) hints.push(`Meinten Sie „${near}“ statt „${x.w}“?`);
  }
  let fixed = s;
  edits.sort((a, b) => b.i - a.i).forEach(e => { fixed = fixed.slice(0, e.i) + e.t + fixed.slice(e.e); });
  if (fixed) { fixed = fixed[0].toUpperCase() + fixed.slice(1); if (!/[.!?…]$/.test(fixed)) fixed += '.'; }
  return { ok: !edits.length, fixed, notes: notes.slice(0, 4), hints };
}
