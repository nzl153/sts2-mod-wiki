# 尖塔 Mod 图鉴

- 先把 `tools/paths.example.json` 复制成 `tools/paths.local.json`，填上各 mod 源码仓库的路径
- 数据：`python tools/extract.py [kakarot aurora gohan]`，从各 mod 仓库按 中/英/日/韩/俄 导出到 `docs/data/<mod>.<语言>.js`（mod 没有的语言用英语代替），卡图转 webp 放 `docs/art/`
- 共用信息（链接、配色）：`docs/content.js`；各语言的界面文字、介绍、机制、数值表、控制台速查：`docs/i18n/<语言>.js`
- 改了数据或文字后把 `content.js` 里的 `VER` 和 `index.html` 里的 `?v=` 加一，免得浏览器用旧缓存
- 本地预览：在 `docs` 目录跑 `python -m http.server 4350`，打开 http://127.0.0.1:4350
- 纯静态，网站在 `docs` 目录，GitHub Pages 直接从这里发布
- 攻略和制作笔记：写在 `写这里/` 的 md 文件里，然后跑 `python tools/extract.py --text`，写了内容的会自动出现「攻略」「制作笔记」标签页
- 译文放在 `写这里/en|ja|ko|ru/`，和中文同名；缺哪篇译文就先用英语、再用中文顶上。改了中文记得同步译文
- 常见问题：`写这里/常见问题.md`，导航栏「常见问题」页
- 各角色概览页的数值速查表写在 `docs/i18n/<语言>.js` 的 `tables` 里（数值来自源码，改 mod 数值后要手动同步）
