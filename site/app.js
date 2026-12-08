const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const RARITY = { Basic: "基础", Common: "普通", Uncommon: "罕见", Rare: "稀有", Ancient: "先古", Token: "衍生", Curse: "诅咒", Status: "状态", Event: "事件", Starter: "初始", Shop: "商店", Boss: "Boss" };
const TYPE = { Attack: "攻击", Skill: "技能", Power: "能力", Status: "状态", Curse: "诅咒" };
const state = { rarity: "all", type: "all", q: "", up: false };

function modByKey(k) { return MODS.find(m => m.key === k); }

function nav(active) {
  $("#modnav").innerHTML = MODS.map(m =>
    `<a href="#/${m.key}" class="${m.key === active ? "on" : ""} ${m.soon ? "soon" : ""}">${m.name}${m.soon ? " · 制作中" : ""}</a>`).join("")
    + `<a href="#/faq" class="${active === "faq" ? "on" : ""}">常见问题</a>`;
}

function setAccent(c) { document.documentElement.style.setProperty("--accent", c); }

/* ---------- 首页 ---------- */
function home() {
  nav(null);
  setAccent("#1e1c1a");
  app.innerHTML = `
    <div class="home-head">
      <h1>尖塔 Mod 图鉴</h1>
      <p>《杀戮尖塔2》自制角色 mod 的卡牌、遗物、机制和控制台 ID。数据直接从 mod 源码导出，跟游戏内一致。</p>
    </div>
    <div class="mods">${MODS.map(tile).join("")}</div>
    <div class="howto">
      <h3>控制台速查</h3>
      <div class="cmds">${CONSOLE_TIPS.map(([a, b]) => `<div><b>${a}</b><code>${esc(b)}</code></div>`).join("")}</div>
    </div>`;
}

function tile(m) {
  if (m.soon) {
    return `<a class="mod-tile soon" href="#/${m.key}" style="--c:${m.accent}"><span class="big">?</span>
      <div class="meta"><div class="en">${m.en}</div><h2>${m.name}</h2><p>${m.intro}</p><span class="more">后续计划 →</span></div></a>`;
  }
  const d = WIKI[m.key];
  return `<a class="mod-tile ${m.key}" href="#/${m.key}" style="--c:${m.accent}">
    <img src="${m.hero}" alt="" loading="lazy"><div class="scrim"></div>
    <div class="meta"><div class="en">${m.en}</div><h2>${m.name}</h2><p>${m.intro}</p>
    <div class="count"><span><b>${d.cards.length}</b>卡牌</span><span><b>${d.relics.length}</b>遗物</span><span><b>${d.powers.length}</b>能力</span></div></div></a>`;
}

/* ---------- 角色页 ---------- */
function modPage(key, tab) {
  const m = modByKey(key), d = WIKI[key];
  if (m && m.soon) return soonPage(m);
  if (!m || !d) return home();
  nav(key);
  setAccent(m.accent);
  tab = tab || "overview";
  const w = (window.WRITINGS || {})[key] || {};
  const tabs = [["overview", "概览"], ...(w.guide ? [["guide", "攻略"]] : []), ["cards", "卡牌", d.cards.length], ["relics", "遗物", d.relics.length], ["powers", "能力", d.powers.length], ["console", "控制台 ID"], ...(w.notes ? [["notes", "制作笔记"]] : [])];
  if (!tabs.some(t => t[0] === tab)) tab = "overview";
  app.innerHTML = `
    <div class="mod-head ${key}">
      <div>
        <div class="en">${m.en}</div><h1>${m.name}</h1><p>${m.intro}</p>
        <div class="links"><a class="btn primary" href="${m.workshop}" target="_blank" rel="noopener">Steam 创意工坊</a>
        ${m.source ? `<a class="btn" href="${m.source}" target="_blank" rel="noopener">源码仓库</a>` : ""}
        <a class="btn" href="#/${key}/cards">看全部卡牌</a></div>
      </div>
      <div class="art"><img src="${m.hero}" alt=""></div>
    </div>
    <div class="tabs">${tabs.map(([k, n, c]) => `<button class="${k === tab ? "on" : ""}" data-tab="${k}">${n}${c ? `<small>${c}</small>` : ""}</button>`).join("")}</div>
    <section class="pane" id="pane"></section>`;
  app.querySelectorAll(".tabs button").forEach(b => b.onclick = () => { location.hash = `#/${key}/${b.dataset.tab}`; });
  const article = html => () => { $("#pane").innerHTML = `<article class="prose">${html}</article>`; };
  ({ overview, cards, relics, powers, console: consolePane, guide: article(w.guide), notes: article(w.notes) })[tab](m, d);
}

