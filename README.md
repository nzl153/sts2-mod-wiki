# 尖塔 Mod 图鉴

- 先把 `tools/paths.example.json` 复制成 `tools/paths.local.json`，填上各 mod 源码仓库的路径
- 数据：`python tools/extract.py [kakarot aurora gohan]`，从各 mod 仓库导出到 `site/data/*.js`，卡图转 webp 放 `site/art/`
- 手写内容（介绍、机制、控制台速查）：`site/content.js`
- 本地预览：在 `site` 目录跑 `python -m http.server 4350`，打开 http://127.0.0.1:4350
- 纯静态，整个 `site` 目录直接丢到任何静态托管就能用
- 攻略和制作笔记：写在 `写这里/` 的 md 文件里，然后跑 `python tools/extract.py --text`，写了内容的会自动出现「攻略」「制作笔记」标签页
- 常见问题：`写这里/常见问题.md`，导航栏「常见问题」页
- 各角色概览页的数值速查表写在 `site/content.js` 的 `tables` 里（数值来自源码，改 mod 数值后要手动同步）
