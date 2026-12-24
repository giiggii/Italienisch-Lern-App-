// Alle italienischen Texte, die die eingebauten Inhalte vorlesen lassen.
globalThis.window = globalThis;
const D = await import('../js/data.js'), C = await import('../js/content.js'), P = await import('../js/prompts.js'), { tonKey, tonId } = await import('../js/texte.js');
const list = new Map(), add = t => { t = String(t || '').trim(); const k = tonKey(t); if (/[a-zà-ÿ]/.test(k) && !list.has(k)) list.set(k, t); };
const fill = (s, a) => s.replace(/___( ?)/, (m, sp) => (a.endsWith("'") ? a : a + sp));
const sentence = s => { add(s); s.split(/\s+/).forEach(add); };
add('Buongiorno! Come sta oggi?');
for (const u of [...D.STARTER, ...C.THEMES]) {
  u.vocab.forEach(v => { add(v.it); sentence(v.ex_it || ''); });
  (u.stories || []).forEach(s => add(s.it)); if (u.culture) add(u.culture.it);
  (u.grammar || []).forEach(g => g.examples.forEach(x => add(x.it)));
}
for (const t of C.TOPICS) {
  for (const [, s, , a, wrong] of t.items) { sentence(fill(s, a)); wrong.forEach(w => add(fill(s, w))); }
  t.table.forEach(r => r.forEach(add));
}
for (const v of D.VERBS) v.forms.forEach((f, i) => add(D.PERSONS[i].split(' / ')[0] + ' ' + f));
P.PROMPTS.forEach(p => add(p[2]));
const ids = new Set([...list.keys()].map(tonId)); if (ids.size !== list.size) throw new Error('Schlüssel nicht eindeutig');
console.log(JSON.stringify([...list.values()].map(t => [tonId(t), t])));
