// 各语言共用的 mod 信息。文字（名字、介绍、机制、数值表、界面）在 i18n/<语言>.js；卡牌/遗物/能力由 tools/extract.py 生成。
window.MODS = [
  {
    key: "kakarot",
    en: "Kakarot",
    accent: "#d4602a",
    hero: "art/hero/kakarot.webp",
    workshop: "https://steamcommunity.com/sharedfiles/filedetails/?id=3749037087",
    source: "https://github.com/nzl153/kakarot-mod-source",
  },
  {
    key: "aurora",
    en: "Aurora",
    accent: "#6a4fa3",
    hero: "art/hero/aurora.webp",
    workshop: "https://steamcommunity.com/sharedfiles/filedetails/?id=3772711396",
    source: "https://github.com/nzl153/aurora-mod-source",
  },
  { key: "gohan", en: "Gohan", accent: "#3f5d8c", hero: null, soon: true },
];

window.LANGS = [["zh", "中文", "中"], ["en", "English", "EN"], ["ja", "日本語", "日"], ["ko", "한국어", "한"], ["ru", "Русский", "RU"]];
window.TEXT = {};
window.VER = 4; // 改了数据或文字就加一，避免浏览器拿旧缓存
