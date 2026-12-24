# Stimme der App

Texte aus eigenen Lektionen spricht eine italienische Stimme, die auf dem Gerät selbst rechnet. Es werden dafür keine Daten gesendet.

- **Stimme „Paola“** (`it_IT-paola-medium`, verkleinerte Fassung): Piper-Stimme von Paola Persico, laut Modellseite CC0 1.0, <https://huggingface.co/paolapersico1/Piper-TTS-Italian>. Bezogen über <https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models>.
- **sherpa-onnx 1.13.8**: Apache-Lizenz 2.0, <https://github.com/k2-fsa/sherpa-onnx>. Verwendet wird der offizielle Browser-Bau. Geändert wurden die Dateiliste und die Hülle der beiden Ladeskripte (siehe `werkzeug/stimme_packen.py`).
- **piper-phonemize mit eSpeak NG** (`laute.*`, `ladeLaute.js`): GNU GPL Version 3 oder später, Quelltext unter <https://github.com/espeak-ng/espeak-ng> und <https://github.com/csukuangfj/piper-phonemize>.

Die Tondateien im Ordner `ton/` wurden mit der deutlich größeren Stimme **Kokoro-82M** (`if_sara`) erzeugt: Apache-Lizenz 2.0, <https://huggingface.co/hexgrad/Kokoro-82M>. Das Skript dazu ist `werkzeug/ton.py`. Kokoro selbst wird nicht mitgeliefert.
