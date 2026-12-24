// Gesprochene Sätze in Text umwandeln. Jeder Weg liefert Text, den man vor dem Prüfen noch ändern kann.
// sr: Spracherkennung des Browsers. dict: Diktat in Claude. rec: Aufnahme, die Gemini aufschreibt.
import { canTranscribe, transcribe } from './ai.js';
import { beforeMic } from './tts.js';

const SRClass = window.SpeechRecognition || window.webkitSpeechRecognition;
const iosApp = (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) && (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches);
// In Apps auf dem iPhone-Home-Bildschirm ist die Schnittstelle zwar vorhanden, der Dienst dahinter aber nicht (WebKit-Fehler 225298).
let srDead = !SRClass || iosApp, dict = null, cur = null;

export async function initVoice(onChange) {
  try { dict = (await window.claude?.use?.('dictation')) || null; if (dict) onChange(); } catch (e) { /* kein Diktat in dieser Ansicht */ }
}
export const voiceMode = () => (!srDead ? 'sr' : dict ? 'dict' : canTranscribe() && !window.claude && navigator.mediaDevices?.getUserMedia && window.MediaRecorder ? 'rec' : null);

const MAX_MS = 30000;
const NO_MIC = 'Das Mikrofon ist nicht freigegeben. Sie können den Satz auch schreiben.';

// cb: { state(name), text(t, final), error(msg) }, Zustände: listen, work, idle
export function startVoice(cb, { sentence = true } = {}) {
  stopVoice(true);
  const mode = voiceMode(), me = { cancelled: false, stop() {} };
  if (!mode) { cb.error('Das Mikrofon steht hier nicht zur Verfügung.'); return; }
  cur = me; beforeMic();
  const live = () => cur === me && !me.cancelled;
  const end = () => { clearTimeout(me.timer); if (cur === me) { cur = null; if (!me.cancelled) cb.state('idle'); } };
  me.timer = setTimeout(() => me.stop(), MAX_MS);
  try { ({ sr, dict: claudeDict, rec: record })[mode](cb, me, live, end, sentence); }
  catch (e) { end(); cb.error('Das Mikrofon konnte nicht gestartet werden.'); }
}
export function stopVoice(cancel) { if (!cur) return; const c = cur; if (cancel) c.cancelled = true; c.stop(); if (cancel) { clearTimeout(c.timer); cur = null; } }

function sr(cb, me, live, end, sentence) {
  const r = new SRClass();
  let got = '', failed = false;
  r.lang = 'it-IT'; r.interimResults = sentence; r.maxAlternatives = 3;
  r.continuous = sentence && !/Android/.test(navigator.userAgent);   // so darf man beim Nachdenken eine Pause machen
  r.onresult = e => {
    if (!live()) return;
    const res = Array.from(e.results);
    got = res.map(x => x[0].transcript.trim()).filter(Boolean).join(' ');
    cb.text(got, false, Array.from(res[res.length - 1]).map(a => a.transcript));
  };
  r.onerror = e => {
    if (!live()) return;
    failed = true;
    if (['not-allowed', 'service-not-allowed', 'language-not-supported', 'network'].includes(e.error)) {
      if (e.error !== 'network') srDead = true;
      cb.error(voiceMode() && srDead ? 'Bitte tippen Sie noch einmal auf das Mikrofon.' : e.error === 'network' ? 'Für die Spracherkennung wird Internet gebraucht.' : NO_MIC);
    } else if (e.error === 'no-speech') cb.error('Ich habe nichts gehört. Bitte noch einmal versuchen.');
    else if (e.error !== 'aborted') cb.error('Das hat nicht geklappt. Bitte noch einmal versuchen.');
  };
  r.onend = () => { clearTimeout(me.guard); if (live() && !failed) { if (got) cb.text(got, true); else cb.error('Ich habe nichts gehört. Bitte noch einmal versuchen.'); } end(); };
  // Manche Browser melden nach dem Stoppen nichts mehr. Dann wird nach kurzer Zeit trotzdem abgeschlossen.
  me.stop = () => { try { me.cancelled ? r.abort() : r.stop(); } catch (e) { /* bereits beendet */ } me.guard = setTimeout(() => { if (cur === me) r.onend(); }, 2500); };
  r.start(); cb.state('listen');
}

function claudeDict(cb, me, live, end) {
  let done = '', part = '', off = [], closed = false;
  const all = () => (done + ' ' + part).replace(/\s+/g, ' ').trim();
  const close = () => { if (closed) return; closed = true; off.forEach(f => typeof f === 'function' && f()); if (live()) { if (all()) cb.text(all(), true); else cb.error('Ich habe nichts gehört. Bitte noch einmal versuchen.'); } end(); };
  const started = dict.start();
  off = [dict.onPartial(({ text }) => { part = text; if (live()) cb.text(all(), false); }), dict.onFinal(({ text }) => { done += ' ' + text; part = ''; if (live()) cb.text(all(), false); })];
  cb.state('listen');
  me.stop = () => { dict.stop().catch(() => {}).then(close); };
  Promise.resolve(started).then(() => { off.push(dict.onState(({ state }) => { if (state === 'idle') setTimeout(close, 0); })); }).catch(e => {
    if (closed) return; closed = true;
    if (e?.code === 'not_granted') dict = null;
    if (live()) cb.error(NO_MIC); end();
  });
}

function record(cb, me, live, end) {
  let stream = null, mr = null, wantStop = false;
  const release = () => stream?.getTracks().forEach(t => t.stop());
  me.stop = () => { wantStop = true; if (mr && mr.state !== 'inactive') mr.stop(); else if (me.cancelled) release(); };
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(s => {
    stream = s;
    if (!live() || wantStop) { release(); end(); return; }
    const chunks = [];
    mr = new MediaRecorder(s);
    mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      release();
      if (!live()) return;
      clearTimeout(me.timer); cb.state('work');
      try {
        const wav = await toWav(new Blob(chunks, { type: mr.mimeType }));
        const t = wav ? await transcribe(wav) : '';
        if (live()) { if (t) cb.text(t, true); else cb.error('Ich habe nichts gehört. Bitte noch einmal und etwas lauter sprechen.'); }
      } catch (e) { if (live()) cb.error(e.message || 'Die Aufnahme konnte nicht gelesen werden.'); }
      end();
    };
    mr.start(); cb.state('listen');
  }).catch(() => { release(); if (live()) cb.error(NO_MIC); end(); });
}

// Wandelt die Aufnahme in WAV mit 16 kHz um, weil jedes Gerät ein anderes Format aufnimmt. Stille ergibt null.
async function toWav(blob) {
  const buf = await blob.arrayBuffer(), OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let a;
  try { a = await new OAC(1, 1, 16000).decodeAudioData(buf.slice(0)); } catch (e) { a = await new OAC(1, 1, 44100).decodeAudioData(buf.slice(0)); }
  const x = a.getChannelData(0), n = x.length;
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(x[i]));
  if (n < a.sampleRate * 0.3 || peak < 0.01) return null;
  const d = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, a.sampleRate, true); d.setUint32(28, a.sampleRate * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  const u8 = new Uint8Array(d.buffer); let bin = '';
  for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
  return 'data:audio/wav;base64,' + btoa(bin);
}
