// Vorlesen auf Italienisch. Es gibt mehrere Wege, der passende wird im Hörtest gewählt und auf dem Gerät gemerkt.
// datei: mitgelieferte Tondateien, eigene Texte spricht eine Stimme, die auf dem Gerät rechnet. web: dasselbe über die Web-Audio-Schnittstelle.
// std: Sprachausgabe des Browsers. alt: dieselbe ohne Zusätze. ki: Tondatei von Gemini.
import { state, save } from './store.js';
import { tonKey, tonId } from './texte.js';

const synth = window.speechSynthesis;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const phone = apple;   // auf dem Mac spricht Safari zuverlässig selbst
const later = (ms, fn) => setTimeout(fn, ms);
let voiceList = [], utter = null, turn = 0, claudeVoice = null, player = null, hinted = false, onSilent = () => {}, onLoad = () => {};
export const ttsInfo = { path: '', voice: '', result: 'noch nicht benutzt' };

const readVoices = () => { try { voiceList = synth?.getVoices() || []; } catch (e) { /* nicht verfügbar */ } };
if (synth) { readVoices(); synth.onvoiceschanged = readVoices; }
export function initTTS({ claude, silent, load } = {}) { if (claude) claudeVoice = claude; if (silent) onSilent = silent; if (load) onLoad = load; }

