CT Studio 1.1 — PWA + 离线 HTML
=================================
基线：CT Studio 1.0 完整工程。保留计时、报表、数据导出、手机双页与桌面总览；本次只增加 PWA 适配和版本标识。

一、电脑离线版
直接双击 CT_Studio_v1.1_Offline.html，建议 Edge / Chrome。无需安装 Python、Node.js 或启动服务器。

二、手机 PWA 版（不是微信小程序或 APK）
1. 将 pwa 文件夹的全部内容部署到公司允许的 HTTPS 静态站点的独立路径，例如 /ct-studio/（路径末尾 /）。不要只上传 index.html。
2. 确认 index.html、manifest.webmanifest、sw.js 和 icons 子目录都可由同一 HTTPS 地址访问。建议 sw.js 和 manifest.webmanifest 使用 Cache-Control: no-cache；manifest MIME 类型可配置为 application/manifest+json，sw.js 为 text/javascript 或 application/javascript。服务器应避免将不存在的脚本/图标重写为 HTML。
3. 手机浏览器打开该地址，点击测量设置，找到“手机桌面应用 / PWA”，确认显示“离线缓存已就绪”。
4. iPhone：Safari → 分享 → 添加到主屏幕（如有“以网页 App 打开”选项，请开启）→ 添加。
   Android：支持 PWA 的 Chrome 或其他兼容浏览器 → 安装应用 / 添加到主屏幕；浏览器支持时也可用设置中的安装按钮。不同浏览器的菜单名称和安装能力可能不同。
5. 打开桌面 CT Studio 图标，再断网重新打开，记录一条测试数据，关闭并重新打开确认数据保留。正式现场测量前完成此验收。

三、电脑本地 PWA 预览（可选）
如果已经安装 Python 3，可双击 Preview_PWA_Windows.bat，或在此目录运行 python -m http.server 8765 --bind 127.0.0.1 --directory pwa，再访问 http://127.0.0.1:8765/ 。仅用于电脑本地调试；手机访问普通 HTTP 局域网 IP 不满足 PWA 完整安装的安全上下文要求。正式手机安装需由有权限的管理员提供 HTTPS 地址。

四、数据与更新
- 数据存于浏览器本地存储，不上传测量记录。未添加服务器、账户、遥测或第三方依赖。首次获取 PWA 静态文件仍需要联网。
- HTML 文件版、不同域名、不同设备/浏览器以及部分手机独立应用的本地数据可能隔离。先在旧版导出 JSON，再在新版导入。导入保留原有批次并创建副本。定期备份；浏览器清除网站数据、卸载或系统清理存储可能使数据或离线缓存丢失。
- 锁屏或切到其他应用时沿用 1.0 的自动暂停规则；回到计时界面后手动继续。
- PWA 使用有版本号的 Service Worker 预缓存全部静态文件。发布新版本时需更新 sw.js 的 BUILD 值；旧窗口仍打开时不会强制刷新，结束测量、保存后关闭所有该站点的窗口并重开以启用新版。保持部署 URL 和存储结构稳定，更新前备份 JSON。
- 默认图标为中性 CT 秒表图标；本次未加入未经核验的 Bosch Logo，保留原有配色。

五、源代码与构建
source/ 内保留业务源码与新增 pwa_client.js。Python 3 运行 source/build.py 可生成两个 HTML（图标、manifest 与 SW 随 pwa 文件夹交付）。改变缓存资源时须同步 bump sw.js 的 BUILD；仅更新业务版本标识不会自动更改缓存版本。

六、验证范围
通过：HTML 元素 ID 唯一性检查、内嵌 JS / SW 语法检查、manifest 与图标尺寸和资源路径检查。
未完成：当前运行环境的 Chromium 管理策略阻止 localhost 与 file:// 导航，无法验证真实浏览器启动、PWA 安装、离线重启、实体手机行为。未将这些标记为通过。部署后请按第二节第 5 步验收。