function overview(m, d) {
  const rare = d.cards.filter(c => c.rarity === "Rare" && c.art).slice(0, 6);
  $("#pane").innerHTML = `
    <div class="h-sec">核心机制</div>
    <div class="mech">${m.mechanics.map(([t, p]) => `<div><h4>${t}</h4><p>${p}</p></div>`).join("")}</div>
    ${(m.tables || []).map(tableHtml).join("")}
    <div class="h-sec">部分稀有牌</div>
    <div class="grid">${rare.map((c, i) => cardHtml(c, i)).join("")}</div>`;
  bindCards(d.cards);
}

function tableHtml(t) {
  return `<div class="h-sec">${t.title}</div>
    ${t.note ? `<p class="t-note">${t.note}</p>` : ""}
    ${t.rows ? `<div class="tbl-wrap"><table class="tbl"><thead><tr>${t.head.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
    ${t.foot ? `<p class="t-note">${t.foot}</p>` : ""}`;
}

function soonPage(m) {
  nav(m.key);
  setAccent(m.accent);
  const plan = ((window.WRITINGS || {})[m.key] || {}).plan || "";
  app.innerHTML = `<div class="home-head"><div class="en-tag">${m.en} · 制作中</div><h1>${m.name}</h1></div>
    <article class="prose">${plan}</article>`;
}

function faqPage() {
  nav("faq");
  setAccent("#1e1c1a");
  const html = (window.WRITINGS || {})._faq || "";
  app.innerHTML = `<div class="home-head"><h1>常见问题</h1><p>安装、联机、兼容和其他问题。没找到答案的话，欢迎在工坊评论区留言。</p></div>
    <article class="prose faq">${html}</article>`;
}

function cards(m, d) {
  const rarities = ["all", ...new Set(d.cards.map(c => c.rarity))];
  const types = ["all", ...new Set(d.cards.map(c => c.type))];
  if (!rarities.includes(state.rarity)) state.rarity = "all";
  if (!types.includes(state.type)) state.type = "all";
  $("#pane").innerHTML = `
    <div class="filters">
      <div class="seg" id="f-r">${rarities.map(r => `<button data-v="${r}">${r === "all" ? "全部" : RARITY[r] || r}</button>`).join("")}</div>
      <div class="seg" id="f-t">${types.map(t => `<button data-v="${t}">${t === "all" ? "全部类型" : TYPE[t] || t}</button>`).join("")}</div>
      <input class="search" id="q" placeholder="搜卡名或描述" value="${esc(state.q)}">
      <label class="toggle ${state.up ? "on" : ""}" id="up"><i></i>升级后</label>
      <span class="result-count" id="cnt"></span>
    </div>
    <div class="grid" id="grid"></div>`;
  const draw = () => {
    $("#f-r").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === state.rarity));
    $("#f-t").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === state.type));
    $("#up").classList.toggle("on", state.up);
    const q = state.q.trim().toLowerCase();
    const list = d.cards.filter(c => (state.rarity === "all" || c.rarity === state.rarity)
      && (state.type === "all" || c.type === state.type)
      && (!q || (c.title + c.title_en + c.desc.replace(/<[^>]+>/g, "")).toLowerCase().includes(q)));
    $("#grid").innerHTML = list.length ? list.map((c, i) => cardHtml(c, i)).join("") : `<div class="empty">没有符合条件的牌</div>`;
    $("#cnt").textContent = `${list.length} 张`;
    bindCards(list);
  };
  $("#f-r").onclick = e => { if (e.target.dataset.v) { state.rarity = e.target.dataset.v; draw(); } };
  $("#f-t").onclick = e => { if (e.target.dataset.v) { state.type = e.target.dataset.v; draw(); } };
  $("#q").oninput = e => { state.q = e.target.value; draw(); };
  $("#up").onclick = () => { state.up = !state.up; draw(); };
  draw();
}

function costOf(c, up) {
  const v = up && c.cost_up != null ? c.cost_up : c.cost;
  return v === -1 ? "" : v === null || v === undefined ? "X" : v;
}

function cardHtml(c, i) {
  const up = state.up;
  const cost = costOf(c, up);
  return `<button class="card" data-id="${c.id}" data-r="${c.rarity}" style="--i:${Math.min(i, 30)}">
    <div class="art ${c.art ? "" : "none"}">${c.art ? `<img src="${c.art}" alt="" loading="lazy">` : "无卡图"}</div>
    ${cost !== "" ? `<span class="cost">${cost}</span>` : ""}
    <div class="body"><h3>${esc(c.title)}${up ? '<span class="up">+</span>' : ""}</h3>
    <div class="tag">${RARITY[c.rarity] || c.rarity} · ${TYPE[c.type] || c.type}</div>
    <div class="desc">${up ? c.desc_up : c.desc}</div></div></button>`;
}

function bindCards(list) {
  app.querySelectorAll(".card").forEach(el => el.onclick = () => openCard(list.find(c => c.id === el.dataset.id)));
}

function relics(m, d) {
  $("#pane").innerHTML = `<div class="list">${d.relics.map((r, i) => `
    <button class="row" data-id="${r.id}" style="--i:${i}">
      ${r.art ? `<img src="${r.art}" alt="" loading="lazy">` : '<div class="ph"></div>'}
      <div><h3>${esc(r.title)}</h3><div class="tag">${RARITY[r.rarity] || r.rarity || "遗物"}</div><p>${r.desc}</p></div></button>`).join("")}</div>`;
  app.querySelectorAll(".row").forEach(el => el.onclick = () => openRelic(d.relics.find(r => r.id === el.dataset.id)));
}

function powers(m, d) {
  $("#pane").innerHTML = `
    <div class="filters"><input class="search" id="q" placeholder="搜能力名或说明"><span class="result-count" id="cnt"></span></div>
    <div class="list" id="pl"></div>`;
  const draw = q => {
    const list = d.powers.filter(p => !q || (p.title + p.desc).includes(q));
    $("#pl").innerHTML = list.map((p, i) => `<div class="row text" style="--i:${Math.min(i, 30)}"><div><h3>${esc(p.title)}</h3><p>${p.desc || "—"}</p></div></div>`).join("");
    $("#cnt").textContent = `${list.length} 个`;
  };
  $("#q").oninput = e => draw(e.target.value.trim());
  draw("");
}

function consolePane(m, d) {
  const rows = (items, cmd) => items.map(x => `<tr><td>${esc(x.title)}</td><td><button class="copy" data-copy="${cmd} ${x.id}">${cmd} ${x.id}</button></td></tr>`).join("");
  $("#pane").innerHTML = `
    <div class="cmds">${CONSOLE_TIPS.map(([a, b]) => `<div><b>${a}</b><code>${esc(b)}</code></div>`).join("")}</div>
    <div class="h-sec">卡牌（点一下复制命令）</div><table class="idtable">${rows(d.cards, "card")}</table>
    <div class="h-sec">遗物</div><table class="idtable">${rows(d.relics, "relic")}</table>
    <div class="h-sec">能力（命令末尾加层数）</div><table class="idtable">${rows(d.powers, "power")}</table>`;
}

/* ---------- 详情抽屉 ---------- */
function openSheet(html) {
  const sheet = $("#sheet");
  sheet.innerHTML = `<button class="close" aria-label="关闭">×</button>` + html;
  sheet.scrollTop = 0;
  sheet.classList.add("on"); $("#backdrop").classList.add("on");
  sheet.setAttribute("aria-hidden", "false");
  $(".close", sheet).onclick = closeSheet;
}
function closeSheet() {
  $("#sheet").classList.remove("on"); $("#backdrop").classList.remove("on");
  $("#sheet").setAttribute("aria-hidden", "true");
}
$("#backdrop").onclick = closeSheet;
addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

function openCard(c) {
  const cb = costOf(c, false), cu = costOf(c, true);
  openSheet(`
    <div class="art">${c.art ? `<img src="${c.art}" alt="">` : ""}</div>
    <div class="in">
      <h2>${esc(c.title)}</h2>
      <div class="sub">${esc(c.title_en)} · ${RARITY[c.rarity] || c.rarity} · ${TYPE[c.type] || c.type}${cb !== "" ? ` · ${cb === cu ? cb : cb + " → " + cu} 费` : ""}</div>
      <div class="face"><b>效果</b><div>${c.desc}</div></div>
      ${c.desc_up !== c.desc || cb !== cu ? `<div class="face"><b>升级后</b><div>${c.desc_up}</div></div>` : ""}
      <div class="face"><b>控制台</b><button class="copy" data-copy="card ${c.id}">card ${c.id}</button></div>
    </div>`);
}

function openRelic(r) {
  openSheet(`
    <div class="relic-art">${r.art ? `<img src="${r.art}" alt="">` : ""}</div>
    <div class="in">
      <h2>${esc(r.title)}</h2><div class="sub">${RARITY[r.rarity] || r.rarity || "遗物"}</div>
      <div class="face"><b>效果</b><div>${r.desc}</div></div>
      ${r.flavor ? `<div class="face"><b>描述</b><div>${r.flavor}</div></div>` : ""}
      <div class="face"><b>控制台</b><button class="copy" data-copy="relic ${r.id}">relic ${r.id}</button></div>
    </div>`);
}

/* ---------- 复制 ---------- */
let toastTimer;
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); } catch { /* 文件协议下可能没有权限 */ }
  b.classList.add("done"); setTimeout(() => b.classList.remove("done"), 900);
  const t = $("#toast"); t.textContent = `已复制：${b.dataset.copy}`; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 1400);
});

/* ---------- 路由 ---------- */
function route() {
  closeSheet();
  const [, key, tab] = location.hash.replace(/^#/, "").split("/");
  if (key === "faq") faqPage(); else if (key) modPage(key, tab); else home();
  scrollTo({ top: 0 });
}
addEventListener("hashchange", route);
route();
