(() => {
  "use strict";
  if (window.emAnalyticsEventsInitialized) return;
  window.emAnalyticsEventsInitialized = true;

  // Only these campaign labels may leave the browser. Never persist a URL,
  // referrer, arbitrary query value, email address, or contact-form content.
  const campaignValues = {
    utm_source: ["em_sales", "line", "instagram", "facebook", "x", "tiktok"],
    utm_medium: ["email", "social"],
    utm_campaign: ["manufacturing_initial", "logistics_initial", "online_consultation", "em_sns"],
  };
  const campaignKey = "em_campaign_attribution_v1";
  const sanitizeCampaign = (value) => {
    const clean = {};
    for (const [key, allowed] of Object.entries(campaignValues)) {
      if (value && allowed.includes(value[key])) clean[key] = value[key];
    }
    if (clean.utm_campaign === "em_sns" && clean.utm_source === "facebook" &&
        clean.utm_medium === "social" && ["quote","shipping","trial"].includes(value.utm_content)) {
      clean.utm_content = value.utm_content;
    }
    return clean.utm_source && clean.utm_medium ? clean : {};
  };
  let campaign = {};
  try {
    campaign = sanitizeCampaign(JSON.parse(sessionStorage.getItem(campaignKey) || "null"));
  } catch (_) { /* Storage may be unavailable in private browsing. */ }
  const query = new URLSearchParams(window.location.search);
  const incoming = sanitizeCampaign(Object.fromEntries(
    [...Object.keys(campaignValues), "utm_content"].map(key => [key, query.getAll(key).length===1 ? query.get(key) : null])
  ));
  if (incoming.utm_source && !window.emTrafficExcluded) {
    campaign = incoming;
    try { sessionStorage.setItem(campaignKey, JSON.stringify(campaign)); } catch (_) {}
  }
  window.emCampaignAttribution = window.emTrafficExcluded ? {} : campaign;

  const send = (name, parameters = {}) => {
    if (window.emTrafficExcluded || typeof window.gtag !== "function") return;
    try {
      window.gtag("event", name, {
        page_path: window.location.pathname,
        ...parameters,
      });
    } catch (_) { /* Analytics must never prevent navigation or an inquiry. */ }
  };

  // Only known, unambiguous campaigns and YYYYMMDD group tags go to GA4.
  const salesMail = incoming.utm_source === "em_sales" && incoming.utm_medium === "email" &&
    ["manufacturing_initial", "logistics_initial"].includes(incoming.utm_campaign) &&
    ["utm_source", "utm_medium", "utm_campaign"].every(key => query.getAll(key).length === 1);
  const batch = salesMail && query.getAll("utm_content").length === 1 &&
    /^(20[0-9]{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12][0-9]|3[01]))_([ab])$/.exec(query.get("utm_content"));
  const salesFields = salesMail ? {
    sales_industry: incoming.utm_campaign.split("_")[0],
    ...(batch ? { sales_send_date: batch[1], sales_group: batch[2].toUpperCase() } : {})
  } : {};
  if (salesMail && window.emTrafficExcluded !== true) send("sales_email_visit", salesFields);

  // Only the 60s comparison video. Attribute the incoming link, not a previous visit.
  const original = document.querySelector(
    '#em-compare-player video[data-src="em-sales-comparison-20261218.mp4"],' +
    'article video[src="../em-sales-comparison-20261218.mp4"]'
  );
  if (original) {
    const group = salesMail && incoming.utm_campaign === "manufacturing_initial" ? "mfg"
      : salesMail && incoming.utm_campaign === "logistics_initial" ? "logistics" : "site";
    const track = stage => {
      if (window.emTrafficExcluded === true) return;
      send("em_video_" + group + "_" + stage, {
        ...salesFields,
        video_title: "em_sales_comparison_60s",
        video_provider: "em_planning",
        video_duration: 60,
        video_current_time: Math.floor(original.currentTime)
      });
      if (group === "mfg" && typeof emVideoSignal === "function") emVideoSignal(stage);
    };
    let started = false, halfway = false, last = null;
    // Count distinct seconds of the video actually played, ignoring skips,
    // buffering, and repeated portions. Keep all state in memory only.
    const seconds = new Set();
    const reset = () => {
      started = halfway = false;
      last = null;
      seconds.clear();
    };
    const sample = () => {
      if (!started || original.seeking || last === null) return;
      const now = original.currentTime;
      for (let s = Math.floor(last) + 1; s <= Math.min(now, 60); s++) seconds.add(s);
      last = now;
      if (!halfway && seconds.size >= 30) {
        halfway = true;
        track("30s");
      }
    };
    original.addEventListener("playing", () => {
      last = original.currentTime;
      if (started) return;
      started = true;
      track("start");
    });
    original.addEventListener("timeupdate", sample);
    original.addEventListener("seeking", () => { last = null; });
    original.addEventListener("seeked", () => {
      if (started && !original.paused) last = original.currentTime;
    });
    original.addEventListener("ended", () => {
      sample();
      if (started && seconds.size >= 59) track("complete");
      reset();
    });
    original.closest("dialog")?.addEventListener("close", reset);
  }
  const bookingUrl = "https://timerex.net/s/em.planning801_031e/280def43";
  document.addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest("a[href]");
    if (!link) return;
    const href = link.getAttribute("href") || "";
    let url;
    try { url = new URL(href, window.location.href); } catch (_) { return; }
    const onlineSection = url.origin === window.location.origin && url.hash === "#online-consultation";
    const externalBooking = !url.search && !url.hash && url.href.replace(/\/$/, "") === bookingUrl;
    const link_location = link.closest("[data-consultation]") ? "article_intro"
      : link.closest(".article-cta") ? "article_end"
      : link.closest("header") ? "header"
      : link.closest("footer") ? "footer" : "content";
    if (externalBooking || onlineSection) {
      // A click is not a completed booking. Keep the steps distinguishable.
      send("booking_click", {
        cta_id: "online_consultation",
        booking_step: externalBooking ? "external_calendar" : "consultation_section",
        link_location,
      });
    } else if (href.startsWith("tel:")) {
      const method = href.includes("07012696477") ? "mobile" : "office";
      send("phone_click", { contact_method: method, cta_id: `phone_${method}`, link_location });
    } else if (href.startsWith("mailto:")) {
      send("email_click", { contact_method: "email", cta_id: "email", link_location });
    } else if (href.startsWith("https://line.me/")) {
      send("line_click", { contact_method: "line", cta_id: "line", link_location });
    } else if (href === "#consult" || href.endsWith("#inquiry-form") || link.hasAttribute("data-plan")) {
      const entry = url.searchParams.get("entry");
      const topic = link.getAttribute("data-em-topic");
      if (["scope", "case", "trial"].includes(topic)) {
        send("consultation_click", { cta_id: "price_" + topic, link_location });
        send("price_consult_" + topic, { link_location });
        return;
      }
      send("consultation_click", { cta_id: ["case","price","sales","team","trial"].includes(entry) ? entry : "inquiry_form", link_location });
    } else if (/contact\.html(?:$|[?#])/.test(href)) {
      // Retain the legacy parameter, with a fixed label instead of DOM text.
      send("contact_page_click", { link_text: "お問い合わせ", cta_id: "contact_page", link_location });
    }
  });
  if ("IntersectionObserver" in window) {
    const pricing = document.querySelector("[data-pricing]");
    if (pricing) {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          send("pricing_view", { section_id: "plans" });
          observer.disconnect();
        }
      }, { threshold: 0 });
      observer.observe(pricing);
    }
  }
})();
