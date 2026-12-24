import { PERSONS, PRAISE, COMFORT, LEVELS, BADGES } from './data.js';
import { TOPICS } from './content.js';
import { state, save, replaceState, profile, newProfile, allUnits, themes, unitById, dayKey, wordId, grade, stats, touchDay, liveStreak } from './store.js';
import { buildTraining, anyTask, recommend, nextUnit, topicStat, topicById, nextTopic, unitPct, hardCount, placeExercise, placeStep, PLACE_LEN, allStories, buildSession, storyExercises, collectWords, checkTyped, similar, shuffle, pick, coverStat, buildCover, markCover } from './exercises.js';
import { say, hush, prepare, initTTS, ttsInfo, speechPaths, choosePath, canSpeakKi } from './tts.js';
import { compare, localCheck, pieces } from './sentence.js';
import { voiceMode, startVoice, stopVoice, initVoice } from './voice.js';
import { cancelAI, setProgress, aiReady, aiMode, canSendPhotos, initAI, provider, testAI, analysePhotos, moreExercises, explainMistake, correctSentence, wishUnit, toUnit, mergeMore, unitFromText, photoPrompt, morePrompt, copyText, parseJSON } from './ai.js';

const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
const AVATARS = ['🌻', '🍋', '🫒', '🍷', '⛵', '🎻', '🦉', '🐈', '🌷', '☕'];

let view = { name: 'home' };
let S = null;        // laufende Lerneinheit
let M = null;        // Memory-Spiel
let photos = [];     // ausgewählte Fotos (verkleinert, nur im Arbeitsspeicher)
let lastSummary = null;
const PREVIEW = !!window.claude || !!window.PARLA_KEY; // Testansicht mit Beispielperson und Neuigkeiten

// ---------- Zeichnungen ----------
const ICONS = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/><path d="M10 19v-5h4v5"/>',
  practice: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  units: '<path d="M12 7c-2-1.6-4.700-2-8-2v13c3.300 0 6 .4 8 2 2-1.600 4.700-2 8-2V5c-3.300 0-6 .4-8 2Z"/><path d="M12 7v13"/>',
  progress: '<circle cx="12" cy="9.500" r="5"/><path d="m9 13.500-1.500 7L12 18l4.500 2.500-1.500-7"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  sliders: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--card)"/><circle cx="15" cy="12" r="2" fill="var(--card)"/><circle cx="8" cy="18" r="2" fill="var(--card)"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4Z"/><circle cx="12" cy="13.200" r="3.500"/>',
  grammar: '<path d="M4 18 8.500 6 13 18M5.600 14h5.800"/><path d="M15 12.500c3-1.500 5-.5 5 1.700V18M20 14.500c-4 0-5.500.8-5.500 2.100 0 2 4 2 5.500-.1"/>',
  words: '<path d="M5 5h14v11H10l-5 4Z"/><path d="M9 9h6M9 12h4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="2" fill="currentColor"/>',
  pen: '<path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 3L8 18.500Z"/><path d="M14.500 6l3 3"/>',
  share: '<path d="M12 15V4M8 7.500 12 3.500l4 4M5 12v7a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 19v-7"/>',
  play: '<path d="M8 5.500v13l11-6.500Z" fill="currentColor"/>',
  star: '<path d="m12 4 2.400 5.200 5.600.6-4.200 3.800 1.200 5.600-5-2.900-5 2.900 1.200-5.600L4 9.800l5.600-.6Z"/>',
  chev: '<path d="m9 5 7 7-7 7"/>', back: '<path d="m15 5-7 7 7 7"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

// Küstendorf als Titelbild. Himmel und Fenster richten sich nach der Tageszeit.
function scene() {
  const h = new Date().getHours(), t = h < 6 || h >= 21 ? 3 : h < 10 ? 0 : h < 17 ? 1 : 2;
  const [top, low, sun, sea, hill, hill2, win] = [
    ['#f7c9a0', '#fdebcf', '#fff3d6', '#5fa5ad', '#8fa876', '#6d8f63', '#5a4238'], ['#8fcbe0', '#e4f3ee', '#ffe08a', '#2f8a99', '#87a96b', '#5f8a55', '#5a4238'],
    ['#e98a63', '#fbd3a2', '#ffedb8', '#3f7f90', '#7f8f66', '#5b7450', '#ffd98a'], ['#22335c', '#51608c', '#f5efd2', '#1f4560', '#3c5348', '#2b4039', '#ffd06b']][t];
  const house = (x, y, w, hh, c, roof) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${c}"/><path d="M${x - 2} ${y}h${w + 4}l-4-6h${4 - w}Z" fill="${roof}"/>` +
    [0, 1].flatMap(cx => [0, 1].slice(0, hh > 30 ? 2 : 1).map(cy => `<rect x="${x + 5 + cx * (w - 15)}" y="${y + 7 + cy * 14}" width="5" height="8" rx="1" fill="${win}"/>`)).join('');
  return `<svg class="scene" viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs>
    <rect width="400" height="190" fill="url(#sky)"/><circle cx="${[130, 168, 140, 168][t]}" cy="${[98, 50, 106, 50][t]}" r="${t === 3 ? 10 : 15}" fill="${sun}"/>
    <path d="M150 140C200 84 240 92 280 66c36-22 80-26 120-16v110H150Z" fill="${hill}"/><path d="M230 150c34-40 70-34 100-54 24-14 48-18 70-14v80H230Z" fill="${hill2}"/>
    <rect y="138" width="400" height="52" fill="${sea}"/><path d="M18 152h34M70 164h46M8 176h30M130 152h26M150 178h52" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
    ${house(352, 84, 26, 40, '#f0c36a', '#a8432b')}${house(322, 78, 24, 44, '#e79a7c', '#8f3320')}${house(292, 92, 26, 40, '#f6e3bd', '#a8432b')}${house(262, 104, 26, 36, '#dd7f5e', '#8f3320')}${house(336, 112, 30, 30, '#f7ead0', '#b8452c')}${house(304, 116, 26, 26, '#edb7a0', '#a8432b')}${house(234, 116, 24, 26, '#f3cf82', '#a8432b')}
    <rect x="374" y="62" width="14" height="62" fill="#f7ead0"/><path d="M372 62h18l-9-14Z" fill="#a8432b"/><rect x="378" y="70" width="6" height="10" rx="3" fill="${win}"/>
    <path d="M222 141h178v9H214Z" fill="#c9b18c"/><ellipse cx="226" cy="122" rx="6" ry="20" fill="#2f5a3a"/><ellipse cx="370" cy="126" rx="5" ry="16" fill="#2f5a3a"/>
    <g><path d="M92 160h44l-8 11h-30Z" fill="#b8452c"/><path d="M113 158v-36l-20 32Z" fill="#fff8e8"/><path d="M117 158v-30l15 26Z" fill="#f0c36a"/></g></svg>`;
}

// ---------- Installation als App (Home-Bildschirm, Dock, Startmenü) ----------
const APP_ICON = ''; // build.py setzt hier das Symbol für die Einzeldatei ein
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isMacSafari = !isIOS && /Macintosh/.test(navigator.userAgent) && /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Firefox/.test(navigator.userAgent);
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let installEvent = null;      // Installationsangebot von Chrome und Edge
let desktop = null, desktopState = '';   // Installation über die Claude-Desktop-App
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (view.name === 'settings') render(); });
addEventListener('appinstalled', () => { installEvent = null; if (view.name === 'settings') render(); });
async function initDesktop() {
  try {
    desktop = await window.claude?.use?.('desktop');
    if (!desktop) return;
    if (desktop.fs || desktop.app) { desktopState = 'running'; if (APP_ICON) desktop.app?.dock?.setIcon(APP_ICON).catch(() => {}); }
    else desktopState = await desktop.install.state();
    if (view.name === 'settings') render();
  } catch (e) { /* keine Desktop-Installation in dieser Ansicht */ }
}
const IOS_STEPS = `<ol class="steps"><li>In Safari auf das Teilen-Symbol tippen. Ist es nicht zu sehen, zuerst das Seitenmenü neben der Adresse öffnen.</li><li>„Zum Home-Bildschirm“ wählen und „Als Web-App öffnen“ eingeschaltet lassen.</li><li>„Hinzufügen“ antippen und die App ab jetzt immer über das neue Symbol öffnen.</li></ol>`;
function installCard() {
  let body;
  if (window.claude) {
    if (desktopState === 'available') body = '<p>Parliamo! lässt sich auf diesem Computer als eigenes Programm installieren.</p><button class="btn primary" data-act="installDesktop">Als App installieren</button>';
    else if (desktopState === 'installed') body = '<p>Parliamo! ist auf diesem Computer bereits installiert.</p>';
    else if (desktopState === 'running') return '';
    else body = '<p>In der Claude-Desktop-App lässt sich diese Seite über das Menü der Seite mit „Als App installieren“ als eigenes Programm einrichten.</p>';
  } else if (isInstalled()) return '';
  else if (location.protocol === 'file:') return '';
  else if (isIOS) body = `<p>So bekommt Parliamo! ein eigenes Symbol und öffnet sich im Vollbild. Der Lernstand gehört zu diesem Symbol.</p>${IOS_STEPS}`;
  else if (installEvent) body = '<p>Parliamo! lässt sich auf diesem Gerät als eigenes Programm installieren.</p><button class="btn primary" data-act="installWeb">Als App installieren</button>';
  else if (isMacSafari) body = '<p>In Safari im Menü „Ablage“ den Eintrag „Zum Dock hinzufügen“ wählen. Danach öffnet sich Parliamo! in einem eigenen Fenster.</p>';
  else body = '<p>In Chrome oder Edge erscheint rechts in der Adresszeile ein Symbol zum Installieren. Fehlt es, steht der Befehl im Menü des Browsers. Danach öffnet sich Parliamo! in einem eigenen Fenster.</p>';
  return `<section class="card"><h2>Als App installieren</h2>${body}</section>`;
}

function go(name, params = {}) { if (name !== 'session') stopVoice(true); view = { name, ...params }; render(); window.scrollTo(0, 0); }

// ---------- Sprache: Vorlesen und Zuhören ----------
initTTS({ silent: () => toast('Das Gerät hat keinen Ton ausgegeben. Unter „Mehr“ hilft der Hörtest weiter.', 7000), load: on => { document.getElementById('voiceload')?.remove(); if (on) { const el = document.createElement('div'); el.id = 'voiceload'; el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = 'Die Stimme für eigene Texte wird vorbereitet. Beim ersten Mal werden rund 25 MB geladen.'; document.body.appendChild(el); setTimeout(() => el.remove(), 9000); } } });

const speak = (text, slow) => say(text, { rate: slow ? 0.55 : profile()?.prefs.rate || 0.85 });

let actx = null;
function ding(ok) {
  if (!profile()?.prefs.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime;
    (ok ? [660, 880] : [330]).forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.11 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.25);
      o.connect(g).connect(actx.destination); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.3);
    });
  } catch (e) { /* Töne sind optional */ }
}

// ---------- Hinweise ----------
function toast(msg, ms = 3200) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
let busyTimer = null;
function busy(messages, note = 'Das dauert meistens unter einer halben Minute. Bitte die App geöffnet lassen.') {
  unbusy();
  const el = document.createElement('div');
  el.id = 'busy';
  el.innerHTML = `<div class="busy-box"><div class="spinner"></div><p id="busy-msg">${esc(messages[0])}</p><p class="muted" id="busy-note">${esc(note)}</p><button class="btn ghost" data-act="cancelBusy">Abbrechen</button></div>`;
  document.body.appendChild(el);
  setProgress(() => { const n = document.getElementById('busy-note'); if (n) n.textContent = 'Der Dienst ist gerade langsam. Ich versuche es auf einem anderen Weg.'; });
  // Der Bildschirm soll nicht ausgehen, denn sonst bricht das iPhone die Anfrage ab.
  navigator.wakeLock?.request('screen').then(l => { if (document.getElementById('busy') === el) wake = l; else l.release(); }).catch(() => {});
  let i = 0;
  if (messages.length > 1) busyTimer = setInterval(() => { i = (i + 1) % messages.length; const m = document.getElementById('busy-msg'); if (m) m.textContent = messages[i]; }, 3500);
}
let wake = null;
function unbusy() { clearInterval(busyTimer); setProgress(null); wake?.release?.().catch(() => {}); wake = null; document.getElementById('busy')?.remove(); }