// Apple liefert auch Spaßstimmen aus, die für das Lernen ungeeignet sind.
const ODD = /eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|oma|opa/i;
function italianVoice() {
  if (!voiceList.length) readVoices();
  const score = v => (ODD.test(v.name) ? -10 : 0) + (v.localService ? 4 : 0) + (/premium|enhanced|erweitert/i.test(v.name + v.voiceURI) ? 2 : 0) + (v.default ? 1 : 0);
  return voiceList.filter(v => /^it([-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0] || null;
}

// Ohne diese Angabe behandelt iOS die Stimme wie einen Klingelton, der bei stummgeschaltetem iPhone nicht zu hören ist.
const audioMode = type => { try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch (e) { /* ältere Version */ } };

// Eine halbe Sekunde Stille als WAV-Datei. Sie hält den Medienton offen, solange die Stimme spricht.
const SILENCE = (() => {
  const n = 4000, b = new Uint8Array(44 + n).fill(128), d = new DataView(b.buffer), s = (o, t) => [...t].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  s(0, 'RIFF'); d.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); s(36, 'data'); d.setUint32(40, n, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
})();
function playFile(src, { loop = false, rate = 1 } = {}) {
  player = player || new Audio();
  player.loop = loop; player.onended = player.onerror = null; player.src = src;
  player.defaultPlaybackRate = player.playbackRate = rate;
  return player.play();
}
const stopFile = () => { try { player?.pause(); } catch (e) { /* schon beendet */ } try { node?.stop(); } catch (e) { /* schon beendet */ } node = null; };

export function hush() {
  turn++; stopFile();
  try { if (synth && (synth.speaking || synth.pending)) synth.cancel(); } catch (e) { /* nichts zu beenden */ }
}
// Vor einer Aufnahme muss iOS wieder frei zwischen Mikrofon und Lautsprecher wählen dürfen.
export function beforeMic() { hush(); audioMode('auto'); }

export function say(text, { rate = 0.85, path } = {}) {
  text = (text || '').replace(/___/g, ' ').trim();
  if (!text) return;
  path = path || state.settings.ton || (canFile() && (phone || (!italianVoice() && !claudeVoice)) ? 'datei' : 'std');
  const busyNow = !!synth && (synth.speaking || synth.pending);
  hush();
  const my = turn;
  Object.assign(ttsInfo, { path, voice: '', result: 'gestartet' });
  if ((path === 'datei' || path === 'web') && canFile()) { sayFile(text, rate, my, path); return; }
  if (path === 'ki' && canSpeakKi()) { sayKi(text, rate, my); return; }
  const voice = italianVoice();
  if (!voice && claudeVoice) { ttsInfo.voice = 'Claude'; claudeVoice.speak(text, { language: 'it', rate: Math.max(0.7, Math.min(1.5, rate)) }).catch(() => {}); return; }
  if (!synth) { ttsInfo.result = 'keine Sprachausgabe vorhanden'; silent(); return; }

  if (path === 'alt') audioMode('auto');
  else if (apple) { audioMode('playback'); playFile(SILENCE, { loop: true }).catch(() => {}); }

  const start = withVoice => {
    if (my !== turn) return;
    let begun = false;
    // Die Variable utter hält das Objekt fest, sonst kann der Browser es während des Sprechens verwerfen.
    const u = utter = new SpeechSynthesisUtterance(text);
    u.lang = 'it-IT'; u.rate = rate;
    if (withVoice && voice) u.voice = voice;
    ttsInfo.voice = u.voice?.name || 'Standard';
    u.onstart = () => { begun = true; ttsInfo.result = 'spricht'; };
    u.onend = () => { if (my === turn) { ttsInfo.result = 'fertig gesprochen'; later(250, () => { if (my === turn) stopFile(); }); } };
    u.onerror = e => {
      if (my !== turn || /cancel|interrupt/.test(e.error || '')) return;
      begun = true; ttsInfo.result = 'Fehler: ' + (e.error || 'unbekannt');
      if (e.error === 'not-allowed') { stopFile(); return; }   // automatisches Vorlesen ohne Antippen, kein Defekt
      retry();
    };
    const retry = () => { if (withVoice && path !== 'alt') { try { synth.cancel(); } catch (e) { /* egal */ } later(200, () => start(false)); } else { stopFile(); silent(); } };
    try { if (synth.paused) synth.resume(); synth.speak(u); } catch (e) { ttsInfo.result = 'Fehler: ' + e.message; retry(); return; }
    later(1800, () => { if (my === turn && !begun && !synth.speaking) { ttsInfo.result = 'keine Reaktion des Geräts'; retry(); } });
  };
  // Safari verwirft einen Satz, der im selben Moment wie ein Abbruch gestartet wird.
  if (busyNow) later(150, () => start(path !== 'alt')); else start(path !== 'alt');
}
function silent() { if (!hinted) { hinted = true; onSilent(); } }

// ---------- Tondateien und Stimme auf dem Gerät ----------
// Als verschickte HTML-Datei hat die App keinen eigenen Ordner und holt den Ton von der Webseite.
const SITE = /^http/.test(location.protocol) ? '' : 'https://giiggii.github.io/Italienisch-Lern-App-/';
export const canFile = () => !window.claude && typeof Worker === 'function' && typeof WebAssembly === 'object';
const sounds = new Map();   // Schlüssel -> Versprechen auf { blob }, damit nichts doppelt geladen wird
let listing = null, worker = null, waiting = new Map(), wid = 0, node = null, ctx = null;
const tonList = () => (listing = listing || fetch(SITE + 'ton/liste.json').then(r => (r.ok ? r.json() : [])).then(l => new Set(l)).catch(() => { listing = null; return new Set(); }));

function stopVoiceWorker(msg) { worker?.terminate(); worker = null; waiting.forEach(w => w.no(new Error(msg))); waiting.clear(); }
// Eigene Texte spricht die App selbst. Die Stimme wird beim ersten Mal geladen und bleibt danach auf dem Gerät.
function speakLocal(text) {
  if (!worker) {
    onLoad(true);
    worker = new Worker(SITE ? URL.createObjectURL(new Blob([`self.BASE='${SITE}stimme/';importScripts(BASE+'worker.js')`], { type: 'text/javascript' })) : 'stimme/worker.js');
    worker.onerror = () => { onLoad(false); stopVoiceWorker('Stimme lässt sich nicht starten'); };
    worker.onmessage = ({ data: d }) => {
      if (d.ready) { onLoad(false); return; }
      if (d.fatal) { onLoad(false); stopVoiceWorker(d.fatal); return; }
      const w = waiting.get(d.id); waiting.delete(d.id);
      if (!w) return;
      if (d.error) { w.no(new Error(d.error)); stopVoiceWorker(d.error); return; }   // danach frisch starten
      const pcm = new Int16Array(d.samples.length);
      d.samples.forEach((x, i) => { pcm[i] = Math.max(-1, Math.min(1, x * 1.3)) * 32767; });
      w.yes(speechFile(new Uint8Array(pcm.buffer), 'audio/l16;rate=' + d.rate));
    };
  }
  return new Promise((yes, no) => { const id = ++wid; waiting.set(id, { yes, no }); worker.postMessage({ id, text }); });
}
function soundFor(text) {
  const key = tonKey(text);
  if (!sounds.has(key)) {
    const job = (async () => {
      const id = tonId(text);
      if ((await tonList()).has(id)) { try { const r = await fetch(`${SITE}ton/${id}.mp3`); if (r.ok) return await r.blob(); } catch (e) { /* dann selbst sprechen */ } }
      return speakLocal(text);
    })();
    sounds.set(key, job);
    job.then(b => { job.blob = b; }, () => sounds.delete(key));
    if (sounds.size > 150) sounds.delete(sounds.keys().next().value);
  }
  return sounds.get(key);
}
// Bereitet Ton vor, damit er beim Antippen sofort da ist.
export function prepare(texts) {
  if (!canFile() || !['datei', 'web'].includes(state.settings.ton || (phone ? 'datei' : ''))) return;
  texts.filter(Boolean).forEach(t => soundFor(String(t).replace(/___/g, ' ').trim()).catch(() => {}));
}

async function sayFile(text, rate, my, path) {
  // Die erzeugte Stimme spricht von sich aus ruhig, deshalb wird sie weniger stark verlangsamt.
  const speed = Math.max(0.65, Math.min(1, rate + 0.1)), sound = soundFor(text);
  worker?.postMessage({ first: text });
  audioMode('playback');
  if (path === 'web') { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); }
  // Das Abspielen beginnt sofort beim Antippen mit Stille, sonst sperrt iOS den gleich darauf folgenden Ton.
  else if (!sound.blob) playFile(SILENCE, { loop: true }).catch(() => {});
  try {
    const blob = sound.blob || await sound;
    if (my !== turn) return;
    ttsInfo.voice = 'eigene Stimme';
    if (path === 'web') {
      const buf = await new Promise((y, n) => { blob.arrayBuffer().then(b => ctx.decodeAudioData(b, y, n), n); });
      if (my !== turn) return;
      node = ctx.createBufferSource(); node.buffer = buf; node.connect(ctx.destination); node.start();
      ttsInfo.result = 'spielt, ' + ctx.state; node.onended = () => { if (my === turn) ttsInfo.result = 'zu Ende gespielt, ' + ctx.state; };
      return;
    }
    const url = blob.url = blob.url || URL.createObjectURL(blob);
    await playFile(url, { rate: speed });
    if (my !== turn) return;
    ttsInfo.result = 'spielt';
    player.onended = () => { if (my === turn) ttsInfo.result = `zu Ende gespielt (${player.duration.toFixed(1)} s, Lautstärke ${player.volume}${player.muted ? ', stumm' : ''})`; };
  } catch (e) {
    if (my !== turn) return;
    stopFile(); ttsInfo.result = 'Tondatei: ' + (e.name || '') + ' ' + e.message;
    if (e.name === 'NotAllowedError' || e.name === 'AbortError') return;   // automatisches Vorlesen ohne Antippen, kein Defekt
    const why = ttsInfo.result; say(text, { rate, path: 'std' }); ttsInfo.result = why + ', Stimme des Geräts benutzt';
  }
}

// ---------- Stimme von Gemini ----------
const TTS_URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview'];
export const canSpeakKi = () => !!state.settings.apiKey && !state.settings.proxyUrl && !state.settings.apiKey.startsWith('sk-ant') && !window.claude;

// Rohdaten ohne Kopf in eine abspielbare WAV-Datei verwandeln.
function speechFile(bytes, mime) {
  if (/wav|mpeg|mp3|ogg|aac/i.test(mime)) return new Blob([bytes], { type: mime.split(';')[0] });
  const rate = +(/rate=(\d+)/.exec(mime)?.[1] || 24000), h = new DataView(new ArrayBuffer(44)), s = (o, t) => [...t].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); h.setUint32(4, 36 + bytes.length, true); s(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); s(36, 'data'); h.setUint32(40, bytes.length, true);
  return new Blob([h.buffer, bytes], { type: 'audio/wav' });
}

