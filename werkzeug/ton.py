"""Erzeugt die Tondateien in ton/ mit der freien Stimme Kokoro (if_sara). Vorhandene Dateien bleiben.

Aufruf: node werkzeug/texte.mjs > texte.json && python3 werkzeug/ton.py texte.json <Kokoro-Ordner> <Whisper-Ordner> <Teil> <Teile>
Benötigt sherpa-onnx 1.13.8, numpy und ffmpeg. Kurze Wörter werden mit einer Spracherkennung gegengehört.
Danach: python3 werkzeug/ton.py liste
"""
import sys, os, json, re, subprocess, unicodedata
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ton')
if sys.argv[1] == 'liste':
    ids = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3'))
    json.dump(ids, open(os.path.join(OUT, 'liste.json'), 'w')); print(len(ids)); sys.exit()
import numpy as np, sherpa_onnx as so
texts, K, A, part, parts = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
voice = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=1, kokoro=so.OfflineTtsKokoroModelConfig(
    model=f'{K}/model.onnx', voices=f'{K}/voices.bin', tokens=f'{K}/tokens.txt', data_dir=f'{K}/espeak-ng-data', lang='it', length_scale=1.1))))
ear = so.OfflineRecognizer.from_whisper(encoder=f'{A}/small-encoder.int8.onnx', decoder=f'{A}/small-decoder.int8.onnx', tokens=f'{A}/small-tokens.txt', language='it', num_threads=1)
norm = lambda t: re.sub(r'[^a-zà-ÿ0-9]+', ' ', unicodedata.normalize('NFC', t.lower())).strip()
def speak(t, speed):
    a = voice.generate(t, sid=35, speed=speed); return np.asarray(a.samples, np.float32), a.sample_rate
def hear(x, sr):
    x = np.concatenate([np.zeros(sr // 3, np.float32), x, np.zeros(sr // 2, np.float32)])
    s = ear.create_stream(); s.accept_waveform(sr, x); ear.decode_stream(s); return s.result.text
def write(id, x, sr):
    x = x / max(1e-3, np.abs(x).max()) * 0.9
    x = np.concatenate([np.zeros(sr // 20, np.float32), x, np.zeros(sr // 10, np.float32)])
    f = os.path.join(OUT, id + '.mp3')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-f', 'mp3', f + '.neu'], input=x.tobytes(), check=True)
    os.replace(f + '.neu', f)
jobs = json.load(open(texts))[part::parts]; same = other = 0
for id, t in jobs:                      # erst alles einmal, damit nichts fehlt
    if not os.path.exists(os.path.join(OUT, id + '.mp3')):
        x, sr = speak(re.sub(r'[.,;:!]+$', '', t) if ' ' not in t else t, 1.0); write(id, x, sr)
print('fertig', len(jobs), flush=True)
for id, t in jobs:                      # dann kurze Wörter gegenhören
    if len(t.split()) > 2: continue
    clean = re.sub(r'[.,;:!]+$', '', t)
    for text, speed in ((clean if ' ' not in t else t, 1.0), (clean + '.', 0.88), (clean + '!', 0.95)):
        x, sr = speak(text, speed)
        if norm(hear(x, sr)) == norm(t):
            same += 1
            if speed != 1.0: write(id, x, sr); other += 1
            break
print('verstanden', same, 'davon ersetzt', other, flush=True)
