#!/usr/bin/env python3
"""Baut aus den Quelldateien eine einzige HTML-Datei (parliamo.html), die ohne weitere Dateien läuft."""
import base64, re, pathlib

root = pathlib.Path(__file__).parent
css = (root / 'css/style.css').read_text(encoding='utf-8')
js = ''
for name in ['data', 'store', 'exercises', 'ai', 'app']:
    src = (root / f'js/{name}.js').read_text(encoding='utf-8')
    src = re.sub(r'^import .*?;\n', '', src, flags=re.M)
    src = re.sub(r'^export (?=(const|function|async function|let) )', '', src, flags=re.M)
    assert 'export ' not in re.sub(r'//.*', '', src).replace('export:', '').replace("'export'", ''), name
    js += f'\n// ---- {name}.js ----\n{src}'

icon = 'data:image/png;base64,' + base64.b64encode((root / 'icons/icon-192.png').read_bytes()).decode()
assert js.count("const APP_ICON = '';") == 1
js = js.replace("const APP_ICON = '';", f"const APP_ICON = '{icon}';")

page = f'''<div id="app"></div>
<script>
(() => {{
'use strict';
{js}
}})();
</script>
'''
full = f'''<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>Parliamo</title>
<meta name="claude:search" content="Lern-App für Italienisch auf dem Niveau A1 mit deutscher Oberfläche. Man übt mit Wortkarten, Hörverstehen, Lückentexten, Satzbau, Memory und Verb-Trainer, sammelt Punkte und Abzeichen und erstellt aus Fotos von Unterrichtsblättern eigene Lektionen. Große Schrift und große Schaltflächen auf warmem, hellem Grund, ähnlich wie eine Vokabel-App.">
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Parliamo!">
<style>:root{{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}}body{{margin:0}}</style>
<style>
{css}</style>
</head>
<body>
{page}</body>
</html>
'''
(root / 'parliamo.html').write_text(full, encoding='utf-8')
print('ok', len(full) // 1024, 'KB')
