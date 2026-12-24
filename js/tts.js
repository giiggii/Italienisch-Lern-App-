// Vorlesen auf Italienisch. Es gibt drei Wege, der passende wird im Hörtest gewählt und auf dem Gerät gemerkt.
// std: Stimme des Geräts, auf dem iPhone als Medienton. alt: dieselbe Stimme ohne Zusätze. ki: Tondatei von Gemini.
import { state, save } from './store.js';

const synth = window.speechSynthesis;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const later = (ms, fn) => setTimeout(fn, ms);
let voiceList = [], utter = null, turn = 0, claudeVoice = null, player = null, hinted = false, onSilent = () => {};
export const ttsInfo = { path: '', voice: '', result: 'noch nicht benutzt' };

const readVoices = () => { try { voiceList = synth?.getVoices() || []; } catch (e) { /* nicht verfügbar */ } };
if (synth) { readVoices(); synth.onvoiceschanged = readVoices; }
export function initTTS({ claude, silent } = {}) { if (claude) claudeVoice = claude; if (silent) onSilent = silent; }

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
  return 'data:audio/wav;base64,' + btoa(String.fromCharCode(...b));
})();
function playFile(src, { loop = false, rate = 1 } = {}) {
  player = player || new Audio();
  player.loop = loop; player.src = src; player.playbackRate = rate;
  return player.play();
}
const stopFile = () => { try { player?.pause(); } catch (e) { /* schon beendet */ } };

export function hush() {
  turn++; stopFile();
  try { if (synth && (synth.speaking || synth.pending)) synth.cancel(); } catch (e) { /* nichts zu beenden */ }
}
// Vor einer Aufnahme muss iOS wieder frei zwischen Mikrofon und Lautsprecher wählen dürfen.
export function beforeMic() { hush(); audioMode('auto'); }

export function say(text, { rate = 0.85, path } = {}) {
  text = (text || '').replace(/___/g, ' ').trim();
  if (!text) return;
  path = path || state.settings.speech || 'std';
  const busyNow = !!synth && (synth.speaking || synth.pending);
  hush();
  const my = turn;
  Object.assign(ttsInfo, { path, voice: '', result: 'gestartet' });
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

export const speechPaths = () => ['std', 'alt', ...(canSpeakKi() ? ['ki'] : [])];
export function choosePath(path) { state.settings.speech = path; save(); }
