from pathlib import Path
root = Path(__file__).resolve().parent
out = root.parent
html = (root/'ct_shell.html').read_text(encoding='utf-8')
for token, name in [('STYLE','ct_style.css'),('CHARTS','ct_charts.js'),('EXPORT','ct_export.js'),('APP','ct_app.js')]:
    html = html.replace('/*__'+token+'__*/',(root/name).read_text(encoding='utf-8'))
html = html.replace('<span class="version">01</span>', '<span class="version">1.1</span>').replace('<span class="mono">1.0</span>','<span class="mono">1.1</span>')
(out/'CT_Studio_v1.1_Offline.html').write_text(html, encoding='utf-8')
head = '''<link rel="manifest" href="./manifest.webmanifest">
<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png">
<link rel="icon" href="./icons/icon-192.png" type="image/png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="CT Studio">
<style>.pwa-section{margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--surface-soft)}.pwa-section .setting-row{gap:10px;padding:0}.pwa-section .field-unit{display:block;margin-top:4px;white-space:normal;line-height:1.4}#pwa-instructions{margin-top:10px;color:var(--muted);font-size:12px;line-height:1.6}@media(max-width:900px){body{padding-top:env(safe-area-inset-top);padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}}</style>
'''
section = '''<section class="pwa-section" aria-label="手机应用安装"><div class="setting-row"><span><strong>手机桌面应用 / PWA</strong><span id="pwa-status" class="field-unit" role="status">检查离线缓存…</span></span><button id="pwa-install" type="button" class="btn compact">添加到桌面</button></div><p id="pwa-instructions" hidden></p></section>'''
pwa = html.replace('</head>',head+'</head>',1).replace('<p id="settings-error"',section+'<p id="settings-error"',1).replace('</body>','<script>'+ (root/'pwa_client.js').read_text(encoding='utf-8')+'</script>\n</body>',1)
(out/'pwa'/'index.html').write_text(pwa,encoding='utf-8')
print('Built offline HTML and PWA index')
