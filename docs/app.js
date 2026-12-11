const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const state = { rarity: "all", type: "all", q: "", up: false };

/* ---------- 语言 ---------- */
const LANG_KEYS = LANGS.map(l => l[0]);
let lang = localStorage.getItem("lang");
if (!LANG_KEYS.includes(lang)) {
  const nav0 = (navigator.language || "en").toLowerCase();
  lang = LANG_KEYS.find(k => nav0.startsWith(k)) || "en";
}
let T, U, RARITY, TYPE;
const loaded = new Set();
function loadScript(src) {
  if (loaded.has(src)) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = `${src}?v=${VER}`; s.onload = () => { loaded.add(src); ok(); }; s.onerror = fail;
    document.head.appendChild(s);
  });
}
async function setLang(l) {
  await Promise.all([`i18n/${l}.js?v=7`, `data/writings.${l}.js`, ...MODS.filter(m => !m.soon).map(m => `data/${m.key}.${l}.js`)].map(loadScript));
  lang = l; localStorage.setItem("lang", l);
  T = TEXT[l]; U = T.ui; RARITY = T.rarity; TYPE = T.type;
  document.documentElement.lang = T.html;
  document.title = U.brand;
  window.wikiAnalytics.privacy(l);
  $(".brand").textContent = U.brand;
  $("#lang").innerHTML = LANGS.map(([k, n, sh]) => `<button data-l="${k}" class="${k === l ? "on" : ""}" title="${n}"><span class="full">${n}</span><span class="short">${sh}</span></button>`).join("");
}
const W = key => WIKI[`${lang}/${key}`];
const writings = () => (window.WRITINGS || {})[lang] || {};

function modByKey(k) { const m = MODS.find(m => m.key === k); return m && { ...m, ...T.mods[k] }; }

function nav(active) {
  $("#modnav").innerHTML = MODS.map(m =>
    `<a href="#/${m.key}" class="${m.key === active ? "on" : ""} ${m.soon ? "soon" : ""}">${T.mods[m.key].name}${m.soon ? ` · ${U.soon}` : ""}</a>`).join("")
    + `<a href="#/faq" class="${active === "faq" ? "on" : ""}">${U.faq}</a>`;
}

function setAccent(c) { document.documentElement.style.setProperty("--accent", c); }

/* ---------- 首页 ---------- */
function home() {
  nav(null);
  setAccent("#1e1c1a");
  app.innerHTML = `
    <div class="home-head">
      <h1>${U.brand}</h1>
      <p>${U.homeDesc}</p>
    </div>
    <div class="mods">${MODS.map(m => tile(modByKey(m.key))).join("")}</div>
    <div class="howto">
      <h3>${U.consoleTips}</h3>
      <div class="cmds">${T.console.map(([a, b]) => `<div><b>${a}</b><code>${esc(b)}</code></div>`).join("")}</div>
    </div>`;
}

function tile(m) {
  if (m.soon) {
    return `<a class="mod-tile soon" href="#/${m.key}" style="--c:${m.accent}"><span class="big">?</span>
      <div class="meta"><div class="en">${m.en === m.name ? "" : m.en}</div><h2>${m.name}</h2><p>${m.intro}</p><span class="more">${U.planMore}</span></div></a>`;
  }
  const d = W(m.key);
  return `<a class="mod-tile ${m.key}" href="#/${m.key}" style="--c:${m.accent}">
    <img src="${m.hero}" alt="" loading="lazy"><div class="scrim"></div>
    <div class="meta"><div class="en">${m.en === m.name ? "" : m.en}</div><h2>${m.name}</h2><p>${m.intro}</p>
    <div class="count"><span><b>${d.cards.length}</b>${U.cards}</span><span><b>${d.relics.length}</b>${U.relics}</span><span><b>${d.powers.length}</b>${U.powers}</span></div></div></a>`;
}

/* ---------- 角色页 ---------- */
function modPage(key, tab) {
  const m = modByKey(key), d = W(key);
  if (m && m.soon) { soonPage(m); return m.key; }
  if (!m || !d) { home(); return ""; }
  nav(key);
  setAccent(m.accent);
  tab = tab || "overview";
  const w = writings()[key] || {};
  const tabs = [["overview", U.overview], ...(w.guide ? [["guide", U.guide]] : []), ["cards", U.cards, d.cards.length], ["relics", U.relics, d.relics.length], ["powers", U.powers, d.powers.length], ...(d.events?.length ? [["events", U.events, d.events.length]] : []), ["console", U.console], ...(w.notes ? [["notes", U.notes]] : [])];
  if (!tabs.some(t => t[0] === tab)) tab = "overview";
  app.innerHTML = `
    <div class="mod-head ${key}">
      <div>
        <div class="en">${m.en === m.name ? "" : m.en}</div><h1>${m.name}</h1><p>${m.intro}</p>
        <div class="links"><a class="btn primary" href="${m.workshop}" target="_blank" rel="noopener">${U.workshop}</a>
        ${m.source ? `<a class="btn" href="${m.source}" target="_blank" rel="noopener">${U.source}</a>` : ""}
        <a class="btn" href="#/${key}/cards">${U.allCards}</a></div>
        ${d.fallback && U.fallback ? `<p class="t-note">${U.fallback}</p>` : ""}
      </div>
      <div class="art"><img src="${m.hero}" alt=""></div>
    </div>
    <div class="tabs">${tabs.map(([k, n, c]) => `<button class="${k === tab ? "on" : ""}" data-tab="${k}">${n}${c ? `<small>${c}</small>` : ""}</button>`).join("")}</div>
    <section class="pane" id="pane"></section>`;
  app.querySelectorAll(".tabs button").forEach(b => b.onclick = () => { location.hash = `#/${key}/${b.dataset.tab}`; });
  const article = html => () => { $("#pane").innerHTML = `<article class="prose">${html}</article>`; };
  ({ overview, cards, relics, powers, events: eventsPane, console: consolePane, guide: article(w.guide), notes: article(w.notes) })[tab](m, d);
  return `${m.key}/${tab}`;
}

