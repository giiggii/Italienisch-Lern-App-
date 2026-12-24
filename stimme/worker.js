// Erzeugt Sprache auf dem Gerät. Läuft im Hintergrund, damit die App bedienbar bleibt.
const ORT = self.BASE || new URL('./', self.location.href).href;
importScripts(ORT + 'sherpa-onnx-tts.js', ORT + 'ladeLaute.js', ORT + 'ladeStimme.js');

// Große Dateien nur einmal laden und danach vom Gerät nehmen.
async function load(name) {
  let c = null, r = null;
  const url = ORT + name;
  try { c = await caches.open('parliamo-ton-1'); r = await c.match(url); } catch (e) { /* Speicher nicht verfügbar */ }
  if (!r) {
    r = await fetch(url);
    if (!r.ok) throw new Error(name + ' fehlt');
    const buf = await r.arrayBuffer();
    try { await c?.put(url, new Response(buf.slice(0))); } catch (e) { /* zu wenig Platz, dann eben beim nächsten Mal */ }
    return buf;
  }
  return r.arrayBuffer();
}
const boot = async (fn, name) => {
  const [wasm, data] = await Promise.all([load(name + '.wasm'), load(name + '.data')]);
  return new Promise((yes, no) => {
    const M = { wasmBinary: new Uint8Array(wasm), getPreloadedPackage: () => data, print() {}, printErr() {}, onAbort: e => no(new Error('Abbruch: ' + e)), onRuntimeInitialized: () => yes(M) };
    fn(M);
  });
};

function phonemes(L, text) {
  const str = s => { const n = L.lengthBytesUTF8(s) + 1, p = L._malloc(n); L.stringToUTF8(s, p, n); return p; };
  // Nur lateinische Schrift, Ziffern und Satzzeichen: Für andere Schriften fehlen die Wörterbücher.
  const t = str(text.normalize('NFC').replace(/[^\u0020-\u024F\u2010-\u2026\u20AC]/g, ' ')), v = str('it'), r = L._PiperPhonemizeText(t, v), out = [];
  if (r) {
    for (let i = 0; i < L._PiperPhonemizeResultGetNumSentences(r); i++) {
      const n = L._PiperPhonemizeResultGetNumPhonemes(r, i), p = L._PiperPhonemizeResultGetPhonemes(r, i) >> 2;
      if (n > 0) out.push(Array.from(L.HEAP32.subarray(p, p + n)));
    }
    L._PiperPhonemizeDestroyResult(r);
  }
  L._free(t); L._free(v);
  return out;
}

const ready = Promise.all([boot(self.ladeLaute, 'laute'), boot(self.ladeStimme, 'stimme')]).then(([L, V]) => {
  const dir = '/usr/share/espeak-ng-data', n = dir.length + 1, p = L._malloc(n);
  L.stringToUTF8(dir, p, n);
  if (L._PiperPhonemizeInitialize(p) < 0) throw new Error('Lautumschrift nicht bereit');
  const empty = { offlineTtsVitsModelConfig: { model: '/stimme.onnx', tokens: '/tokens.txt', lexicon: '', dataDir: '', noiseScale: 0.45, noiseScaleW: 0.5, lengthScale: 1.15 }, numThreads: 1, debug: 0, provider: 'cpu' };
  return { L, tts: createOfflineTts(V, { offlineTtsModelConfig: empty, ruleFsts: '', ruleFars: '', maxNumSentences: 1 }) };
});
ready.then(() => postMessage({ ready: true }), e => postMessage({ fatal: String(e.message || e) }));

// Angetippte Sätze kommen vor den nur vorbereiteten an die Reihe.
const queue = [];
let active = false;
async function run() {
  if (active) return;
  active = true;
  while (queue.length) {
    const { id, text } = queue.shift();
    try {
      const { L, tts } = await ready, ph = phonemes(L, text);
      if (!ph.length) throw new Error('kein Laut');
      // Satz für Satz, denn lange Texte am Stück brauchen zu viel Speicher.
      const parts = [], rate = 22050, pause = Math.round(rate * 0.3);
      for (const one of ph) {
        const a = tts.generateWithConfig(text, { phonemeCodepoints: [one], sid: 0, speed: 1 });
        if (a.samples.length) parts.push(a.samples);
        await new Promise(r => setTimeout(r, 0));
      }
      if (!parts.length) throw new Error('kein Ton');
      const samples = new Float32Array(parts.reduce((n, x) => n + x.length + pause, -pause));
      let at = 0;
      for (const x of parts) { samples.set(x, at); at += x.length + pause; }
      postMessage({ id, rate, samples }, [samples.buffer]);
    } catch (e) { postMessage({ id, error: String(e.message || e) }); }
    await new Promise(r => setTimeout(r, 0));   // neue Wünsche annehmen
  }
  active = false;
}
onmessage = ({ data }) => {
  const i = data.first ? queue.findIndex(q => q.text === data.first) : -1;
  if (i > 0) queue.unshift(...queue.splice(i, 1));
  if (data.id) { queue.push(data); run(); }
};
