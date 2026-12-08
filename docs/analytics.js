/* Umami Cloud: manual views of rendered routes; never send raw URLs or clipboard data. */
window.wikiAnalytics = (() => {
  const website = "d14d23bb-0047-4b69-83ba-3f5dce650f4c";
  const trackerUrl = "https://cloud.umami.is/script.js";
  const key = "sts2-wiki-analytics-opt-out";
  const privacy = {
    zh: ["隐私：本站使用 Umami 的无 Cookie 统计，记录页面访问、复制次数、来源网站、设备类型和大致地区。不发送搜索内容、复制文本或账户身份。", "Umami 隐私政策", "关闭统计", "重新启用统计", "浏览器已关闭统计。"],
    en: ["Privacy: This site uses cookieless Umami analytics for page views, copy counts, referring sites, device types and approximate location. We do not send search terms, copied text or account identities.", "Umami privacy policy", "Disable analytics", "Enable analytics", "Analytics disabled by your browser preference."],
    ja: ["プライバシー：このサイトは Cookie を使わない Umami で、ページ閲覧、コピー回数、参照元サイト、端末の種類、おおまかな地域を集計します。検索語、コピーした内容、アカウント情報は送信しません。", "Umami プライバシーポリシー", "アクセス解析を無効にする", "アクセス解析を有効にする", "ブラウザーの設定によりアクセス解析は無効です。"],
    ko: ["개인정보 보호: 이 사이트는 쿠키 없는 Umami로 페이지 조회, 복사 횟수, 유입 사이트, 기기 유형, 대략적인 지역을 집계합니다. 검색어, 복사한 내용, 계정 정보는 전송하지 않습니다.", "Umami 개인정보 처리방침", "통계 끄기", "통계 켜기", "브라우저 설정에 따라 통계가 꺼져 있습니다."],
    ru: ["Конфиденциальность: сайт использует Umami без cookie для подсчёта просмотров и копирований, определения сайтов-источников, типов устройств и примерного региона. Поисковые запросы, скопированный текст и данные аккаунтов не передаются.", "Политика конфиденциальности Umami", "Отключить статистику", "Включить статистику", "Статистика отключена настройкой браузера."],
  };
  const browserOptOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || window.doNotTrack === "1";
  let optedOut = false;
  try { optedOut = localStorage.getItem(key) === "1"; } catch {}
  let loading, current, last;
  const pending = [];
  const enabled = () => website && trackerUrl && location.hostname === "nzl153.github.io" && !optedOut && !browserOptOut;
  function origin(referrer) {
    try {
      const ref = new URL(referrer);
      return /^https?:$/.test(ref.protocol) && ref.origin !== location.origin ? ref.origin : "";
    } catch { return ""; }
  }
  const referrer = origin(document.referrer);

  function send({ language, path }, name) {
    // Only allow these fields. No URL query, raw hash, title, form, or identity values.
    void window.umami.track(props => ({
      website, hostname: location.hostname, language, screen: props.screen,
      url: path, referrer, title: path.slice("/sts2-mod-wiki/".length),
      ...(name ? { name } : {})
    }))?.catch(() => {});
  }
  function flush() {
    if (!enabled() || !window.umami) return;
    for (const [page, name] of pending.splice(0)) send(page, name);
  }
  function record(name) {
    if (!enabled() || !current) return;
    if (pending.length < 32) pending.push([current, name]);
    start();
  }
  function start() {
    if (!enabled()) return;
    if (window.umami) { flush(); return; }
    if (loading) return;
    loading = document.createElement("script");
    loading.src = trackerUrl;
    loading.referrerPolicy = "no-referrer";
    loading.dataset.websiteId = website;
    loading.dataset.autoTrack = "false";
    loading.dataset.domains = "nzl153.github.io";
    loading.onload = flush;
    document.head.append(loading);
  }
  function renderPrivacy(language) {
    const [notice, policyLabel, disable, enable, blocked] = privacy[language];
    const footer = document.getElementById("wiki-privacy");
    const policy = document.createElement("a");
    policy.href = "https://umami.is/privacy";
    policy.textContent = policyLabel;
    footer.replaceChildren(notice + " ", policy, " ");
    if (browserOptOut) { footer.append(blocked); return; }
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.textContent = optedOut ? enable : disable;
    toggle.onclick = () => {
      optedOut = !optedOut;
      // Preserve the setting across pages; this isn't an analytics identifier.
      try { localStorage.setItem(key, optedOut ? "1" : "0"); } catch {}
      pending.length = 0;
      renderPrivacy(language);
      footer.querySelector("button")?.focus();
      if (!optedOut) record();
    };
    footer.append(toggle);
  }

  return {
    privacy: renderPrivacy,
    page(language, page) {
      current = { language, path: `/sts2-mod-wiki/${language}/${page}` };
      if (last === current.path) return;
      last = current.path;
      record();
    },
    copy() { record("console_copy"); },
  };
})();