// Einmal erzeugte Sätze bleiben auf dem Gerät, denn das kostenlose Tageskontingent ist klein.
const store = (mode, fn) => new Promise(done => {
  try {
    const open = indexedDB.open('parla-ton', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('t');
    open.onerror = () => done(null);
    open.onsuccess = () => { const r = fn(open.result.transaction('t', mode).objectStore('t')); r.onsuccess = () => done(r.result || null); r.onerror = () => done(null); };
  } catch (e) { done(null); }
});

async function fetchKi(text) {
  let last = 'keine Verbindung';
  for (const model of TTS_MODELS) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
    try {
      const r = await fetch(`${TTS_URL}${model}:generateContent`, {
        method: 'POST', signal: c.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': state.settings.apiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Say clearly in Italian: ' + text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } }),
      });
      const d = await r.json().catch(() => null), a = d?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
      if (a) return speechFile(Uint8Array.from(atob(a.data), x => x.charCodeAt(0)), a.mimeType || '');
      last = r.status === 429 ? 'Tageskontingent aufgebraucht' : 'Antwort ' + r.status;
    } catch (e) { last = c.signal.aborted ? 'Zeitüberschreitung' : 'keine Verbindung'; } finally { clearTimeout(t); }
  }
  throw new Error(last);
}

async function sayKi(text, rate, my) {
  audioMode('playback');
  // Das Abspielen muss direkt beim Antippen beginnen, sonst sperrt iOS den später eintreffenden Ton.
  playFile(SILENCE, { loop: true }).catch(() => {});
  ttsInfo.voice = 'Gemini';
  try {
    const key = text.toLowerCase();
    let blob = await store('readonly', s => s.get(key));
    if (!blob) { blob = await fetchKi(text); store('readwrite', s => s.put(blob, key)); }
    if (my !== turn) return;
    const url = URL.createObjectURL(blob);
    await playFile(url, { rate: Math.max(0.6, Math.min(1, rate + 0.15)) });
    player.onended = () => URL.revokeObjectURL(url);
    ttsInfo.result = 'spricht';
  } catch (e) {
    if (my !== turn) return;
    stopFile(); say(text, { rate, path: 'std' });
    ttsInfo.result = 'Gemini: ' + e.message + ', Stimme des Geräts benutzt';
  }
}

export const speechPaths = () => [...(canFile() ? ['datei', 'web'] : []), 'std', 'alt', ...(canSpeakKi() ? ['ki'] : [])];
export function choosePath(path) { state.settings.ton = path; save(); }
