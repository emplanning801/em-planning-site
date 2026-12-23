// Load before Google Analytics. A preview visit stays in this tab only.
(() => {
  const key = "em_preview_tab_v1";
  const params = new URLSearchParams(location.search);
  let excluded = params.has("em_preview") || params.get("utm_source") === "em_test" ||
    !["em-planning.co.jp","www.em-planning.co.jp"].includes(location.hostname);
  try {
    if (excluded) sessionStorage.setItem(key, "1");
    excluded ||= sessionStorage.getItem(key) === "1";
    if (excluded) sessionStorage.removeItem("em_campaign_attribution_v1");
  } catch (_) {}
  window.emTrafficExcluded = excluded;
  if (excluded) {
    document.addEventListener("DOMContentLoaded", () => {
      const note = document.createElement("aside");
      note.style.cssText = "padding:12px 16px;background:#fff3d7;color:#162e40;font:15px/1.6 sans-serif;text-align:center";
      note.textContent = "確認用画面です。このタブではアクセス解析・動画計測・フォーム送信を停止しています。";
      document.body.prepend(note);
    }, {once:true});
    return;
  }
  // The homepage strips its private fragment before calling this function.
  window.emLaunchAnalytics = () => {
    if (window.emTrafficExcluded || window.gtag || /^#video(?:~|%7e)/i.test(location.hash)) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", "G-Y7NQBYMKG2");
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=G-Y7NQBYMKG2";
    document.head.appendChild(tag);
  };
})();