// Eigene Rückfrage, weil confirm() nicht in jeder Umgebung angezeigt wird.
function confirmBox(msg, yes = 'Ja') {
  return new Promise(res => {
    const el = document.createElement('div');
    el.id = 'confirm';
    el.innerHTML = `<div class="busy-box" role="alertdialog" aria-modal="true"><p>${esc(msg)}</p><button class="btn primary" data-y>${esc(yes)}</button><button class="btn ghost" data-n>Abbrechen</button></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', e => { const y = e.target.closest('[data-y]'), n = e.target.closest('[data-n]'); if (!y && !n) return; el.remove(); res(!!y); });
  });
}
const weakOf = (u, p) => u.vocab.filter(v => { const s = p.items[wordId(v.it)]; return s && s.ko > s.ok; }).map(v => v.it).slice(0, 10);
const aiStatus = () => ({ claude: '✓ Verbunden mit dem Claude-Konto. Es entstehen keine zusätzlichen Kosten.', key: '✓ KI-Zugang ist eingerichtet (' + (provider() === 'gemini' ? 'Google Gemini' : 'Claude') + ').', none: 'Noch kein KI-Zugang eingerichtet. Ohne ihn können keine Fotos ausgewertet werden.' }[aiMode()]);
const pasteBlock = (kind, id, title) => `<section class="card accent"><h2>${title}</h2>
  <ol class="steps"><li>Tippen Sie auf „Anleitung kopieren“.</li><li>Öffnen Sie ChatGPT oder eine andere KI-App${kind === 'photo' ? ', fügen Sie dort Ihre Fotos hinzu,' : ','} fügen Sie die Anleitung ein und senden Sie die Nachricht ab.</li><li>Kopieren Sie die Antwort vollständig und fügen Sie sie unten ein.</li></ol>
  <button class="btn primary" data-act="copyPrompt" data-kind="${kind}" data-id="${id || ''}">📋 Anleitung kopieren</button>
  <details id="promptdetails"><summary>Anleitung anzeigen</summary><textarea id="promptbox" readonly rows="6"></textarea></details>
  <label for="pasted">Antwort der KI-App</label>
  <textarea id="pasted" rows="5" placeholder="Antwort hier einfügen" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
  <button class="btn primary" data-act="pasteAnswer" data-kind="${kind}" data-id="${id || ''}">${kind === 'photo' ? 'Lektion erstellen' : 'Aufgaben hinzufügen'}</button></section>`;

// Text über das Teilen-Menü des Handys weitergeben, sonst in die Zwischenablage kopieren.
async function sendText(text, copiedMsg) {
  try { if (navigator.share && !window.claude) { await navigator.share({ text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast(copiedMsg, 5000); } catch (e) { toast('Das Kopieren hat nicht geklappt.'); }
}

// ---------- Bausteine ----------
const sayBtn = (text, cls = '') => `<button class="say ${cls}" data-act="say" data-text="${esc(text)}" aria-label="Vorlesen">🔊</button>`;
const levelName = p => LEVELS[Math.max(1, Math.min(5, Math.round(p.level))) - 1];

function tabbar(active) {
  const tabs = [['home', 'Heute'], ['practice', 'Üben'], ['units', 'Unterricht'], ['progress', 'Erfolge'], ['settings', 'Mehr']];
  return `<nav class="tabbar" aria-label="Hauptmenü">${tabs.map(([n, l]) => `<button data-act="go" data-to="${n}" class="${active === n ? 'on' : ''}" ${active === n ? 'aria-current="page"' : ''}>${ic(n)}${l}</button>`).join('')}</nav>`;
}

// ---------- Trainingsassistent ----------
const MINUTES = [[3, '3 Minuten', 'Eine ganz kurze Runde'], [5, '5 Minuten', 'Für eine Tasse Espresso'], [10, '10 Minuten', 'Eine gute, normale Einheit'], [15, '15 Minuten', 'Wenn Sie etwas mehr Zeit haben'], [25, '25 Minuten', 'Ausführlich üben']];
const FOCUS = [['auto', '✨', 'Bitte für mich auswählen', 'Die App entscheidet nach Ihrem Lernstand'], ['words', '💬', 'Wörter', 'Neue Wörter lernen und bekannte festigen'], ['grammar', '🧱', 'Grammatik', 'Regeln verstehen und anwenden'], ['both', '🍝', 'Wörter und Grammatik', 'Von beidem etwas'], ['hard', '🔁', 'Was mir schwerfällt', 'Wörter und Sätze, die noch nicht sitzen']];
const PLAYS = [['mix', '🎨', 'Bunt gemischt', 'Von allem etwas'], ['choose', '👆', 'Antippen', 'Die richtige Antwort auswählen'], ['pairs', '🧦', 'Paare finden', 'Was gehört zusammen?'], ['build', '🧩', 'Puzzeln', 'Sätze und Wörter zusammensetzen'], ['listen', '👂', 'Hören', 'Zuhören und verstehen'], ['speak', '🗣️', 'Sprechen', 'Laut nachsprechen'], ['sentences', '💬', 'Ganze Sätze', 'Selbst sprechen oder schreiben, mit Korrektur'], ['write', '✏️', 'Schreiben', 'Selbst auf Italienisch schreiben'], ['read', '📖', 'Geschichte lesen', 'Eine kleine Geschichte mit Fragen']];
const DIFF = [[-1, '🌿', 'Leicht', 'Zum Aufwärmen oder an müden Tagen'], [0, '🌻', 'Wie gewohnt', 'Passend zu Ihrem Niveau'], [1, '⛰️', 'Etwas fordernder', 'Heute darf es schwieriger sein']];
const freshCfg = p => ({ min: p.prefs.min, focus: 'auto', topics: [], units: [], play: 'mix', diff: 0 });
const stepsOf = c => ['min', 'focus', ...(c.focus === 'grammar' || c.focus === 'both' ? ['topics'] : []), ...(c.focus === 'words' || c.focus === 'both' ? ['units'] : []), 'play', 'diff'];
const labelOf = (list, v) => (list.find(o => o[0] === v) || list[0]);
const playsFor = (p, c) => PLAYS.filter(([v]) => !(v === 'read' && (c.focus === 'grammar' || c.focus === 'hard')) && !(v === 'speak' && !p.prefs.speakEx));
const namesOf = (ids, get) => ids.map(get).filter(Boolean).map(x => `„${x.title}“`).join(', ');
function cfgText(p, c) {
  if (c.focus === 'auto') return 'Automatisch ausgewählt';
  if (c.focus === 'hard') return 'Was noch schwerfällt';
  const t = c.focus !== 'words' ? namesOf(c.topics, topicById) || 'Grammatik nach Lernstand' : '', u = c.focus !== 'grammar' ? namesOf(c.units, unitById) || 'Wörter nach Lernstand' : '';
  return [u, t].filter(Boolean).join(c.units.length + c.topics.length > 2 ? '. Dazu: ' : ' und ');
}
const bar = pct => `<span class="bar"><i style="width:${pct}%"></i></span>`;
const card2 = (act, attrs, icon, title, sub, on) => `<button class="choice ${on ? 'on' : ''}" data-act="${act}" ${attrs} ${on === undefined ? '' : `aria-pressed="${!!on}"`}><span class="cemoji">${icon}</span><span class="grow"><b>${title}</b><small>${sub}</small></span>${on ? ic('check', 'tick') : ''}</button>`;
const head = (title, to = 'practice') => `<button class="back" data-act="go" data-to="${to}">${ic('back')} Zurück</button><h1>${title}</h1>`;

// Auswahl der Übungslänge für eine eigene Lektion.
function coverCard(p, u) {
  const c = coverStat(p, u), full = !c.open.length;
  const what = [[c.n.w, 'Wort', 'Wörter'], [c.n.s, 'Satz', 'Sätze'], [c.n.v, 'Verbform', 'Verbformen'], [c.n.x, 'Aufgabe', 'Aufgaben'], [c.n.g, 'Regel', 'Regeln'], [c.n.l, 'Geschichte', 'Geschichten']].filter(x => x[0]).map(([n, a, b]) => `${n} ${n === 1 ? a : b}`).join(', ');
  const total = full ? coverStat({ ...p, cover: {} }, u).min : c.min;
  const opt = (min, icon, title, sub) => card2('cover', `data-id="${u.id}" data-min="${min}"`, icon, title, sub);
  return `<section class="cover"><h2>Wie viel möchten Sie üben?</h2><div class="grid2">${[[5, '☕', 'Kurz'], [10, '🚶', 'Mittel'], [20, '🚴', 'Lang'], [30, '⛰️', 'Sehr lang']].filter(([m]) => m === 5 || m < total * 1.3).map(([m, i, l]) => opt(m, i, `${m} Minuten`, l)).join('')}</div>
    ${opt(0, '🎯', full ? 'Alles noch einmal üben' : c.done ? 'Alles Übrige üben' : 'Alles aus der Lektion üben', `Ungefähr ${total} Minuten. Pausen sind jederzeit möglich.`)}
    <div class="card"><b>${full ? '🏅 Alles einmal geschafft' : `${c.done} von ${c.all} Inhalten geschafft`}</b>${bar(c.pct)}<p class="muted">${what}. Jede Runde macht dort weiter, wo Sie aufgehört haben. So kommt der ganze Inhalt an die Reihe.</p></div></section>`;
}

const unitRow = (p, u) => `<button class="unit" data-act="openUnit" data-id="${u.id}"><span class="uemoji">${esc(u.emoji)}</span><span class="grow"><b>${esc(u.title)}</b><small>${u.vocab.length} Wörter${u.created ? ', ' + new Date(u.created).toLocaleDateString('de-DE') : ''}</small>${bar(unitPct(p, u))}</span>${ic('chev')}</button>`;
const ruleBox = t => `<section class="card rule"><p>${esc(t.rule)}</p><table class="conj">${t.table.map(([a, b]) => `<tr><td>${esc(a)}</td><td class="it">${esc(b)}</td></tr>`).join('')}</table></section>`;

// ---------- Ansichten ----------
const views = {
  profiles() {
    return `<main class="page center"><div class="hero plain">${scene()}</div><h1>Parliamo!</h1>
      ${PREVIEW && !state.profiles.length ? '<button class="btn ghost" data-act="demo">🧪 Mit einer Beispielperson testen</button>' : ''}
      <p class="lead">${state.profiles.length ? 'Wer lernt heute?' : 'Willkommen! Wer möchte Italienisch lernen?'}</p>
      ${isIOS && !window.claude && !isInstalled() && location.protocol !== 'file:' && !state.profiles.length ? `<section class="card accent left"><h2>📲 Zuerst als App ablegen</h2>${IOS_STEPS}<p class="muted">Bitte erst danach den Namen eintragen, denn der Lernstand wird in der App auf dem Home-Bildschirm gespeichert.</p></section>` : ''}
      <div class="stack">${state.profiles.map(p => `<button class="btn big ghost" data-act="pickProfile" data-id="${p.id}"><span class="av">${p.avatar}</span> ${esc(p.name)}</button>`).join('')}</div>
      <div class="card">
        <h2>Neue Person anlegen</h2>
        <label for="pname">Vorname</label>
        <input id="pname" type="text" maxlength="20" autocomplete="off" placeholder="z. B. Maria">
        <p class="label">Bild auswählen</p>
        <div class="avatars">${AVATARS.map((a, i) => `<button class="avatar ${i === (view.av || 0) ? 'on' : ''}" data-act="pickAvatar" data-i="${i}" aria-label="Bild ${i + 1}">${a}</button>`).join('')}</div>
        <button class="btn primary" data-act="addProfile">Los geht's</button>
      </div>
    </main>`;
  },

  home(p) {
    const today = p.days[dayKey()] || 0, pct = Math.min(100, Math.round(100 * today / p.prefs.goal)), rec = recommend(p);
    const words = collectWords(null).filter(w => w.ex_it), tip = words[Math.floor(Date.now() / 864e5) % words.length];
    const h = new Date().getHours(), hello = h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
    const R = p.resume && Date.now() - p.resume.at < 3 * 864e5 ? p.resume : null;
    return `<main class="page">
      <header class="hero">${scene()}<div class="herotop"><button class="who" data-act="go" data-to="profiles" aria-label="Person wechseln"><span class="av">${p.avatar}</span></button><div class="streak" aria-label="Lernserie ${liveStreak(p)} Tage">🔥 ${liveStreak(p)} ${liveStreak(p) === 1 ? 'Tag' : 'Tage'}</div></div></header>
      <h1 class="greet">${hello}, ${esc(p.name)}!</h1>
      ${R ? `<section class="card resume"><div class="grow"><b>Angefangene Übung</b><p class="muted">${esc(R.S.title)}, Aufgabe ${R.S.i + 1} von ${R.S.list.length}</p></div><button class="btn primary slim" data-act="resume">Weitermachen</button></section>` : ''}
      <section class="card today"><p class="label">Heute für Sie</p><h2>${esc(rec.title)}</h2><p>${esc(rec.why)}</p>
        <p class="ask" id="lmin">Wie viel Zeit haben Sie?</p><div class="seg" role="group" aria-labelledby="lmin">${[5, 10, 15].map(m => `<button data-act="quickMin" data-m="${m}" class="${p.prefs.min === m ? 'on' : ''}" aria-pressed="${p.prefs.min === m}">${m} Min.</button>`).join('')}</div>
        <button class="btn primary huge" data-act="startToday">${ic('play')} Los geht's</button></section>
      <button class="choice wide" data-act="wizard"><span class="cicon">${ic('sliders')}</span><span class="grow"><b>Training selbst zusammenstellen</b><small>Zeit, Thema und Übungsart wählen</small></span>${ic('chev')}</button>
      <button class="choice wide" data-act="go" data-to="upload"><span class="cicon">${ic('camera')}</span><span class="grow"><b>Unterlagen fotografieren</b><small>Aus Ihrem Unterricht wird eine Übung</small></span>${ic('chev')}</button>
      ${PREVIEW ? `<button class="choice wide" data-act="go" data-to="news"><span class="cemoji">🧪</span><span class="grow"><b>Neu in dieser Testfassung</b><small>Alle neuen Funktionen direkt ausprobieren</small></span>${ic('chev')}</button>` : ''}
      <section class="card goalline"><div class="row"><b class="grow">Tagesziel</b><span>${today} von ${p.prefs.goal} Punkten</span></div>${bar(pct)}${pct >= 100 ? '<p>Geschafft, bravo! 🎉</p>' : ''}</section>
      ${tip ? `<section class="card"><p class="label">Satz des Tages</p><div class="row"><p class="it grow">${esc(tip.ex_it)}</p>${sayBtn(tip.ex_it)}</div><p class="muted">${esc(tip.ex_de)}</p></section>` : ''}
    </main>${tabbar('home')}`;
  },

  // Eine Frage pro Bildschirm. view.cfg sammelt die Antworten, view.step ist die aktuelle Frage.
  wizard(p) {
    const c = view.cfg, steps = stepsOf(c), i = Math.max(0, steps.indexOf(view.step)), st = steps[i];
    const multi = (key, items, autoText) => `${card2('wAuto', `data-k="${key}"`, '✨', 'Bitte für mich auswählen', autoText, !c[key].length)}${items}`;
    const body = {
      min: () => ['Wie viel Zeit haben Sie gerade?', MINUTES.map(([v, t, d]) => card2('wSet', `data-k="min" data-v="${v}"`, ic('clock'), t, d, c.min === v)).join('')],
      focus: () => ['Was möchten Sie üben?', FOCUS.map(([v, e, t, d]) => card2('wSet', `data-k="focus" data-v="${v}"`, e, t, d, c.focus === v)).join('')],
      topics: () => ['Welche Grammatik?', multi('topics', ['Grundlagen', 'Verben', 'Sätze bauen'].map(g => `<h2>${g}</h2>` + TOPICS.filter(t => t.group === g).map(t => card2('wToggle', `data-k="topics" data-v="${t.id}"`, `<span class="lvtag">${t.level}</span>`, esc(t.title), `<span class="it2">${esc(t.it)}</span>`, c.topics.includes(t.id))).join('')).join(''), `Vorschlag: ${esc(nextTopic(p).title)}`)],
      units: () => ['Welche Wörter?', multi('units', `${state.units.length ? '<h2>Aus dem Unterricht</h2>' + state.units.map(u => card2('wToggle', `data-k="units" data-v="${u.id}"`, esc(u.emoji), esc(u.title), `${u.vocab.length} Wörter`, c.units.includes(u.id))).join('') : ''}<h2>Themen</h2>${themes().map(u => card2('wToggle', `data-k="units" data-v="${u.id}"`, u.emoji, esc(u.title), esc(u.summary), c.units.includes(u.id))).join('')}${aiReady() ? `<section class="card accent"><h2>Eigenes Thema</h2><p>Die KI erstellt dazu eine neue Lektion.</p><label for="wish">Ihr Wunsch</label><input id="wish" type="text" maxlength="120" placeholder="z. B. beim Friseur"><button class="btn ghost" data-act="wish">Lektion erstellen</button></section>` : ''}`, 'Passend zu Ihrem Lernstand')],
      play: () => ['Wie möchten Sie üben?', `<div class="grid2">${playsFor(p, c).map(([v, e, t, d]) => card2('wSet', `data-k="play" data-v="${v}"`, e, t, d, c.play === v)).join('')}</div>`],
      diff: () => ['Wie fordernd soll es heute sein?', DIFF.map(([v, e, t, d]) => card2('wSet', `data-k="diff" data-v="${v}"`, e, t, d, c.diff === v)).join('')],
    }[st]();
    const needsNext = st === 'topics' || st === 'units';
    return `<main class="page session wizard">
      <header class="shead"><button class="close" data-act="wBack" aria-label="Eine Frage zurück">${ic('back')}</button><div class="pbar" role="progressbar" aria-valuenow="${i + 1}" aria-valuemin="0" aria-valuemax="${steps.length}"><i style="width:${Math.round(100 * (i + 1) / steps.length)}%"></i></div><span class="muted">${i + 1} von ${steps.length}</span></header>
      <h1>${body[0]}</h1>${needsNext ? '<p class="muted">Sie können bis zu drei Themen antippen.</p>' : ''}<div class="choices">${body[1]}</div>
      ${needsNext ? '<footer class="sfoot"><button class="btn primary huge" data-act="wNext">Weiter</button></footer>' : ''}
    </main>`;
  },

  plan(p) {
    const c = view.cfg, m = labelOf(MINUTES, c.min), pl = labelOf(PLAYS, c.play), d = labelOf(DIFF, c.diff);
    const line = (step, icon, l, v) => `<button class="planrow" data-act="wEdit" data-step="${step}"><span class="cemoji">${icon}</span><span class="grow"><small>${l}</small><b>${esc(v)}</b></span><span class="edit">Ändern</span></button>`;
    const what = c.focus === 'auto' ? recommend(p).title : cfgText(p, c);
    const saved = p.presets.some(x => JSON.stringify(x.cfg) === JSON.stringify(c));
    return `<main class="page session">
      <button class="back" data-act="go" data-to="home">${ic('back')} Zurück</button><h1>Ihr Training ist bereit</h1>
      <section class="card plan">${line('min', ic('clock'), 'Zeit', `etwa ${m[0]} Minuten`)}${line(c.focus === 'grammar' ? 'topics' : c.focus === 'words' ? 'units' : 'focus', labelOf(FOCUS, c.focus)[1], 'Inhalt', what)}${line('play', pl[1], 'Übungsart', pl[2])}${line('diff', d[1], 'Schwierigkeit', d[2])}</section>
      <button class="btn ghost" data-act="savePreset" ${saved ? 'disabled' : ''}>${ic('star')} ${saved ? 'Als Lieblingstraining gemerkt' : 'Als Lieblingstraining merken'}</button>
      <footer class="sfoot"><button class="btn primary huge" data-act="startPlan">${ic('play')} Training starten</button></footer></main>`;
  },

  practice(p) {
    const g = (act, attrs, e, t, d) => `<button class="game" data-act="${act}" ${attrs}><span>${e}</span><b>${t}</b><small>${d}</small></button>`;
    const play = (v, e, t, d) => g('quickPlay', `data-play="${v}"`, e, t, d), hard = hardCount(p);
    return `<main class="page"><h1>Üben</h1>
      <button class="btn primary huge" data-act="wizard">${ic('sliders')} Training zusammenstellen</button>
      ${p.presets.length ? `<h2>Meine Lieblingstrainings</h2>${p.presets.map((x, i) => `<div class="preset"><button class="choice wide" data-act="startPreset" data-i="${i}"><span class="cicon">${ic('play')}</span><span class="grow"><b>${esc(cfgText(p, x.cfg))}</b><small>${x.cfg.min} Minuten, ${labelOf(PLAYS, x.cfg.play)[2]}</small></span></button><button class="del" data-act="delPreset" data-i="${i}" aria-label="Lieblingstraining entfernen">✕</button></div>`).join('')}` : ''}
      <h2>Eigene Sätze</h2>
      <button class="choice wide" data-act="quickSentences"><span class="cicon">${ic('mic')}</span><span class="grow"><b>Ganze Sätze üben</b><small>Sprechen oder schreiben, mit Korrektur</small></span>${ic('chev')}</button>
      <button class="choice wide" data-act="freeOne"><span class="cicon">${ic('pen')}</span><span class="grow"><b>Meinen Satz prüfen</b><small>Ein beliebiger Satz auf Italienisch</small></span>${ic('chev')}</button>
      ${p.sentences.length ? `<button class="choice wide" data-act="go" data-to="mine"><span class="cicon">${ic('units')}</span><span class="grow"><b>Meine Sätze</b><small>${p.sentences.length} gesammelt, auch für den Unterricht</small></span>${ic('chev')}</button>` : ''}
      <h2>Nach Thema</h2>
      <button class="choice wide" data-act="go" data-to="topics"><span class="cicon">${ic('grammar')}</span><span class="grow"><b>Grammatik</b><small>${TOPICS.length} Themen mit kurzer Erklärung</small></span>${ic('chev')}</button>
      <button class="choice wide" data-act="go" data-to="vocab"><span class="cicon">${ic('words')}</span><span class="grow"><b>Wortschatz</b><small>${themes().length} Themen für den Alltag</small></span>${ic('chev')}</button>
      ${hard ? `<button class="choice wide" data-act="startHard"><span class="cemoji">🔁</span><span class="grow"><b>Was noch schwerfällt</b><small>${hard} ${hard === 1 ? 'Eintrag' : 'Einträge'} zum Festigen</small></span>${ic('chev')}</button>` : ''}
      <h2>Spiele für zwischendurch</h2>
      <div class="games">${g('memory', '', '🃏', 'Memory', 'Wortpaare finden')}${play('pairs', '🧦', 'Paare', 'Was gehört zusammen?')}${play('build', '🧩', 'Puzzeln', 'Wörter und Sätze legen')}${play('listen', '👂', 'Hören', 'Zuhören und verstehen')}${p.prefs.speakEx ? play('speak', '🗣️', 'Sprechen', 'Laut nachsprechen') : ''}${play('read', '📖', 'Geschichten', 'Lesen und verstehen')}${g('start', 'data-mode="verbs"', '🔤', 'Verben', 'Verbformen üben')}</div>
    </main>${tabbar('practice')}`;
  },

  // Sammlung der eigenen Sätze, zum Nachlesen und für die nächste Unterrichtsstunde.
  mine(p) {
    return `<main class="page">${head('Meine Sätze')}<p>Hier stehen Ihre letzten Sätze. Sie können sie in die nächste Stunde mitnehmen.</p>
      ${p.sentences.length ? `<button class="btn ghost" data-act="shareMine">${ic('share')} Für den Unterricht teilen</button>` : '<p class="muted">Noch keine Sätze.</p>'}
      ${p.sentences.map((x, i) => `<section class="card mine"><div class="row"><div class="grow">${x.q ? `<p class="muted">${esc(x.q)}</p>` : ''}${x.ok ? '' : `<p class="it was">${esc(x.given)}</p>`}<p class="it">${esc(x.fixed)}</p></div>${sayBtn(x.fixed, 'sm')}<button class="del" data-act="delMine" data-i="${i}" aria-label="Satz entfernen">✕</button></div>${x.notes.length ? `<ul>${x.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</section>`).join('')}</main>${tabbar('practice')}`;
  },

  topics(p) {
    return `<main class="page">${head('Grammatik')}<p>Tippen Sie auf ein Thema. Zuerst sehen Sie eine kurze Erklärung.</p>
      ${['Grundlagen', 'Verben', 'Sätze bauen'].map(g => `<h2>${g}</h2>${TOPICS.filter(t => t.group === g).map(t => { const s = topicStat(p, t); return `<button class="choice wide" data-act="openTopic" data-id="${t.id}"><span class="lvtag" aria-label="Stufe ${t.level}">${t.level}</span><span class="grow"><b>${esc(t.title)}</b><small class="it2">${esc(t.it)}</small>${s.seen ? bar(s.pct) : ''}</span>${ic('chev')}</button>`; }).join('')}`).join('')}
      <p class="muted">Die Zahl zeigt die Schwierigkeit von 1 bis 5.</p></main>${tabbar('practice')}`;
  },

  topic(p) {
    const t = topicById(view.id), s = topicStat(p, t);
    return `<main class="page">${head(esc(t.title), 'topics')}
      ${ruleBox(t)}
      <h2>Beispiele</h2>${t.items.slice(0, 4).map(x => { const it = x[1].replace(/___( ?)/, (m, sp) => (x[3].endsWith('\'') ? x[3] : x[3] + sp)); return `<div class="row ex"><div class="grow"><p class="it">${esc(it)}</p><p class="muted">${esc(x[2])}</p></div>${sayBtn(it, 'sm')}</div>`; }).join('')}
      <p class="muted">${s.seen ? `${s.strong} von ${t.items.length} Sätzen sitzen schon.` : 'Dieses Thema ist noch neu für Sie.'}</p>
      <button class="btn primary huge" data-act="startTopic" data-id="${t.id}">${ic('play')} ${p.prefs.min} Minuten üben</button>
      <button class="btn ghost" data-act="planTopic" data-id="${t.id}">Zeit und Übungsart ändern</button></main>${tabbar('practice')}`;
  },

  vocab(p) {
    return `<main class="page">${head('Wortschatz')}${themes().map(u => unitRow(p, u)).join('')}</main>${tabbar('practice')}`;
  },

  // Erste Einordnung nach dem Anlegen einer Person oder später aus den Einstellungen.
  place(p) {
    const o = [[1, '🌱', 'Ich fange gerade erst an', 'Einzelne Wörter kenne ich schon'], [2, '🌿', 'Ich kann einfache Sätze', 'Mich vorstellen, etwas bestellen'], [3, '🌳', 'Ich komme im Alltag zurecht', 'Kurze Gespräche in der Gegenwart'], [4, '🏛️', 'Ich kann auch von gestern erzählen', 'Die Vergangenheit ist mir vertraut']];
    return `<main class="page session wizard"><h1>Wie gut können Sie schon Italienisch, ${esc(p.name)}?</h1><p>So passen die Übungen von Anfang an zu Ihnen. Sie können das jederzeit ändern.</p>
      <div class="choices">${o.map(([v, e, t, d]) => card2('setLevel', `data-v="${v}"`, e, t, d)).join('')}</div>
      <section class="card accent"><h2>Lieber kurz testen?</h2><p>${PLACE_LEN} kleine Aufgaben, etwa zwei Minuten. Fehler sind erlaubt und sogar hilfreich.</p><button class="btn primary" data-act="startPlace">Kurzen Test machen</button></section></main>`;
  },

  placed(p) {
    const lv = levelName(p), rec = recommend(p);
    return `<main class="page center session"><div class="logo">🎯</div><h1>Ihr Startpunkt steht fest</h1><section class="card"><div class="lvl">${LEVELS.map(l => `<i class="${l.n <= lv.n ? 'on' : ''}"></i>`).join('')}</div><h2>Stufe ${lv.n} von 5: ${lv.name}</h2><p>Die Übungen passen sich danach von selbst an.</p></section>
      <section class="card accent"><p class="label">Mein Vorschlag für den Anfang</p><h2>${esc(rec.title)}</h2></section>
      <button class="btn primary huge" data-act="startToday">${ic('play')} Gleich beginnen</button><button class="btn ghost" data-act="go" data-to="home">Zur Startseite</button></main>`;
  },

  news(p) {
    const n = (act, attrs, e, t, d) => `<button class="choice wide" data-act="${act}" ${attrs}><span class="cemoji">${e}</span><span class="grow"><b>${t}</b><small>${d}</small></span>${ic('chev')}</button>`;
    return `<main class="page">${head('Neu in dieser Testfassung', 'home')}<p>Diese Seite sehen nur Sie in der Testansicht. Tippen Sie auf eine Funktion, um sie auszuprobieren.</p>
      <h2>Heute neu</h2>${n('quickSentences', '', '💬', 'Ganze Sätze üben', 'Sprechen oder schreiben, mit Korrektur')}${n('freeOne', '', '✍️', 'Meinen Satz prüfen', 'Ein beliebiger Satz auf Italienisch')}${n('go', 'data-to="mine"', '📒', 'Meine Sätze', 'Sammlung mit Korrekturen zum Teilen')}
      <h2>Seit der letzten Fassung</h2>${n('wizard', '', '🎛️', 'Training zusammenstellen', 'Zeit, Inhalt, Übungsart und Schwierigkeit wählen')}${n('go', 'data-to="place"', '🎯', 'Einstufung', 'Selbst einschätzen oder kurz testen')}${n('startToday', '', '✨', 'Tagesempfehlung', 'Die App wählt selbst aus')}${n('go', 'data-to="topics"', '🧱', 'Grammatikbibliothek', `${TOPICS.length} Themen mit Erklärung`)}${n('go', 'data-to="vocab"', '💬', 'Wortschatz', `${themes().length} Themen`)}${n('quickPlay', 'data-play="build"', '🧩', 'Puzzeln', 'Wörter aus Buchstaben und Sätze legen')}${n('quickPlay', 'data-play="read"', '📖', 'Geschichten', `${allStories().length} kleine Texte mit Fragen`)}
      <p class="muted">Auch neu: Ein Tipp in vielen Aufgaben, das Weitermachen nach einer Unterbrechung und die Rückmeldung am Ende einer Übung.</p></main>${tabbar('home')}`;
  },

  units(p) {
    return `<main class="page">
      <h1>Mein Unterricht</h1>
      <button class="btn primary huge" data-act="go" data-to="upload">${ic('camera')} Neue Unterlagen hinzufügen</button>
      <h2>Eigene Lektionen</h2>
      ${state.units.length ? state.units.map(u => unitRow(p, u)).join('') : '<p class="muted">Noch keine eigenen Lektionen. Fotografieren Sie die Unterlagen aus Ihrer letzten Stunde.</p>'}
      <button class="choice wide" data-act="go" data-to="vocab"><span class="cicon">${ic('words')}</span><span class="grow"><b>Fertige Wortschatzthemen</b><small>Üben ohne eigene Unterlagen</small></span>${ic('chev')}</button>
    </main>${tabbar('units')}`;
  },

  unit(p) {
    const u = unitById(view.id);
    if (!u) return views.units(p);
    const dots = v => { const b = p.items[wordId(v.it)]?.box ?? -1; return `<span class="dots" aria-label="Lernstand">${[1, 3, 5].map(n => `<i class="${b >= n ? 'on' : ''}"></i>`).join('')}</span>`; };
    return `<main class="page">
      <button class="back" data-act="go" data-to="${u.builtin ? 'vocab' : 'units'}">${ic('back')} Zurück</button>
      <h1>${esc(u.emoji)} ${esc(u.title)}</h1>
      <p>${esc(u.summary)}</p>
      ${u.builtin ? `<button class="btn primary huge" data-act="startUnit" data-id="${u.id}">${ic('play')} ${p.prefs.min} Minuten üben</button>` : coverCard(p, u)}
      ${(u.stories || []).map((s, i) => `<button class="btn ghost" data-act="story" data-id="${u.id}" data-i="${i}">📖 Geschichte: ${esc(s.title)}</button>`).join('')}
      ${u.builtin ? '' : `<button class="btn ghost" data-act="more" data-id="${u.id}">✨ Neue, weiterführende Aufgaben erzeugen</button>`}
      ${(u.grammar || []).map(g => `<section class="card"><p class="label">Grammatik</p><h2>${esc(g.title)}</h2><p>${esc(g.text)}</p>${g.examples.map(x => `<div class="row ex"><div class="grow"><p class="it">${esc(x.it)}</p><p class="muted">${esc(x.de)}</p></div>${sayBtn(x.it)}</div>`).join('')}</section>`).join('')}
      ${(u.verbs || []).map(v => `<section class="card"><p class="label">Verb</p><h2>${esc(v.inf)} <small>${esc(v.de)}</small></h2><table class="conj">${v.forms.map((f, i) => `<tr><td>${PERSONS[i]}</td><td><b>${esc(f)}</b></td><td>${sayBtn(PERSONS[i].split(' / ')[0] + ' ' + f, 'sm')}</td></tr>`).join('')}</table></section>`).join('')}
      ${u.culture ? `<section class="card accent"><p class="label">Italien entdecken</p><h2>${esc(u.culture.title)}</h2><div class="row"><p class="it grow">${esc(u.culture.it)}</p>${sayBtn(u.culture.it)}</div><details><summary>Übersetzung zeigen</summary><p>${esc(u.culture.de)}</p></details></section>` : ''}
      ${(u.unclear || []).length ? `<section class="card warn"><h2>Nicht sicher lesbar</h2><ul>${u.unclear.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="muted">Diese Stellen fehlen in der Lektion. Ein Foto aus der Nähe hilft.</p></section>` : ''}
      ${(u.sentences || []).length ? `<details class="card"><summary>Sätze aus dem Unterricht (${u.sentences.length})</summary>${u.sentences.map((x, i) => `<div class="row ex"><div class="grow"><p class="it">${esc(x.it)}</p><p class="muted">${esc(x.de)}</p></div>${view.edit ? `<button class="del" data-act="delSent" data-i="${i}" aria-label="Satz entfernen">✕</button>` : sayBtn(x.it)}</div>`).join('')}</details>` : ''}
      <h2>Wörter (${u.vocab.length})</h2>
      <div class="words">${u.vocab.map((v, i) => `<div class="word"><button class="grow wbtn" data-act="say" data-text="${esc(v.it)}"><span class="wemoji">${esc(v.emoji || '🔊')}</span><span><b>${esc(v.it)}</b>${v.isNew ? ' <em class="tag">neu</em>' : ''}<small>${esc(v.de)}</small></span></button>${dots(v)}${view.edit ? `<button class="del" data-act="delWord" data-i="${i}" aria-label="Wort entfernen">✕</button>` : ''}</div>`).join('')}</div>
      ${u.builtin ? '' : `<div class="stack"><button class="btn ghost" data-act="shareUnit" data-id="${u.id}">📤 Lektion an ein anderes Handy senden</button><button class="btn ghost" data-act="toggleEdit">${view.edit ? 'Fertig' : '✏️ Falsch Erkanntes entfernen'}</button><button class="btn danger" data-act="delUnit" data-id="${u.id}">Lektion löschen</button></div>`}
    </main>${tabbar('units')}`;
  },

  upload() {
    const direct = canSendPhotos();
    return `<main class="page">
      <button class="back" data-act="go" data-to="units">${ic('back')} Zurück</button>
      <h1>Neue Unterlagen</h1>
      <p>Fotografieren Sie Arbeitsblätter, Grammatikübersichten oder Ihre Notizen aus der letzten Stunde. Achten Sie auf gutes Licht und darauf, dass das ganze Blatt zu sehen ist.</p>
      ${direct ? `<p class="status ok">${aiStatus()}</p>
      <label class="btn primary huge filebtn">📷 Foto aufnehmen<input type="file" accept="image/*" capture="environment" data-in="photos"></label>
      <label class="btn ghost filebtn">🖼️ Aus meinen Fotos wählen<input type="file" accept="image/*" multiple data-in="photos"></label>
      ${photos.length ? `<div class="thumbs">${photos.map((d, i) => `<div class="thumb"><img src="${d}" alt="Foto ${i + 1}"><button data-act="rmPhoto" data-i="${i}" aria-label="Foto ${i + 1} entfernen">✕</button></div>`).join('')}</div>
        <label for="note">Worum ging es in der Stunde? (freiwillig)</label>
        <input id="note" type="text" maxlength="200" placeholder="z. B. Einkaufen auf dem Markt">
        <button class="btn primary huge" data-act="analyse">✨ Lektion daraus erstellen</button>` : ''}
      ` : `<section class="card warn"><h2>KI-Zugang fehlt noch</h2><p>Damit die App Fotos lesen kann, muss einmalig ein Zugang eingerichtet werden. Bitten Sie dafür ein Familienmitglied um Hilfe.</p><button class="btn ghost" data-act="go" data-to="settings">Zu den Einstellungen</button></section>`}
      <details class="card"><summary>Lektion von einem anderen Handy übernehmen</summary>
        <label for="pasted">Erhaltene Nachricht hier einfügen</label>
        <textarea id="pasted" rows="4" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
        <button class="btn ghost" data-act="pasteAnswer" data-kind="photo">Übernehmen</button>
      </details>
      <details class="card"><summary>Ohne KI-Zugang: Umweg über ChatGPT</summary>${pasteBlock('photo', '', 'Anleitung kopieren und Antwort einfügen').replace('id="pasted"', 'id="pasted2"').replace('for="pasted"', 'for="pasted2"').replace('data-act="pasteAnswer"', 'data-act="pasteAnswer" data-box="pasted2"')}</details>
      <details class="card"><summary>Wörter lieber selbst eintippen</summary>
        <label for="mtitle">Titel</label><input id="mtitle" type="text" maxlength="60" placeholder="z. B. Stunde vom Dienstag">
        <label for="mtext">Pro Zeile ein Wort: italienisch = deutsch</label>
        <textarea id="mtext" rows="6" placeholder="la finestra = das Fenster&#10;aprire = öffnen" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
        <button class="btn ghost" data-act="manual">Lektion anlegen</button>
      </details>
    </main>${tabbar('units')}`;
  },

  pasteMore() {
    const u = unitById(view.id);
    return `<main class="page"><button class="back" data-act="openUnit" data-id="${u.id}">${ic('back')} Zurück</button><h1>Neue Aufgaben</h1><p>Zu „${esc(u.title)}“ entstehen neue, weiterführende Aufgaben, passend zu Ihrem Niveau.</p>${pasteBlock('more', u.id, 'Über ChatGPT oder eine andere KI-App')}</main>${tabbar('units')}`;
  },

  memory() {
    return `<main class="page session">
      <header class="shead"><button class="close" data-act="go" data-to="practice" aria-label="Beenden">✕</button><b>Memory</b><span class="muted">${M.moves} Züge</span></header>
      <p class="muted center">Finden Sie das italienische Wort und seine deutsche Bedeutung.</p>
      <div class="memory">${M.cards.map((c, i) => {
        const open = M.open.includes(i) || M.found.has(c.pair);
        return `<button class="mcard ${open ? 'open' : ''} ${M.found.has(c.pair) ? 'found' : ''} ${c.lang}" data-act="flip" data-i="${i}" ${open ? '' : 'aria-label="Verdeckte Karte"'}>${open ? esc(c.text) : '?'}</button>`;
      }).join('')}</div>
      ${M.found.size === M.cards.length / 2 ? `<div class="card center"><h2>🎉 Geschafft in ${M.moves} Zügen!</h2><p>+20 Punkte</p><button class="btn primary" data-act="memory">Noch einmal</button><button class="btn ghost" data-act="go" data-to="practice">Zurück</button></div>` : ''}
    </main>`;
  },

  progress(p) {
    const s = stats(p), acc = p.answers ? Math.round(100 * p.correct / p.answers) : 0;
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5); return { l: d.toLocaleDateString('de-DE', { weekday: 'short' }), xp: p.days[dayKey(d)] || 0 }; });
    const max = Math.max(p.prefs.goal, ...days.map(d => d.xp));
    const lv = levelName(p);
    return `<main class="page">
      <h1>Meine Erfolge</h1>
      <div class="tiles">
        <div class="tile"><b>🔥 ${liveStreak(p)}</b><small>Tage in Folge</small></div>
        <div class="tile"><b>⭐ ${p.xp}</b><small>Punkte</small></div>
        <div class="tile"><b>📚 ${s.mastered}</b><small>Wörter sicher</small></div>
        <div class="tile"><b>🌱 ${s.learning}</b><small>Wörter in Arbeit</small></div>
        <div class="tile"><b>🎯 ${acc}%</b><small>richtig beantwortet</small></div>
        <div class="tile"><b>🏆 ${p.best}</b><small>längste Serie</small></div>
      </div>
      <section class="card"><h2>Diese Woche</h2>
        <div class="chart" role="img" aria-label="Punkte der letzten sieben Tage">${days.map(d => `<div class="col"><span class="val">${d.xp || ''}</span><i style="height:${Math.round(100 * d.xp / max)}%" class="${d.xp >= p.prefs.goal ? 'full' : ''}"></i><small>${d.l}</small></div>`).join('')}</div>
      </section>
      <section class="card"><h2>Mein Niveau</h2>
        <div class="lvl">${LEVELS.map(l => `<i class="${l.n <= lv.n ? 'on' : ''}"></i>`).join('')}</div>
        <p><b>Stufe ${lv.n} von 5: ${lv.name}</b></p>
        <p class="muted">${p.auto ? 'Die Aufgaben passen sich automatisch an: Bei vielen richtigen Antworten werden sie anspruchsvoller, bei Fehlern wieder leichter.' : 'Die Stufe ist fest eingestellt (siehe „Mehr“).'}</p>
      </section>
      <h2>Abzeichen</h2>
      <div class="badges">${BADGES.map(b => `<div class="badge ${p.badges.includes(b.id) ? 'on' : ''}"><span>${b.emoji}</span><b>${b.name}</b><small>${b.text}</small></div>`).join('')}</div>
    </main>${tabbar('progress')}`;
  },

  settings(p) {
    const seg = (key, opts, cur) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-act="pref" data-k="${key}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
    const st = state.settings;
    return `<main class="page">
      <h1>Einstellungen</h1>
      <section class="card"><h2>${p.avatar} ${esc(p.name)}</h2><button class="btn ghost" data-act="go" data-to="profiles">Person wechseln oder hinzufügen</button></section>
      <section class="card"><h2>Darstellung und Ton</h2>
        <p class="label">Schriftgröße</p>${seg('font', [[1, 'Normal'], [1.15, 'Groß'], [1.3, 'Sehr groß']], p.prefs.font)}
        <p class="label">Vorlesetempo</p>${seg('rate', [[0.65, 'Langsam'], [0.85, 'Normal'], [1, 'Schnell']], p.prefs.rate)}
        <button class="btn ghost" data-act="say" data-text="Buongiorno! Come sta oggi?">🔊 Probe hören</button>
        <button class="btn ghost" data-act="go" data-to="sound">👂 Kein Ton? Zum Hörtest</button>
        <p class="label">Töne bei richtig und falsch</p>${seg('sound', [[true, 'An'], [false, 'Aus']], p.prefs.sound)}
      </section>
      <section class="card"><h2>Lernen</h2>
        <p class="label">Tagesziel</p>${seg('goal', [[30, 'Gemütlich'], [50, 'Normal'], [80, 'Fleißig']], p.prefs.goal)}
        <p class="label">Übliche Lernzeit</p>${seg('min', [[5, '5 Min.'], [10, '10 Min.'], [15, '15 Min.']], p.prefs.min)}
        <p class="label">Ausspracheübungen</p>${seg('speakEx', [[true, 'An'], [false, 'Aus']], p.prefs.speakEx)}
        <p class="label">Schwierigkeit</p>${seg('auto', [[true, 'Automatisch anpassen'], [false, 'Selbst festlegen']], p.auto)}
        ${seg('level', LEVELS.map(l => [l.n, l.n]), Math.round(p.level))}
        <p class="muted">Aktuell Stufe ${levelName(p).n}: ${levelName(p).name}</p>
        <button class="btn ghost" data-act="go" data-to="place">Einstufung wiederholen</button>
      </section>
      <section class="card"><h2>KI-Zugang für Fotos</h2>
        <p class="status ${aiReady() ? 'ok' : ''}">${aiStatus()}</p>
        ${aiMode() === 'claude' ? '' : `<p class="muted">Wird einmalig von einem Familienmitglied eingerichtet. Danach ist keine Anmeldung nötig. Ein kostenloser Schlüssel von Google lässt sich unter aistudio.google.com/apikey erzeugen.</p>
        <label for="apikey">KI-Schlüssel (Google Gemini oder Claude)</label>
        <input id="apikey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Schlüssel hier einfügen" value="${esc(st.apiKey)}" data-in="apiKey">
        <button class="btn ghost" data-act="testKey">Zugang testen</button>
        <button class="btn ghost" data-act="setupLink">🔗 Einrichtungslink für ein weiteres Handy</button>
        <details><summary>Weitere Optionen</summary>
        <label for="model">Modell (nur bei Claude-Schlüssel)</label>
        <select id="model" data-in="model">${[['claude-opus-5-5', 'Claude Opus 5.5 (beste Qualität)'], ['claude-sonnet-5-5', 'Claude Sonnet 5.5 (günstiger)'], ['claude-haiku-5-5', 'Claude Haiku 5.5 (am günstigsten)']].map(([v, l]) => `<option value="${v}" ${st.model === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <label for="proxy">Proxy-Adresse (ersetzt den Schlüssel)</label><input id="proxy" type="url" autocapitalize="off" placeholder="https://…" value="${esc(st.proxyUrl)}" data-in="proxyUrl"></details>`}
      </section>
      ${installCard()}
      <section class="card"><h2>Daten</h2>
        <p class="muted">Alle Lernstände liegen nur auf diesem Gerät. Eine Sicherung schützt vor Verlust und erlaubt den Umzug auf ein anderes Gerät.</p>
        <button class="btn ghost" data-act="export">Sicherung speichern</button>
        <label class="btn ghost filebtn">Sicherung einspielen<input type="file" accept="application/json,.json" data-in="import"></label>
        <button class="btn danger" data-act="resetProfile">Lernstand von ${esc(p.name)} zurücksetzen</button>
      </section>
    </main>${tabbar('settings')}`;
  },

  // Findet heraus, auf welchem Weg dieses Gerät hörbar spricht.
  sound() {
    const paths = speechPaths(), i = view.step || 0, end = i >= paths.length;
    const names = { datei: 'Tondatei', web: 'Tondatei, anderer Abspieler', std: 'Stimme des Geräts', alt: 'Stimme des Geräts, einfache Wiedergabe', ki: 'Stimme von Google Gemini' };
    if (end) return `<main class="page">${head('Hörtest', 'settings')}
      <section class="card warn"><h2>Bitte diese Punkte prüfen</h2><ol class="steps"><li>Die Lautstärke mit den Tasten an der Seite erhöhen, während die App spricht.</li>${isIOS ? '<li>Den Stummmodus ausschalten, entweder am Schalter an der Seite oder im Kontrollzentrum über das Glockensymbol.</li>' : ''}<li>Prüfen, ob Kopfhörer oder ein Bluetooth-Lautsprecher verbunden sind.</li>${isIOS ? '<li>In den iPhone-Einstellungen unter Bedienungshilfen und „Gesprochene Inhalte“ bei „Stimmen“ eine italienische Stimme laden.</li>' : ''}</ol>
      ${canSpeakKi() ? '' : '<p>Mit einem Gemini-Schlüssel unter „KI-Zugang“ prüft der Hörtest zusätzlich eine Stimme von Google.</p>'}</section>
      <button class="btn primary" data-act="soundPlay" data-step="0">Noch einmal testen</button>
      <p class="muted small">Für die Fehlersuche: ${esc(view.log.join(' | '))}</p></main>${tabbar('settings')}`;
    return `<main class="page">${head('Hörtest', 'settings')}<p>Weg ${i + 1} von ${paths.length}: ${names[paths[i]]}</p>
      ${view.played ? `<section class="card"><h2>Haben Sie „Buongiorno! Come sta oggi?“ gehört?</h2><button class="btn primary" data-act="soundYes">Ja, gut zu hören</button><button class="btn ghost" data-act="soundPlay" data-step="${i}">Noch einmal abspielen</button><button class="btn ghost" data-act="soundPlay" data-step="${i + 1}">Nein, ich höre nichts</button></section>`
        : `<button class="btn primary huge" data-act="soundPlay" data-step="${i}">🔊 Satz abspielen</button>`}
      ${paths[i] === 'ki' ? '<p class="muted">Diese Stimme braucht Internet und einige Sekunden. Die Sätze werden an Google gesendet. Das kostenlose Tageskontingent ist klein, bereits gehörte Sätze bleiben aber gespeichert.</p>' : ''}</main>${tabbar('settings')}`;
  },

  session(p) { return sessionView(p); },

  summary(p) {
    const r = lastSummary, pct = r.total ? Math.round(100 * r.right / r.total) : 100;
    const head = pct >= 90 ? ['🎉', 'Fantastico!'] : pct >= 60 ? ['👏', 'Molto bene!'] : ['💪', 'Gut, dass Sie dranbleiben!'];
    return `<main class="page center summary">
      <div class="confetti" aria-hidden="true">${'🎊🇮🇹⭐🎉🍋'.repeat(3)}</div>
      <div class="logo">${head[0]}</div><h1>${head[1]}</h1>
      <div class="tiles">
        <div class="tile"><b>+${r.xp}</b><small>Punkte</small></div>
        <div class="tile"><b>${r.right}/${r.total}</b><small>beim ersten Mal richtig</small></div>
        <div class="tile"><b>🔥 ${liveStreak(p)}</b><small>Tage in Folge</small></div>
      </div>
      ${r.parts.length > 1 ? `<section class="card">${r.parts.map(([l, a, b]) => `<div class="row"><b>${l}</b><span class="grow">${bar(Math.round(100 * a / b))}</span><span>${a} von ${b}</span></div>`).join('')}</section>` : ''}
      ${r.levelMsg ? `<p class="card">${r.levelMsg}</p>` : ''}
      ${r.badges.map(b => `<div class="card accent"><h2>${b.emoji} Neues Abzeichen: ${b.name}</h2><p>${b.text}</p></div>`).join('')}
      ${r.wrong.length ? `<section class="card left"><h2>Zum Merken</h2>${r.wrong.map(w => `<div class="row ex"><p class="it grow">${esc(w)}</p>${sayBtn(w, 'sm')}</div>`).join('')}</section>` : ''}
      ${r.opts.cover && unitById(r.opts.cover) ? (c => `<section class="card"><h2>${c.open.length ? `${c.done} von ${c.all} Inhalten der Lektion geschafft` : '🏅 Alles aus dieser Lektion geübt'}</h2>${bar(c.pct)}<p class="muted">${c.open.length ? 'Die nächste Runde macht genau hier weiter.' : 'Die nächste Runde beginnt mit neuen Aufgaben von vorn.'}</p></section>`)(coverStat(p, unitById(r.opts.cover))) : ''}
      ${r.rated ? '<p class="card">Danke, das merke ich mir für das nächste Mal.</p>' : `<section class="card"><h2>Wie war es?</h2><div class="seg">${[['0.4', 'Zu leicht'], ['0', 'Genau richtig'], ['-0.4', 'Zu schwer']].map(([v, l]) => `<button data-act="rate" data-v="${v}">${l}</button>`).join('')}</div></section>`}
      <button class="btn primary huge" data-act="go" data-to="home">Fertig für heute</button>
      <button class="btn ghost" data-act="again">Noch eine Runde</button>
    </main>`;
  },
};

// ---------- Lerneinheit ----------
function startSession(title, list, opts = {}) {
  if (!list.length) { toast('Dafür gibt es noch nicht genug Wörter. Lernen Sie zuerst ein paar Wörter unter „Heute“.'); return; }
  S = { title, list, i: 0, right: 0, total: 0, xp: 0, wrong: [], parts: { w: [0, 0], g: [0, 0], s: [0, 0] }, opts, startLevel: profile().level };
  resetAnswer(); keep();
  go('session');
}

// Merkt sich die laufende Übung, damit man nach einer Unterbrechung an derselben Stelle weitermachen kann.
function keep() { const p = profile(); if (p) { p.resume = S && S.i < S.list.length ? { at: Date.now(), S: { ...S, listening: false, phase: S.phase === 'wait' ? 'ask' : S.phase } } : null; save(); } }

function train(cfg, title) {
  const p = profile(), list = buildTraining(p, cfg);
  if (!list.length) { toast('Dafür gibt es noch nicht genug Material. Bitte ein anderes Thema wählen.'); return; }
  startSession(title || (cfg.focus === 'auto' ? 'Tagesübung' : cfgText(p, cfg)), list, { cfg });
}

// Übt eine eigene Lektion der Reihe nach. min 0 bedeutet: alles, was noch offen ist.
function trainCover(id, min) {
  const p = profile(), u = unitById(id);
  if (!u) return;
  if (!coverStat(p, u).open.length) p.cover[id] = [];   // alles geschafft, neue Runde
  startSession(u.title, buildCover(p, u, min), { cover: id, min });
}

function resetAnswer() {
  stopVoice(true);
  S.t0 = Date.now();
  Object.assign(S, { phase: 'ask', sel: null, text: '', placed: [], fb: null, heard: '', voice: 'idle', spokenText: false, showDe: false, tip: false, m: { left: null, done: [], miss: false, bad: null } });
  const ex = S.list[S.i];
  if (ex?.k === 'match') S.m.right = shuffle(ex.pairs.map((_, i) => i));
  S.spoken = false;
  prepare(S.list.slice(S.i, S.i + 3).flatMap(textsOf));
}
// Was in dieser Aufgabe vorgelesen werden kann.
const textsOf = ex => [ex.w?.it, ex.audio, ex.say, ex.sayAfter, ex.k === 'speak' || ex.k === 'tf' ? ex.it : '', ex.k === 'free' ? ex.q : '', ex.k === 'type' ? ex.ans : ''];

function autoSpeak() {
  const ex = S?.list[S.i];
  if (!ex || S.phase !== 'ask' || S.spoken) return;
  S.spoken = true;
  const t = ex.k === 'card' ? ex.w.it : ex.k === 'listen' ? ex.audio : ex.k === 'mc' && ex.big && ex.say ? ex.say : ex.k === 'speak' ? ex.it : ex.k === 'free' ? ex.q : '';
  if (t) setTimeout(() => speak(t), 250);
}

function sessionView(p) {
  const ex = S.list[S.i], done = Math.round(100 * S.i / (S.opts.place ? PLACE_LEN : S.list.length));
  const opts = (list) => `<div class="opts">${list.map((o, i) => {
    let c = S.sel === i ? 'sel' : '';
    if (S.phase === 'fb') c = i === ex.ans || o === ex.ans ? 'good' : S.sel === i ? 'bad' : '';
    return `<button class="opt ${c}" data-act="sel" data-i="${i}" ${S.phase === 'fb' ? 'disabled' : ''}>${esc(o)}</button>`;
  }).join('')}</div>`;
  const input = (ph) => `<input id="answer" class="answer" type="text" lang="it" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${ph}" value="${esc(S.text)}" data-in="text" ${S.phase === 'fb' ? 'disabled' : ''}>
    <div class="accents">${['à', 'è', 'é', 'ì', 'ò', 'ù'].map(a => `<button data-act="accent" data-c="${a}" ${S.phase === 'fb' ? 'disabled' : ''}>${a}</button>`).join('')}</div>`;
  let body = '', canCheck = false, footer = null;

  if (ex.k === 'card') {
    const w = ex.w;
    body = `<p class="task">Neues Wort</p><div class="flash"><div class="femoji">${esc(w.emoji || '🇮🇹')}</div><div class="row centerrow"><h2 class="it xl">${esc(w.it)}</h2>${sayBtn(w.it)}</div><p class="de">${esc(w.de)}</p>
      ${w.ex_it ? `<div class="example"><div class="row"><p class="it grow">${esc(w.ex_it)}</p>${sayBtn(w.ex_it, 'sm')}</div><p class="muted">${esc(w.ex_de)}</p></div>` : ''}</div>`;
    footer = `<button class="btn primary huge" data-act="next">Verstanden, weiter</button>`;
  } else if (ex.k === 'read') {
    body = `<p class="task">Lesen und zuhören</p><div class="flash left"><h2>${esc(ex.title)}</h2><p class="it story">${esc(ex.it)}</p>
      <div class="row"><button class="btn ghost" data-act="say" data-text="${esc(ex.it)}">🔊 Vorlesen</button><button class="btn ghost" data-act="saySlow" data-text="${esc(ex.it)}">🐢 Langsam</button></div>
      ${S.showDe ? `<p class="muted">${esc(ex.de)}</p>` : `<button class="btn ghost" data-act="showDe">Übersetzung zeigen</button>`}</div>`;
    footer = `<button class="btn primary huge" data-act="next">Weiter${S.list[S.i + 1] ? ' zu den Fragen' : ''}</button>`;
  } else if (ex.k === 'rule') {
    body = `<p class="task">So funktioniert es</p><h1>${esc(ex.t.title)}</h1>${ruleBox(ex.t)}`;
    footer = `<button class="btn primary huge" data-act="next">Verstanden, weiter</button>`;
  } else if (ex.k === 'tf') {
    body = `<p class="task">Ist dieser Satz richtig?</p><div class="prompt col"><div class="row centerrow"><h2 class="it">${esc(ex.it)}</h2>${sayBtn(ex.it, 'sm')}</div><p class="muted">Gemeint ist: ${esc(ex.de)}</p></div>${opts(ex.opts)}`;
    canCheck = S.sel !== null;
  } else if (ex.k === 'mc') {
    body = `<p class="task">${esc(ex.sub || 'Wählen Sie die richtige Antwort')}</p>
      <div class="prompt">${ex.emoji ? `<span class="pemoji">${esc(ex.emoji)}</span>` : ''}<h2 class="${ex.big ? 'it xl' : ''}">${esc(ex.q)}</h2>${ex.say ? sayBtn(ex.say) : ''}</div>${opts(ex.opts)}`;
    canCheck = S.sel !== null;
  } else if (ex.k === 'listen') {
    body = `<p class="task">Was hören Sie?</p><div class="prompt col"><button class="say giant" data-act="say" data-text="${esc(ex.audio)}" aria-label="Noch einmal anhören">🔊</button><button class="btn ghost slim" data-act="saySlow" data-text="${esc(ex.audio)}">🐢 Langsam anhören</button>${S.phase === 'fb' ? `<h2 class="it">${esc(ex.reveal)}</h2>` : ''}</div>${opts(ex.opts)}`;
    canCheck = S.sel !== null;
  } else if (ex.k === 'cloze') {
    const fill = S.phase === 'fb' ? ex.ans : ex.opts ? (S.sel !== null ? ex.opts[S.sel] : '') : S.text;
    const [a, b] = ex.sent.split('___');
    body = `<p class="task">${esc(ex.title || 'Was passt in die Lücke?')}</p><div class="prompt col"><h2 class="it">${esc(a)}<span class="gap ${S.phase === 'fb' ? 'filled' : ''}">${esc(fill) || '&nbsp;'}</span>${esc(b || '')}</h2>${ex.de ? `<p class="muted">${esc(ex.de)}</p>` : ''}${ex.base && !ex.opts ? `<p class="base">Grundform: <b>${esc(ex.base)}</b></p>` : ''}</div>${ex.opts ? opts(ex.opts) : input('Fehlendes Wort')}`;
    canCheck = ex.opts ? S.sel !== null : S.text.trim() !== '';
  } else if (ex.k === 'order') {
    const used = new Set(S.placed);
    body = `<p class="task">${ex.join === '' ? 'Legen Sie das Wort aus den Buchstaben' : 'Bilden Sie den Satz auf Italienisch'}</p><div class="prompt">${ex.emoji ? `<span class="pemoji">${esc(ex.emoji)}</span>` : ''}<h2>${esc(ex.de)}</h2></div>
      <div class="line" aria-label="Ihr Satz">${S.placed.map((bi, pos) => `<button class="tok" data-act="unplace" data-pos="${pos}" ${S.phase === 'fb' ? 'disabled' : ''}>${esc(ex.bank[bi])}</button>`).join('') || `<span class="muted">Tippen Sie unten auf die ${ex.join === '' ? 'Buchstaben' : 'Wörter'}</span>`}</div>
      <div class="bank">${ex.bank.map((t, bi) => `<button class="tok ${used.has(bi) ? 'used' : ''}" data-act="place" data-i="${bi}" ${used.has(bi) || S.phase === 'fb' ? 'disabled' : ''}>${esc(t)}</button>`).join('')}</div>`;
    canCheck = S.placed.length > 0;
  } else if (ex.k === 'type') {
    body = `<p class="task">Schreiben Sie auf Italienisch</p><div class="prompt">${ex.emoji ? `<span class="pemoji">${esc(ex.emoji)}</span>` : ''}<h2>${esc(ex.de)}</h2></div>${input(ex.hint ? `Beginnt mit „${esc(ex.hint)}“` : 'Ihre Antwort')}`;
    canCheck = S.text.trim() !== '';
  } else if (ex.k === 'match') {
    const cell = (side, idx, text) => {
      const done = S.m.done.includes(idx), sel = side === 'l' && S.m.left === idx, bad = S.m.bad && S.m.bad[side] === idx;
      return `<button class="opt ${done ? 'good' : ''} ${sel ? 'sel' : ''} ${bad ? 'bad' : ''}" data-act="match" data-side="${side}" data-i="${idx}" ${done ? 'disabled' : ''}>${esc(text)}</button>`;
    };
    body = `<p class="task">Was gehört zusammen? Erst links, dann rechts antippen.</p><div class="matchgrid"><div>${ex.pairs.map((pr, i) => cell('l', i, pr[0])).join('')}</div><div>${S.m.right.map(i => cell('r', i, ex.pairs[i][1])).join('')}</div></div>`;
    footer = S.phase === 'fb' ? null : '';
  } else if (ex.k === 'speak') {
    body = `<p class="task">Sprechen Sie laut nach</p><div class="prompt col"><div class="row centerrow"><h2 class="it">${esc(ex.it)}</h2>${sayBtn(ex.it)}</div><p class="muted">${esc(ex.de)}</p>
      ${voiceMode() ? `<button class="mic ${S.voice === 'listen' ? 'on' : ''}" data-act="mic" aria-label="${S.voice === 'listen' ? 'Aufnahme beenden' : 'Aufnahme starten'}" ${S.voice === 'work' ? 'disabled' : ''}>${ic(S.voice === 'listen' ? 'stop' : 'mic')}</button><p class="muted" role="status">${S.voice === 'listen' ? 'Ich höre zu … Tippen Sie noch einmal, wenn Sie fertig sind.' : S.voice === 'work' ? 'Einen Moment …' : S.heard ? 'Verstanden: „' + esc(S.heard) + '“' : 'Auf das Mikrofon tippen und sprechen'}</p>` : '<p class="muted">Hören Sie zu und sprechen Sie den Satz zwei- bis dreimal laut nach.</p>'}</div>`;
    footer = S.phase === 'fb' ? null : `<button class="btn primary huge" data-act="spoke">Ich habe es laut gesprochen</button>`;
  }

  if (ex.k === 'free' || ex.k === 'produce') {
    const off = S.phase !== 'ask', L = S.voice === 'listen', w = S.voice === 'work';
    body = `${ex.k === 'free'
      ? (ex.any ? '<p class="task">Schreiben oder sagen Sie einen beliebigen Satz auf Italienisch</p>' : `<p class="task">Antworten Sie mit einem ganzen Satz</p><div class="prompt col"><div class="row centerrow"><span class="pemoji">${ex.emoji}</span><h2 class="it">${esc(ex.q)}</h2>${sayBtn(ex.q, 'sm')}</div><p class="muted">${esc(ex.de)}</p></div>`)
      : `<p class="task">${ex.again ? 'Noch einmal, jetzt mit der Verbesserung' : 'Sagen oder schreiben Sie das auf Italienisch'}</p><div class="prompt"><h2>${esc(ex.de)}</h2></div>`}
      ${voiceMode() ? `<button class="micbar ${L ? 'on' : ''}" data-act="mic" ${off || w ? 'disabled' : ''}>${ic(L ? 'stop' : 'mic')}<span>${L ? 'Fertig gesprochen' : w ? 'Ich schreibe mit …' : S.text ? 'Noch einmal sprechen' : 'Satz sprechen'}</span></button>` : ''}
      <label class="muted" for="answer">${L ? 'Ich höre zu …' : S.spokenText ? 'Das habe ich verstanden. Sie können es noch ändern.' : voiceMode() ? 'oder schreiben' : 'Ihr Satz'}</label>
      <textarea id="answer" class="answer long" rows="2" maxlength="300" lang="it" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="Ihr Satz auf Italienisch" data-in="text" ${off ? 'disabled' : ''}>${esc(S.text)}</textarea>
      <div class="accents">${['à', 'è', 'é', 'ì', 'ò', 'ù'].map(a => `<button data-act="accent" data-c="${a}" ${off ? 'disabled' : ''}>${a}</button>`).join('')}</div>
      ${off ? '' : voiceHelp()}`;
    canCheck = S.text.trim() !== '' && S.voice === 'idle';
    if (S.phase === 'wait') footer = '<button class="btn primary huge" disabled>Ich lese Ihren Satz …</button>';
  }

  if (S.opts.place && S.phase === 'ask') footer = `<button class="btn ghost" data-act="dunno">Das weiß ich nicht</button><button class="btn primary huge" data-act="check" ${canCheck ? '' : 'disabled'}>Prüfen</button>`;
  const tip = S.phase === 'ask' && ex.tip ? (S.tip ? `<p class="tipbox">💡 ${esc(ex.tip)}</p>` : '<button class="btn ghost slim tipbtn" data-act="tip">💡 Tipp zeigen</button>') : '';
  if (footer === null) {
    footer = S.phase === 'fb' ? '' : `<button class="btn primary huge" data-act="check" ${canCheck ? '' : 'disabled'}>Prüfen</button>`;
  }
  const fb = S.fb;
  const panel = S.phase === 'fb' && fb ? `<div class="feedback ${fb.ok ? 'ok' : 'no'}" role="status" aria-live="polite">
      <h2>${fb.title || (fb.ok ? '✓ ' + pick(PRAISE) : pick(COMFORT))}</h2>
      ${fb.fix ? fixBox(fb.fix) : fb.ok ? '' : `<p>Richtig ist: <b class="it">${esc(fb.correct)}</b></p>`}
      ${fb.note ? `<p>${esc(fb.note)}</p>` : ''}${fb.ok && fb.correct && fb.showCorrect ? `<p class="it">${esc(fb.correct)}</p>` : ''}
      ${fb.explain ? `<p>${esc(fb.explain)}</p>` : ''}
      ${fb.ai ? `<p class="aiexp">💡 ${esc(fb.ai)}</p>` : ''}
      <div class="row">${fb.say ? sayBtn(fb.say) : ''}${!fb.ok && aiReady() && !fb.ai && !fb.fix ? `<button class="btn ghost slim" data-act="why">💡 Warum?</button>` : ''}<button class="btn primary grow" data-act="next">Weiter</button></div>
    </div>` : '';

  return `<main class="page session">
    <header class="shead"><button class="close" data-act="quit" aria-label="Lerneinheit beenden">✕</button><div class="pbar" role="progressbar" aria-valuenow="${done}" aria-valuemin="0" aria-valuemax="100"><i style="width:${done}%"></i></div><span class="muted">${S.i + 1} von ${S.opts.place ? PLACE_LEN : S.list.length}</span></header>
    <section class="exercise">${body}${tip}</section>
    <footer class="sfoot">${footer}</footer>${panel}
  </main>`;
}

// Der eigene Satz und die Verbesserung untereinander, Abweichungen sind hervorgehoben.
function fixBox(f) {
  const line = (s, bad, tag) => pieces(s, bad).map(([t, b]) => (b ? `<${tag}>${esc(t)}</${tag}>` : esc(t))).join('');
  return `${f.ok ? `<p class="it fixline">${esc(f.fixed)}</p>` : `<p class="fixline"><small>Ihr Satz</small><span class="it">${line(f.given, f.gBad, 'del')}</span></p><p class="fixline"><small>${f.by === 'model' ? 'Unser Vorschlag' : 'Besser so'}</small><span class="it">${line(f.fixed, f.tBad, 'mark')}</span></p>`}
    ${f.de ? `<p class="muted">${esc(f.de)}</p>` : ''}${f.notes.length ? `<ul>${f.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    ${f.also ? `<p>Man kann auch sagen: <span class="it">${esc(f.also)}</span></p>` : ''}
    ${f.by === 'rules' ? '<p class="muted small">Ohne KI prüft die App nur häufige Fehler wie Artikel, Verbformen und Akzente.</p>' : ''}
    ${f.by === 'model' && !f.ok ? '<p class="muted small">Ohne KI vergleicht die App mit einem Mustersatz. Andere Sätze können auch richtig sein.</p><button class="btn ghost slim" data-act="acceptOwn">Mein Satz passt auch</button>' : ''}`;
}

// Hilfe zum Sprechen. Das Diktat der Handytastatur geht immer, auch ohne Internetdienst in der App.
function voiceHelp() {
  const rec = voiceMode() === 'rec' ? '<p class="muted small">Ihre Aufnahme wird zum Aufschreiben an Google gesendet und in der App nicht gespeichert.</p>' : '';
  return rec + (isIOS || !voiceMode() ? `<details class="help"><summary>${voiceMode() ? 'Mit der Tastatur diktieren' : 'Lieber sprechen? So geht es'}</summary>${isIOS
    ? '<ol class="steps"><li>Einmalig: Einstellungen, Allgemein, Tastatur, Tastaturen, „Tastatur hinzufügen“, dann „Italienisch“ wählen. Dort auch „Diktierfunktion aktivieren“ einschalten.</li><li>Hier in das Feld tippen und mit der Weltkugel zur italienischen Tastatur wechseln.</li><li>Auf das Mikrofon der Tastatur tippen und den Satz sprechen.</li></ol>'
    : '<p>Tippen Sie in das Feld und danach auf das Mikrofon Ihrer Handytastatur. Die Tastatur muss auf Italienisch eingestellt sein. In dieser Ansicht steht das Mikrofon der App nicht zur Verfügung.</p>'}</details>` : '');
}

function taskText(ex) {
  if (ex.k === 'mc') return ex.q; if (ex.k === 'tf') return 'Ist der Satz richtig? ' + ex.it; if (ex.k === 'listen') return 'Hörverstehen: ' + ex.audio;
  if (ex.k === 'cloze') return ex.sent + (ex.de ? ' (' + ex.de + ')' : ''); if (ex.k === 'order' || ex.k === 'type') return 'Übersetze: ' + ex.de;
  return ex.it || '';
}

function settle(ok, { correct = '', given = '', note = '', showCorrect = false, fix = null, title = '' } = {}) {
  const p = profile(), ex = S.list[S.i];
  S.phase = 'fb';
  S.fb = { ok, correct, given, note, showCorrect, explain: ex.explain || '', say: ex.say || ex.sayAfter || ex.reveal || (ex.k === 'type' ? ex.ans : ''), task: taskText(ex), fix, title };
  if (fix) S.fb.say = fix.fixed;
  if (!ex.retry) { S.total++; if (ok) S.right++; const q = (S.parts[ex.part || 'w'] ||= [0, 0]); q[1]++; if (ok) q[0]++; }
  p.answers++; if (ok) p.correct++;
  S.xp += ok ? (ex.retry || S.tip ? 5 : 10) : 2;
  if (!S.opts.place) (ex.items || []).forEach(id => grade(p, id, ok));
  if (ex.xid) p.done[ex.xid] = (p.done[ex.xid] || 0) + 1;
  if (ok && ex.ck && S.opts.cover) markCover(p, S.opts.cover, ex.ck);
  if (S.opts.place) { S.est = Math.max(1, Math.min(5, S.est + placeStep(ok, S.i))); S.used.push(ex.items[0]); }
  else if (p.auto && ex.k !== 'free') p.level = Math.max(1, Math.min(5, p.level + (ok ? 0.05 : -0.12)));
  if (!ok) {
    if (correct && !S.wrong.includes(correct)) S.wrong.push(correct);
    // Ein verbesserter freier Satz kommt am Ende noch einmal als eigene kleine Aufgabe.
    if (ex.k === 'free') { if (fix?.de && !ex.any) S.list.push({ k: 'produce', part: 's', de: fix.de, ans: fix.fixed, say: fix.fixed, items: [], retry: true, again: true, tip: fix.fixed }); }
    else if (!ex.retry && !S.opts.place) S.list.push({ ...ex, retry: true });
  }
  ding(ok); keep(); render();
  const say = S.fb.say;
  if (say && ex.k !== 'listen') setTimeout(() => { if (S && S.list[S.i] === ex) speak(say); }, 350);
}

// Prüft einen ganzen Satz. Mit KI-Zugang entscheidet die KI, sonst der Vergleich oder die Regeln auf dem Gerät.
async function checkSentence(ex) {
  const cur = S, given = S.text.replace(/\s+/g, ' ').trim(), spoken = S.spokenText, p = profile();
  const done = f => {
    if (ex.k === 'free' || !f.ok) { p.sentences.unshift({ at: Date.now(), q: ex.q || (ex.k === 'produce' ? ex.de : ''), given, fixed: f.fixed, ok: f.ok, notes: f.notes }); p.sentences = p.sentences.slice(0, 60); }
    const d = f.ok ? { gBad: [], tBad: [] } : compare(given, f.fixed);
    settle(f.ok, { correct: f.fixed, given, fix: { given, also: '', de: '', ...f, gBad: d.gBad, tBad: d.tBad }, title: !f.ok ? 'Fast! So klingt es besser' : f.by === 'rules' ? '✓ Keine häufigen Fehler gefunden' : '' });
  };
  const own = ex.k === 'produce' ? compare(given, ex.ans, { spoken }) : null;
  if (own?.perfect) return done({ ok: true, fixed: own.target, notes: [], by: 'model' });
  if (aiReady() && navigator.onLine !== false) {
    S.phase = 'wait'; keep(); render();
    try {
      const r = await correctSentence({ text: given, question: ex.q, meaning: ex.k === 'produce' ? ex.de : '', level: p.level, spoken });
      if (S !== cur || S.list[S.i] !== ex || S.phase !== 'wait') return;
      return done({ ...r, de: ex.k === 'produce' && !ex.again ? '' : r.de, by: 'ai' });
    } catch (e) {
      if (S !== cur || S.list[S.i] !== ex || S.phase !== 'wait') return;
      if (e.retry) { S.phase = 'ask'; render(); toast(e.message, 6000); return; }
      toast('Die KI ist gerade nicht erreichbar. Ich prüfe auf dem Gerät.', 4000);
    }
  }
  if (own) return done({ ok: own.ok, fixed: own.target, notes: own.notes, by: 'model' });
  const r = localCheck(given);
  done({ ok: r.ok, fixed: r.fixed, notes: [...r.notes, ...r.hints], by: 'rules' });
}

function check() {
  const ex = S.list[S.i];
  if (S.phase !== 'ask') return;
  if (ex.k === 'free' || ex.k === 'produce') { if (S.voice === 'idle' && S.text.trim()) checkSentence(ex); return; }
  if (ex.k === 'tf') settle(S.sel === ex.ans, { correct: ex.full, given: ex.opts[S.sel], showCorrect: ex.ans === 1 });
  else if (ex.k === 'mc' || ex.k === 'listen') settle(S.sel === ex.ans, { correct: ex.opts[ex.ans], given: ex.opts[S.sel] });
  else if (ex.k === 'cloze') {
    const full = ex.full || ex.sent.replace('___', ex.ans);
    if (ex.opts) settle(ex.opts[S.sel] === ex.ans, { correct: full, given: ex.opts[S.sel] });
    else { const r = checkTyped(S.text, ex.ans); settle(r.ok, { correct: full, given: S.text, note: r.note, showCorrect: !!r.note }); }
  } else if (ex.k === 'order') {
    const sep = ex.join ?? ' ', given = S.placed.map(i => ex.bank[i]).join(sep), correct = ex.tokens.join(sep);
    settle(given === correct, { correct, given });
  } else if (ex.k === 'type') { const r = checkTyped(S.text, ex.ans); settle(r.ok, { correct: ex.ans, given: S.text, note: r.note, showCorrect: !!r.note }); }
}

function next() {
  hush();
  const old = S.list[S.i];
  if (S.opts.cover && old?.ck && (old.k === 'rule' || old.k === 'read')) markCover(profile(), S.opts.cover, old.ck);
  const p = profile(), sec = (Date.now() - S.t0) / 1000;
  if (sec > 2) p.pace = p.pace * 0.93 + Math.min(80, sec) * 0.07;   // eigenes Tempo, damit die Minutenangabe stimmt
  S.i++;
  if (S.opts.place && S.i < PLACE_LEN) S.list.push(placeExercise(S.est, S.used));
  if (S.i >= S.list.length) return finish();
  resetAnswer(); keep(); render(); window.scrollTo(0, 0);
}

function awardBadges(p) {
  const s = stats(p), fresh = BADGES.filter(b => !p.badges.includes(b.id) && b.test(p, s));
  fresh.forEach(b => p.badges.push(b.id));
  return fresh;
}

function finish() {
  const p = profile(), acc = S.total ? S.right / S.total : 1;
  p.resume = null;
  if (S.opts.place) { p.level = Math.max(1, Math.min(4.8, S.est)); p.placed = true; p.auto = true; touchDay(p, S.xp); save(); S = null; go('placed'); return; }
  S.list.filter(e => e.k === 'read').forEach(e => { p.read[e.title] = (p.read[e.title] || 0) + 1; });
  const xp = S.xp + 10;
  p.sessions++;
  if (S.total >= 4 && S.right === S.total) p.perfect++;
  if (p.auto && S.total >= 4) p.level = Math.max(1, Math.min(5, p.level + (acc >= 0.9 ? 0.15 : acc < 0.6 ? -0.2 : 0)));
  touchDay(p, xp);
  const a = Math.round(S.startLevel), b = Math.round(p.level);
  const levelMsg = b > a ? `📈 Sie werden besser! Die Aufgaben werden jetzt etwas anspruchsvoller (Stufe ${b}: ${LEVELS[b - 1].name}).`
    : b < a ? `🌿 Wir gehen einen Schritt zurück und festigen die Grundlagen (Stufe ${b}: ${LEVELS[b - 1].name}). Das ist völlig in Ordnung.` : '';
  lastSummary = { xp, right: S.right, total: S.total, wrong: S.wrong.slice(0, 6), badges: awardBadges(p), levelMsg, opts: S.opts, parts: [['Wörter', ...S.parts.w], ['Grammatik', ...S.parts.g], ['Eigene Sätze', ...(S.parts.s || [0, 0])]].filter(x => x[2]) };
  save(); S = null; go('summary');
}

function launch(mode, unitId) {
  const p = profile();
  const titles = { mix: 'Lernen', review: 'Wiederholen', listen: 'Hör-Training', order: 'Satzbau', speak: 'Aussprache', verbs: 'Verb-Trainer' };
  startSession(titles[mode], buildSession(p, { mode, unitIds: unitId ? [unitId] : null }), { mode, unitId });
}

function wizardNext() {
  const steps = stepsOf(view.cfg), i = steps.indexOf(view.step), c = view.cfg;
  // Beim Ändern eines einzelnen Punktes geht es zurück zur Übersicht, außer der neue Inhalt braucht noch eine Themenwahl.
  const follow = view.step === 'focus' && ['topics', 'units'].includes(steps[i + 1]) || view.step === 'topics' && steps[i + 1] === 'units';
  if (view.edit && !follow || i === steps.length - 1) go('plan', { cfg: c });
  else go('wizard', { cfg: c, step: steps[i + 1], edit: view.edit });
}

// ---------- Fotos ----------
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const max = 1568, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Dieses Bild konnte nicht gelesen werden.')); };
    img.src = url;
  });
}

async function addPhotos(files) {
  for (const f of files) {
    if (photos.length >= 6) { toast('Bitte höchstens 6 Fotos auf einmal.'); break; }
    try { photos.push(await shrink(f)); } catch (e) { toast(e.message); }
  }
  render();
}

async function analyse(again) {
  const note = typeof again === 'string' ? again : document.getElementById('note')?.value || '';
  busy(['Ich schaue mir die Fotos an …'], `Ich erfasse den ganzen Inhalt. Das dauert meistens ${photos.length > 2 ? 'ein bis zwei Minuten' : 'etwa eine Minute'}. Bitte die App geöffnet lassen.`);
  try {
    const raw = await analysePhotos(photos, note, profile().level, m => { const el = document.getElementById('busy-msg'); if (el) el.textContent = m; }), unit = toUnit(raw);
    if (!unit.vocab.length && !unit.pool.length) throw new Error('Auf den Fotos war nichts Italienisches zu erkennen. Bitte bei gutem Licht noch einmal fotografieren.');
    state.units.unshift(unit); photos = [];
    awardBadges(profile()); save();
    go('unit', { id: unit.id });
    toast(raw.partial ? 'Die neue Lektion ist fertig. Nur die Geschichte fehlt, sie lässt sich über „Neue Aufgaben erzeugen“ ergänzen.' : 'Die neue Lektion ist fertig. Buono studio!', raw.partial ? 7000 : 3200);
  } catch (e) {
    unbusy();
    if (e.cancelled) return;
    if (await confirmBox((e.message || 'Das hat leider nicht geklappt.') + ' Ihre Fotos sind noch da.', 'Noch einmal versuchen')) return await analyse(note);
  } finally { unbusy(); }
}

async function more(id) {
  const u = unitById(id), p = profile();
  if (!aiReady()) { go('pasteMore', { id }); return; }
  busy(['Ich denke mir neue Aufgaben aus …', 'Ich suche eine neue Alltagssituation …', 'Ich schreibe eine neue Geschichte …', 'Gleich fertig …']);
  try {
    const r = mergeMore(u, await moreExercises(u, p.level, weakOf(u, p)));
    save(); render();
    toast(`Neu: ${r.exercises} Aufgaben${r.words ? ', ' + r.words + ' Wörter' : ''}${r.story ? ' und eine Geschichte' : ''}.`, 5000);
  } catch (e) { if (!e.cancelled) toast(e.message || 'Das hat leider nicht geklappt.', 6000); }
  finally { unbusy(); }
}

// ---------- Memory ----------
function newMemory() {
  const p = profile();
  const known = collectWords(null).filter(w => p.items[w.id] && w.it.length < 22 && w.de.length < 22);
  const pool = known.length >= 6 ? known : collectWords(null).filter(w => w.it.length < 22 && w.de.length < 22);
  const words = shuffle(pool).slice(0, 6);
  M = { moves: 0, open: [], found: new Set(), lock: false, cards: shuffle(words.flatMap((w, i) => [{ pair: i, text: w.it, lang: 'mit' }, { pair: i, text: w.de, lang: 'mde' }])) };
  go('memory');
}

function flip(i) {
  const c = M.cards[i];
  if (M.lock || M.open.includes(i) || M.found.has(c.pair)) return;
  M.open.push(i);
  if (c.lang === 'mit') speak(c.text);
  if (M.open.length === 2) {
    M.moves++;
    const [a, b] = M.open.map(x => M.cards[x]);
    if (a.pair === b.pair) {
      M.found.add(a.pair); M.open = []; ding(true);
      if (M.found.size === M.cards.length / 2) { const p = profile(); p.memory++; touchDay(p, 20); awardBadges(p); save(); }
    } else { M.lock = true; setTimeout(() => { M.open = []; M.lock = false; if (view.name === 'memory') render(); }, 1400); }
  }
  render();
}

// ---------- Aktionen ----------
const actions = {
  cancelBusy: () => cancelAI(),
  go: el => go(el.dataset.to),
  say: el => speak(el.dataset.text),
  // Das Abspielen geschieht direkt beim Antippen, sonst lässt iOS keinen Ton zu.
  soundPlay: el => {
    const step = +el.dataset.step, path = speechPaths()[step], log = view.log || [];
    if (view.played) log.push(`${ttsInfo.path}: ${ttsInfo.voice}, ${ttsInfo.result}`);
    else if (navigator.audioSession) log.push('Tonmodus ' + navigator.audioSession.type);
    if (path) say('Buongiorno! Come sta oggi?', { path, rate: profile()?.prefs.rate || 0.85 }); else log.push(navigator.userAgent.replace(/^.*?\(/, '('));
    view = { name: 'sound', step, played: !!path, log: step ? log : [] }; render();
  },
  soundYes: () => { choosePath(speechPaths()[view.step]); go('settings'); toast('Gut. Die App spricht ab jetzt auf diesem Weg.'); },
  saySlow: el => speak(el.dataset.text, true),
  pickAvatar: el => { const n = document.getElementById('pname').value; view.av = +el.dataset.i; render(); document.getElementById('pname').value = n; },
  addProfile: () => {
    const name = document.getElementById('pname').value.trim();
    if (!name) { toast('Bitte einen Vornamen eintragen.'); return; }
    const p = newProfile(name, AVATARS[view.av || 0]);
    state.profiles.push(p); state.current = p.id; save(); go('place');
  },
  pickProfile: el => { state.current = el.dataset.id; save(); go('home'); },
  start: el => launch(el.dataset.mode, el.dataset.unit),
  again: () => { const o = lastSummary.opts; if (o.any) actions.freeOne(); else if (o.cover) trainCover(o.cover, o.min || profile().prefs.min); else if (o.cfg) train(o.cfg); else if (o.mode) launch(o.mode, o.unitId); else go('home'); },
  // Tagesempfehlung und Trainingsassistent
  startToday: () => { const p = profile(), rec = recommend(p); train(rec.cfg, rec.title); },
  quickMin: el => { profile().prefs.min = +el.dataset.m; save(); render(); },
  resume: () => { const p = profile(); if (!p.resume) return; S = p.resume.S; S.t0 = Date.now(); S.spoken = false; S.voice = 'idle'; go('session'); },
  wizard: () => go('wizard', { cfg: freshCfg(profile()), step: 'min', edit: false }),
  wSet: el => {
    const c = view.cfg, k = el.dataset.k, v = k === 'min' || k === 'diff' ? +el.dataset.v : el.dataset.v;
    c[k] = v;
    if (!playsFor(profile(), c).some(x => x[0] === c.play)) c.play = 'mix';
    wizardNext();
  },
  wToggle: el => { const l = view.cfg[el.dataset.k], v = el.dataset.v, i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else if (l.length >= 3) { toast('Bitte höchstens drei Themen auswählen.'); return; } else l.push(v); render(); },
  wAuto: el => { view.cfg[el.dataset.k] = []; wizardNext(); },
  wNext: () => wizardNext(),
  wBack: () => { const st = stepsOf(view.cfg), i = st.indexOf(view.step); if (view.edit) go('plan', { cfg: view.cfg }); else if (i > 0) go('wizard', { ...view, step: st[i - 1] }); else go('home'); },
  wEdit: el => go('wizard', { cfg: view.cfg, step: el.dataset.step, edit: true }),
  startPlan: () => train(view.cfg),
  savePreset: () => { const p = profile(); p.presets.unshift({ cfg: JSON.parse(JSON.stringify(view.cfg)) }); p.presets = p.presets.slice(0, 5); save(); render(); toast('Gemerkt. Sie finden es unter „Üben“.'); },
  startPreset: el => train(profile().presets[+el.dataset.i].cfg),
  delPreset: async el => { if (await confirmBox('Dieses Lieblingstraining entfernen?', 'Entfernen')) { profile().presets.splice(+el.dataset.i, 1); save(); render(); } },
  quickPlay: el => train({ ...freshCfg(profile()), min: 5, focus: 'words', play: el.dataset.play }, labelOf(PLAYS, el.dataset.play)[2]),
  quickSentences: () => train({ ...freshCfg(profile()), min: 5, focus: 'both', topics: [nextTopic(profile()).id], units: [nextUnit(profile()).id], play: 'sentences' }, 'Ganze Sätze'),
  freeOne: () => startSession('Meinen Satz prüfen', [anyTask()], { any: true }),
  delMine: el => { profile().sentences.splice(+el.dataset.i, 1); save(); render(); },
  shareMine: async () => {
    const text = 'Meine italienischen Sätze\n\n' + profile().sentences.slice(0, 20).map(x => (x.ok ? x.fixed : `Mein Satz: ${x.given}\nVerbessert: ${x.fixed}`) + (x.notes.length ? '\n' + x.notes.map(n => '• ' + n).join('\n') : '')).join('\n\n');
    try { if (navigator.share && !window.claude) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Kopiert. Sie können die Sätze jetzt in eine Nachricht einfügen.'); } }
    catch (e) { if (e.name !== 'AbortError') toast('Teilen ist hier leider nicht möglich.'); }
  },
  acceptOwn: () => {
    const ex = S.list[S.i], p = profile(), f = S.fb;
    if (!f?.fix || f.ok) return;
    if (!ex.retry) { S.right++; S.parts[ex.part || 'w'][0]++; }
    p.correct++; S.xp += 5; (ex.items || []).forEach(id => grade(p, id, true));
    const last = S.list[S.list.length - 1]; if (last !== ex && last.retry && last.ans === ex.ans) S.list.pop();
    S.wrong = S.wrong.filter(x => x !== f.correct);
    if (p.sentences[0]?.given === f.fix.given) p.sentences.shift();
    f.ok = true; f.title = '✓ Gut, dann zählt Ihr Satz'; f.fix = { ...f.fix, by: 'own', gBad: [], tBad: [], notes: [] }; keep(); render();
  },
  startHard: () => train({ ...freshCfg(profile()), focus: 'hard' }),
  openTopic: el => go('topic', { id: el.dataset.id }),
  startTopic: el => train({ ...freshCfg(profile()), focus: 'grammar', topics: [el.dataset.id] }),
  planTopic: el => go('plan', { cfg: { ...freshCfg(profile()), focus: 'grammar', topics: [el.dataset.id] } }),
  startUnit: el => train({ ...freshCfg(profile()), focus: 'words', units: [el.dataset.id] }),
  wish: async () => {
    const wish = document.getElementById('wish').value.trim(), cfg = view.cfg, edit = view.edit;
    if (!wish) { toast('Bitte zuerst einen Wunsch eintragen.'); return; }
    busy(['Ich stelle passende Wörter zusammen …', 'Ich denke mir Aufgaben aus …', 'Ich schreibe eine kleine Geschichte …', 'Gleich fertig …']);
    try {
      const u = toUnit(await wishUnit(wish, profile().level));
      if (u.vocab.length < 4) throw new Error('Dazu ist leider keine Lektion entstanden. Bitte anders formulieren.');
      state.units.unshift(u); cfg.units = [u.id]; save(); go('wizard', { cfg, step: 'units', edit }); toast(`„${u.title}“ ist fertig und ausgewählt.`);
    } catch (e) { if (!e.cancelled) toast(e.message || 'Das hat leider nicht geklappt.', 6000); }
    finally { unbusy(); }
  },
  setLevel: el => { const p = profile(); p.level = +el.dataset.v + 0.2; p.placed = true; p.auto = true; save(); go('placed'); },
  startPlace: () => { const p = profile(); startSession('Einstufung', [placeExercise(2, [])], { place: true }); S.est = 2; S.used = []; keep(); render(); },
  dunno: () => settle(false, { correct: S.list[S.i].full }),
  tip: () => { S.tip = true; render(); },
  rate: el => { const p = profile(), v = +el.dataset.v; if (p.auto) p.level = Math.max(1, Math.min(5, p.level + v)); lastSummary.rated = true; save(); render(); },
  demo: () => {
    const p = newProfile('Maria', '🌻'); p.level = 2.2; p.placed = true; state.profiles.push(p); state.current = p.id;
    const now = Date.now();
    themes().slice(0, 3).flatMap(u => u.vocab.slice(0, 7)).forEach((v, i) => { p.items[wordId(v.it)] = { box: i % 5, due: now + (i % 4 - 1) * 864e5, ok: 1 + i % 4, ko: i % 3 }; });
    [0, 1, 2, 3, 4].forEach(i => { p.items['g:ess:' + i] = { box: i % 3, due: now, ok: 1, ko: i % 2 }; });
    for (let i = 1; i <= 4; i++) p.days[dayKey(new Date(now - i * 864e5))] = [60, 30, 80, 50][i - 1];
    Object.assign(p, { xp: 220, streak: 4, best: 4, lastDay: dayKey(new Date(now - 864e5)), sessions: 4, answers: 60, correct: 47 });
    awardBadges(p); save(); go('home');
  },
  openUnit: el => go('unit', { id: el.dataset.id }),
  story: el => { const u = unitById(el.dataset.id); startSession('Geschichte', storyExercises(u.stories[+el.dataset.i]), {}); },
  more: el => more(el.dataset.id),
  toggleEdit: () => { view.edit = !view.edit; render(); },
  delWord: el => { const u = unitById(view.id); u.vocab.splice(+el.dataset.i, 1); save(); render(); },
  delSent: el => { const u = unitById(view.id); u.sentences.splice(+el.dataset.i, 1); save(); const y = scrollY; render(); document.querySelector('details.card')?.setAttribute('open', ''); scrollTo(0, y); },
  cover: el => trainCover(el.dataset.id, +el.dataset.min),
  delUnit: async el => { if (await confirmBox('Diese Lektion wirklich löschen?', 'Löschen')) { state.units = state.units.filter(u => u.id !== el.dataset.id); state.profiles.forEach(p => { delete p.cover[el.dataset.id]; }); save(); go('units'); } },
  rmPhoto: el => { photos.splice(+el.dataset.i, 1); render(); },
  analyse,
  manual: () => {
    const u = unitFromText(document.getElementById('mtitle').value.trim(), document.getElementById('mtext').value);
    if (u.vocab.length < 2) { toast('Bitte mindestens zwei Zeilen in der Form „italienisch = deutsch“ eintragen.'); return; }
    state.units.unshift(u); awardBadges(profile()); save(); go('unit', { id: u.id });
  },
  memory: newMemory,
  flip: el => flip(+el.dataset.i),
  pref: el => {
    const p = profile(), k = el.dataset.k, raw = el.dataset.v, v = raw === 'true' ? true : raw === 'false' ? false : Number(raw);
    if (k === 'auto') p.auto = v; else if (k === 'level') { p.level = v; p.auto = false; } else p.prefs[k] = v;
    save(); render();
  },
  export: async () => {
    const json = JSON.stringify({ ...state, settings: { ...state.settings, apiKey: '' } }), name = `parliamo-sicherung-${dayKey()}.json`;
    try {
      const dl = await window.claude?.use?.('downloads');
      if (dl) await dl.save({ filename: name, data: json });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name; a.click(); }
      toast('Sicherung gespeichert.');
    } catch (e) { toast('Die Sicherung wurde nicht gespeichert.'); }
  },
  installWeb: async () => { const e = installEvent; installEvent = null; try { await e?.prompt(); await e?.userChoice; } catch (err) { /* abgelehnt */ } render(); },
  installDesktop: async () => {
    try { const r = await desktop.install.request(); if (r === 'installed') desktopState = r; else if (r !== 'cancelled') toast('Die Installation hat nicht geklappt. Bitte die Claude-Desktop-App aktualisieren.', 5000); render(); }
    catch (e) { toast('Die Installation hat nicht geklappt.'); }
  },
  testKey: async el => {
    if (!aiReady()) { toast('Bitte zuerst einen Schlüssel eintragen.'); return; }
    el.disabled = true; el.textContent = 'Einen Moment …';
    try { await testAI(); toast('✓ Der KI-Zugang funktioniert.'); } catch (e) { toast(e.message, 6000); }
    el.disabled = false; el.textContent = 'Zugang testen';
  },
  setupLink: () => {
    if (!state.settings.apiKey) { toast('Bitte zuerst einen Schlüssel eintragen.'); return; }
    sendText(location.href.split('#')[0] + '#k=' + encodeURIComponent(state.settings.apiKey), 'Einrichtungslink kopiert. Auf dem anderen Handy in Safari öffnen.');
  },
  shareUnit: el => {
    const { builtin, ...u } = unitById(el.dataset.id);
    sendText('PARLIAMO1:' + btoa(unescape(encodeURIComponent(JSON.stringify(u)))), 'Lektion kopiert. Jetzt als Nachricht an das andere Handy senden.');
  },
  copyPrompt: async el => {
    const p = profile(), u = el.dataset.id && unitById(el.dataset.id);
    const text = copyText(el.dataset.kind === 'more' ? morePrompt(u, p.level, weakOf(u, p)) : photoPrompt('', p.level));
    const box = document.getElementById('promptbox'); box.value = text;
    try { await navigator.clipboard.writeText(text); toast('Anleitung kopiert. Jetzt in ChatGPT oder einer anderen KI-App einfügen.', 5000); }
    catch (e) { document.getElementById('promptdetails').open = true; box.focus(); box.select(); toast('Bitte den markierten Text von Hand kopieren.', 5000); }
  },
  pasteAnswer: el => {
    const raw = document.getElementById(el.dataset.box || 'pasted').value;
    if (!raw.trim()) { toast('Bitte zuerst den Text einfügen.'); return; }
    try {
      const code = raw.match(/PARLIAMO1:([A-Za-z0-9+/=]+)/);
      if (code) {
        const u = JSON.parse(decodeURIComponent(escape(atob(code[1]))));
        if (!Array.isArray(u.vocab) || typeof u.title !== 'string') throw new Error('Dieser Text enthält keine gültige Lektion.');
        state.units = state.units.filter(x => x.id !== u.id); state.units.unshift({ pool: [], grammar: [], ...u });
        awardBadges(profile()); save(); go('unit', { id: u.id }); toast('Die Lektion wurde übernommen.'); return;
      }
      const data = parseJSON(raw);
      if (data.error) throw new Error(String(data.error));
      if (el.dataset.kind === 'more') {
        const u = unitById(el.dataset.id), r = mergeMore(u, data);
        if (!r.exercises && !r.words && !r.story) throw new Error('In der Antwort waren keine Aufgaben zu finden. Bitte die Antwort vollständig kopieren.');
        save(); go('unit', { id: u.id }); toast(`Neu: ${r.exercises} Aufgaben${r.words ? ', ' + r.words + ' Wörter' : ''}${r.story ? ' und eine Geschichte' : ''}.`, 5000);
      } else {
        const unit = toUnit(data);
        if (!unit.vocab.length && !unit.pool.length) throw new Error('In der Antwort war keine Lektion zu finden. Bitte die Antwort vollständig kopieren.');
        state.units.unshift(unit); awardBadges(profile()); save(); go('unit', { id: unit.id }); toast('Die neue Lektion ist fertig. Buono studio!');
      }
    } catch (e) { toast(e.message.includes('KI') ? 'Die eingefügte Antwort war nicht lesbar. Bitte die Antwort von Claude vollständig kopieren.' : e.message, 6000); }
  },
  resetProfile: async () => {
    if (!await confirmBox('Wirklich alle Punkte und den Lernstand dieser Person löschen?', 'Zurücksetzen')) return;
    const p = profile(), n = newProfile(p.name, p.avatar);
    Object.assign(p, n, { id: p.id }); save(); go('home');
  },
  // Lerneinheit
  quit: async () => { if (await confirmBox('Übung unterbrechen? Sie können später an derselben Stelle weitermachen.', 'Unterbrechen')) { hush(); keep(); S = null; go('home'); } },
  sel: el => { S.sel = +el.dataset.i; render(); },
  check, next,
  showDe: () => { S.showDe = true; render(); },
  accent: el => { const inp = document.getElementById('answer'); S.text = (inp.value || '') + el.dataset.c; render(); const n = document.getElementById('answer'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); },
  place: el => { const ex = S.list[S.i]; S.placed.push(+el.dataset.i); if (ex.join === undefined) speak(ex.bank[+el.dataset.i]); render(); },
  unplace: el => { S.placed.splice(+el.dataset.pos, 1); render(); },
  match: el => {
    const ex = S.list[S.i], i = +el.dataset.i;
    if (el.dataset.side === 'l') { S.m.left = i; S.m.bad = null; speak(ex.pairs[i][0]); render(); return; }
    if (S.m.left === null) { toast('Bitte zuerst links ein Wort antippen.'); return; }
    if (S.m.left === i) { S.m.done.push(i); S.m.left = null; S.m.bad = null; ding(true); }
    else { S.m.miss = true; S.m.bad = { l: S.m.left, r: i }; S.m.left = null; ding(false); }
    if (S.m.done.length === ex.pairs.length) settle(!S.m.miss, { correct: S.m.miss ? ex.pairs.map(p => p.join(' = ')).join(', ') : '' });
    else render();
  },
  spoke: () => settle(true, { note: 'Lautes Sprechen ist die beste Übung.' }),
  mic: () => {
    if (S.voice === 'listen') { stopVoice(); return; }
    if (S.phase !== 'ask' || S.voice !== 'idle') return;
    const cur = S, ex = S.list[S.i], long = ex.k !== 'speak';
    // Verspätete Ergebnisse zählen nur, solange dieselbe Aufgabe noch offen ist.
    const active = () => S === cur && S.list[S.i] === ex && S.phase === 'ask';
    hush();
    if (long) { S.text = ''; S.spokenText = false; }
    startVoice({
      state: v => { if (S === cur && S.list[S.i] === ex) { S.voice = v; if (S.phase === 'ask') render(); } },
      error: msg => { if (active()) toast(msg, 5000); },
      text: (t, final, alts) => {
        if (!active()) return;
        if (long) {
          S.text = t ? t[0].toUpperCase() + t.slice(1) : ''; S.spokenText = true;
          const f = document.getElementById('answer'); if (f) f.value = S.text;
          return;
        }
        S.heard = [t, ...(alts || S.alts || [])].sort((x, y) => similar(y, ex.it) - similar(x, ex.it))[0];
        S.alts = alts;
        if (similar(S.heard, ex.it) >= 0.72) { stopVoice(true); S.voice = 'idle'; settle(true, { note: `Sehr gut ausgesprochen! Verstanden: „${S.heard}“` }); }
        else if (final) toast('Noch nicht ganz. Hören Sie noch einmal zu und versuchen Sie es erneut.');
      },
    }, { sentence: long });
  },
  why: async el => {
    el.disabled = true; el.textContent = '💡 Einen Moment …';
    const fb = S.fb;
    try { fb.ai = await explainMistake(fb.task, fb.given || '(keine Antwort)', fb.correct); if (S && S.fb === fb) render(); }
    catch (e) { toast(e.message); el.disabled = false; el.textContent = '💡 Warum?'; }
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) fn(el, e);
});

document.addEventListener('input', e => {
  const k = e.target.dataset?.in;
  if (k === 'text' && S) {
    S.text = e.target.value; if (S.voice === 'idle' && !S.text) S.spokenText = false;
    const b = document.querySelector('[data-act="check"]'); if (b) b.disabled = !S.text.trim() || S.voice !== 'idle';
    const g = document.querySelector('.gap'); if (g) g.textContent = S.text || ' ';
  }
  if (k === 'apiKey' || k === 'proxyUrl') {
    state.settings[k] = e.target.value.trim(); state.settings.gem = null; save();
    const s = document.querySelector('.status'); if (s) { s.className = 'status ' + (aiReady() ? 'ok' : ''); s.textContent = aiStatus(); }
  }
});

document.addEventListener('change', async e => {
  const k = e.target.dataset?.in;
  if (k === 'photos') { const files = [...e.target.files]; e.target.value = ''; await addPhotos(files); }
  if (k === 'model') { state.settings.model = e.target.value; save(); }
  if (k === 'import') {
    try {
      const obj = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(obj.profiles)) throw new Error();
      if (await confirmBox('Die Sicherung ersetzt alle Daten auf diesem Gerät. Fortfahren?', 'Ersetzen')) { replaceState({ ...obj, settings: { ...obj.settings, apiKey: state.settings.apiKey } }); go('profiles'); }
    } catch (err) { toast('Diese Datei ist keine gültige Sicherung.'); }
  }
});

document.addEventListener('keydown', e => {
  if (view.name !== 'session' || !S || document.getElementById('confirm') || e.ctrlKey || e.metaKey || e.altKey) return;
  const typing = e.target.matches?.('input, textarea');
  // Am Computer: Zifferntasten wählen eine Antwort, die Eingabetaste bestätigt.
  if (!typing && S.phase === 'ask' && /^[1-9]$/.test(e.key)) { document.querySelectorAll('.opts .opt')[e.key - 1]?.click(); return; }
  if (e.key !== 'Enter' || e.repeat || S.phase === 'wait' || e.isComposing || e.target.closest?.('.sfoot button, .feedback button')) return;
  e.preventDefault();
  if (S.phase === 'fb') next();
  else { const b = document.querySelector('.sfoot .btn.primary'); if (b && !b.disabled) b.click(); }
});

function render() {
  const p = profile();
  if (!p && view.name !== 'profiles') view = { name: 'profiles' };
  document.documentElement.style.fontSize = (18 * (p?.prefs.font || 1)) + 'px';
  if (view.name === 'session' && !S) view = { name: 'home' };
  if (view.name === 'memory' && !M) view = { name: 'practice' };
  if (['wizard', 'plan'].includes(view.name) && !view.cfg) view = { name: 'home' };
  if (view.name === 'summary' && !lastSummary) view = { name: 'home' };
  app.innerHTML = views[view.name](p);
  if (view.name === 'session') autoSpeak();
}

if (!window.claude && !window.PARLA_KEY && 'serviceWorker' in navigator && location.protocol === 'https:' && !document.currentScript) navigator.serviceWorker.register('sw.js').catch(() => {});
// Einrichtungslink: übernimmt den KI-Schlüssel aus der Adresse, damit auf dem Handy nichts getippt werden muss.
const setup = location.hash.match(/^#k=(.+)$/);
if (setup) { try { state.settings.apiKey = decodeURIComponent(setup[1]); state.settings.gem = null; save(); setTimeout(() => toast('✓ Der KI-Zugang ist eingerichtet.', 5000), 400); } catch (e) { /* ungültiger Link */ } }
initDesktop();
window.claude?.use?.('tts').then(t => initTTS({ claude: t })).catch(() => {});
initVoice(() => { if (S && S.phase === 'ask' && S.voice === 'idle' || view.name === 'practice') render(); });
initAI(() => { if (!S && view.name !== 'memory') render(); });
navigator.storage?.persist?.().catch?.(() => {});
render();