function overview(m, d) {
  const rare = d.cards.filter(c => c.rarity === "Rare" && c.art).slice(0, 6);
  $("#pane").innerHTML = `
    <div class="h-sec">${U.coreMech}</div>
    <div class="mech">${m.mechanics.map(([t, p]) => `<div><h4>${t}</h4><p>${p}</p></div>`).join("")}</div>
    ${(m.tables || []).map(tableHtml).join("")}
    <div class="h-sec">${U.someRares}</div>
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
  const plan = (writings()[m.key] || {}).plan || "";
  app.innerHTML = `<div class="home-head"><div class="en-tag">${m.en === m.name ? "" : m.en + " · "}${U.soon}</div><h1>${m.name}</h1></div>
    <article class="prose">${plan}</article>`;
}

function faqPage() {
  nav("faq");
  setAccent("#1e1c1a");
  const html = writings()._faq || "";
  app.innerHTML = `<div class="home-head"><h1>${U.faq}</h1><p>${U.faqDesc}</p></div>
    <article class="prose faq">${html}</article>`;
}

function cards(m, d) {
  const rarities = ["all", ...new Set(d.cards.map(c => c.rarity))];
  const types = ["all", ...new Set(d.cards.map(c => c.type))];
  if (!rarities.includes(state.rarity)) state.rarity = "all";
  if (!types.includes(state.type)) state.type = "all";
  $("#pane").innerHTML = `
    <div class="filters">
      <div class="seg" id="f-r">${rarities.map(r => `<button data-v="${r}">${r === "all" ? U.all : RARITY[r] || r}</button>`).join("")}</div>
      <div class="seg" id="f-t">${types.map(t => `<button data-v="${t}">${t === "all" ? U.allTypes : TYPE[t] || t}</button>`).join("")}</div>
      <input class="search" id="q" placeholder="${U.searchCards}" value="${esc(state.q)}">
      <label class="toggle ${state.up ? "on" : ""}" id="up"><i></i>${U.upgraded}</label>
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
    $("#grid").innerHTML = list.length ? list.map((c, i) => cardHtml(c, i)).join("") : `<div class="empty">${U.noCards}</div>`;
    $("#cnt").textContent = U.nCards(list.length);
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
    <div class="art ${c.art ? "" : "none"}">${c.art ? `<img src="${c.art}" alt="" loading="lazy">` : U.noArt}</div>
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
      <div><h3>${esc(r.title)}</h3><div class="tag">${RARITY[r.rarity] || r.rarity || U.relic}</div><p>${r.desc}</p></div></button>`).join("")}</div>`;
  app.querySelectorAll(".row").forEach(el => el.onclick = () => openRelic(d.relics.find(r => r.id === el.dataset.id)));
}

function powers(m, d) {
  $("#pane").innerHTML = `
    <div class="filters"><input class="search" id="q" placeholder="${U.searchPowers}"><span class="result-count" id="cnt"></span></div>
    <div class="list" id="pl"></div>`;
  const draw = q => {
    const list = d.powers.filter(p => !q || (p.title + p.desc).toLowerCase().includes(q.toLowerCase()));
    $("#pl").innerHTML = list.map((p, i) => `<div class="row text" style="--i:${Math.min(i, 30)}"><div><h3>${esc(p.title)}</h3><p>${p.desc || "—"}</p></div></div>`).join("");
    $("#cnt").textContent = U.nPowers(list.length);
  };
  $("#q").oninput = e => draw(e.target.value.trim());
  draw("");
}

