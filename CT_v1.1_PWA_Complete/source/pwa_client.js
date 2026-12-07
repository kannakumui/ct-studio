(() => {
  'use strict';
  const button = document.getElementById('pwa-install');
  const status = document.getElementById('pwa-status');
  const instructions = document.getElementById('pwa-instructions');
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let promptEvent = null;
  let cached = false;
  let updateWaiting = false;
  let failed = false;
  const secure = window.isSecureContext && 'serviceWorker' in navigator && location.protocol !== 'file:';
  function render() {
    button.textContent = standalone() ? '安装说明' : promptEvent ? '安装 CT Studio' : '添加到桌面';
    status.textContent = !secure ? '需要 HTTPS（电脑测试可用 localhost）' : updateWaiting ? '新版已准备：结束测量后关闭所有应用窗口再打开' : failed ? '离线缓存未完成，请联网重试' : cached ? '离线缓存已就绪' : '正在准备离线缓存…';
  }
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptEvent = event; render(); });
  window.addEventListener('appinstalled', () => { promptEvent = null; render(); });
  matchMedia('(display-mode: standalone)').addEventListener?.('change', render);
  button.addEventListener('click', async () => {
    if (promptEvent && !standalone()) {
      const pending = promptEvent; promptEvent = null;
      try { await pending.prompt(); await pending.userChoice; } catch (_) { instructions.hidden = false; }
      render();
      return;
    }
    instructions.hidden = !instructions.hidden;
    instructions.textContent = !secure ? '请将 PWA 文件夹部署到 HTTPS 网站后再安装。电脑本地可通过 localhost 测试；手机访问普通局域网 HTTP 地址不能使用完整离线安装功能。' : standalone() ? '已在独立窗口中运行。离线缓存就绪后可断网使用；请定期导出 JSON 备份。' : ios ? '在 Safari 打开本站 → 分享 → 添加到主屏幕（如有“以网页 App 打开”选项，请开启）→ 添加。' : '在 Chrome / Edge 等支持的浏览器菜单中选择“安装应用”或“添加到主屏幕”。如果没有安装选项，请等待离线缓存就绪并检查浏览器支持情况。';
  });
  render();
  if (!secure) return;
  // Do not force an update or reload while a measurement may be running.
  navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'}).then(reg => {
    function inspectWaiting() { updateWaiting = !!reg.waiting && !!navigator.serviceWorker.controller; render(); }
    inspectWaiting();
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => { inspectWaiting(); if (worker.state === 'redundant' && !cached) { failed = true; render(); } });
    });
    navigator.serviceWorker.ready.then(() => { cached = true; failed = false; inspectWaiting(); });
    navigator.serviceWorker.addEventListener('controllerchange', () => { cached = true; failed = false; inspectWaiting(); });
    window.addEventListener('online', () => reg.update().catch(() => {}));
  }).catch(() => { failed = true; render(); });
})();