function eventsPane(m, d) {
  const when = m.events || {};
  $("#pane").innerHTML = `${m.eventsNote ? `<p class="t-note">${m.eventsNote}</p>` : ""}
    <div class="events">${d.events.map((e, i) => `
      <article class="event" style="--i:${i}">
        <div class="ev-art">${e.art ? `<img src="${e.art}" alt="" loading="lazy">` : ""}<h3>${esc(e.title)}</h3></div>
        <div class="ev-body">
          ${when[e.id] ? `<div class="ev-when">${when[e.id]}</div>` : ""}
          <p class="ev-desc">${e.desc}</p>
          <ol class="ev-opts">${e.options.map(o => `
            <li class="${o.others ? "others" : ""}">
              <div class="ev-opt"><b>${esc(o.title)}</b>${o.others ? `<span class="ev-tag">${U.eventOthers}</span>` : ""}</div>
              <p>${o.desc}</p>
              ${o.result ? `<details><summary>${U.eventResult}</summary><p>${o.result}</p></details>` : ""}
            </li>`).join("")}</ol>
        </div>
      </article>`).join("")}</div>`;
}

function consolePane(m, d) {
  const key = x => [x.title, x.title_en, x.id].filter(Boolean).join(" ").toLowerCase();
  const rows = (items, cmd) => items.map(x => `<tr data-k="${esc(cmd + " " + key(x))}"><td>${esc(x.title)}</td><td><button class="copy" data-copy="${cmd} ${x.id}">${cmd} ${x.id}</button></td></tr>`).join("");
  const sec = (title, items, cmd) => `<section class="idsec"><div class="h-sec">${title}</div><table class="idtable">${rows(items, cmd)}</table></section>`;
  $("#pane").innerHTML = `
    <div class="cmds">${T.console.map(([a, b]) => `<div><b>${a}</b><code>${esc(b)}</code></div>`).join("")}</div>
    <div class="filters"><input class="search" id="q" placeholder="${U.searchConsole}"><span class="result-count" id="cnt"></span></div>
    ${sec(U.consoleCards, d.cards, "card")}${sec(U.consoleRelics, d.relics, "relic")}${sec(U.consolePowers, d.powers, "power")}
    <p class="t-note" id="none" hidden>${U.noResults}</p>`;
  const trs = [...$("#pane").querySelectorAll("tr[data-k]")];
  const draw = q => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    trs.forEach(tr => { const hit = words.every(w => tr.dataset.k.includes(w)); tr.hidden = !hit; n += hit; });
    $("#pane").querySelectorAll(".idsec").forEach(s => s.hidden = !s.querySelector("tr:not([hidden])"));
    $("#cnt").textContent = q ? U.nResults(n) : "";
    $("#none").hidden = n > 0;
  };
  $("#q").oninput = e => draw(e.target.value.trim());
}

/* ---------- 详情抽屉 ---------- */
function openSheet(html) {
  const sheet = $("#sheet");
  sheet.innerHTML = `<button class="close" aria-label="${U.close}">×</button>` + html;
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
      <div class="sub">${c.title_en && c.title_en !== c.title ? esc(c.title_en) + " · " : ""}${RARITY[c.rarity] || c.rarity} · ${TYPE[c.type] || c.type}${cb !== "" ? ` · ${U.cost(cb === cu ? cb : cb + " → " + cu)}` : ""}</div>
      <div class="face"><b>${U.effect}</b><div>${c.desc}</div></div>
      ${c.desc_up !== c.desc || cb !== cu ? `<div class="face"><b>${U.upgraded}</b><div>${c.desc_up}</div></div>` : ""}
      <div class="face"><b>${U.consoleCmd}</b><button class="copy" data-copy="card ${c.id}">card ${c.id}</button></div>
    </div>`);
}

function openRelic(r) {
  openSheet(`
    <div class="relic-art">${r.art ? `<img src="${r.art}" alt="">` : ""}</div>
    <div class="in">
      <h2>${esc(r.title)}</h2><div class="sub">${RARITY[r.rarity] || r.rarity || U.relic}</div>
      <div class="face"><b>${U.effect}</b><div>${r.desc}</div></div>
      ${r.flavor ? `<div class="face"><b>${U.flavor}</b><div>${r.flavor}</div></div>` : ""}
      <div class="face"><b>${U.consoleCmd}</b><button class="copy" data-copy="relic ${r.id}">relic ${r.id}</button></div>
    </div>`);
}

/* ---------- 复制 ---------- */
let toastTimer;
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); } catch { return; }
  window.wikiAnalytics.copy(b.dataset.copy);
  b.classList.add("done"); setTimeout(() => b.classList.remove("done"), 900);
  const t = $("#toast"); t.textContent = U.copied + b.dataset.copy; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 1400);
});

/* ---------- 路由 ---------- */
function route() {
  closeSheet();
  const [, key, tab] = location.hash.replace(/^#/, "").split("/");
  let page = "";
  if (key === "faq") { faqPage(); page = "faq"; }
  else if (key) page = modPage(key, tab);
  else home();
  window.wikiAnalytics.page(lang, page);
  scrollTo({ top: 0 });
}
addEventListener("hashchange", route);
$("#lang").onclick = async e => {
  const l = e.target.closest("[data-l]")?.dataset.l;
  if (l && l !== lang) { await setLang(l); route(); }
};
setLang(lang).then(route);
