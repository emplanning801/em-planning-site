(() => {
  "use strict";

  const form = document.getElementById("inquiry-form");
  if (!form) return;
  if (form.dataset.emInquiryInitialized) return;
  form.dataset.emInquiryInitialized = "true";

  const query = new URLSearchParams(location.search);
  const entry = query.get("entry");
  const topic = form.elements.namedItem("topic");
  const example = document.getElementById("inquiry-message-example");
  if (topic && example) {
    const examples = new Map([
      ["scope", "展示会で名刺交換した企業への連絡をお願いできますか？"],
      ["case", "荷主に運賃の見積もりを出した後、返事がなく困っています。"],
      ["trial", "月20時間で、取引先の選定から商談までお願いできますか？"],
    ]);
    const campaign = window.emTrafficExcluded ? Object.fromEntries(query.entries()) : window.emCampaignAttribution;
    if (campaign?.utm_source === "facebook" && campaign.utm_campaign === "em_sns") {
      if (campaign.utm_content === "quote") examples.set("case", "展示会後に見積もりを送った企業への次の連絡を相談したいです。");
      if (campaign.utm_content === "shipping") examples.set("scope", "平日の日中に空いているトラック1台分の荷主探しをお願いできますか？");
    }
    const requested = query.get("topic");
    if (!topic.value && query.getAll("topic").length === 1 && examples.has(requested)) {
      topic.value = requested;
    }
    const originalExample = example.textContent;
    const showExample = () => {
      const hint = examples.get(topic.value);
      example.textContent = hint ? "ひと言で構いません。例「" + hint + "」" : originalExample;
    };
    showExample();
    topic.addEventListener("change", showExample);
  }
  const sourceInfo = {};
  if (["case","price","sales","team","trial"].includes(entry)) {
    sourceInfo.cta_id = entry;
    const field = document.createElement("input");
    field.type = "hidden";
    field.name = "consultation_entry";
    field.value = entry;
    form.append(field);
    const message = document.getElementById("inquiry-message");
    if (message) message.placeholder = entry === "case" ? "例：自社の設備を活かせる新しい取引先を探したいです。" : "例：新規開拓を任せる場合の月額と対応範囲を教えてください。";
  }
  const attribution = window.emCampaignAttribution || {};
  if (attribution.utm_source === "em_sales" && attribution.utm_medium === "email" &&
      ["manufacturing_initial","logistics_initial"].includes(attribution.utm_campaign)) {
    sourceInfo.sales_industry = attribution.utm_campaign.split("_")[0];
  }
  const track = (name, parameters = {}) => {
    if (window.emTrafficExcluded || typeof window.gtag !== "function") return;
    try {
      window.gtag("event", name, {
        form_id: "em_contact",
        contact_method: "form",
        ...sourceInfo,
        ...(["scope","case","trial"].includes(topic?.value) ? {consultation_topic:topic.value} : {}),
        ...parameters,
      });
    } catch (_) { /* Analytics must not interrupt the inquiry. */ }
  };
  // Revalidate the attribution at the submission boundary. Hidden fields must
  // contain fixed campaign labels, never the landing URL or arbitrary queries.
  const campaignValues = {
    utm_content: ["quote","shipping","trial"],
    utm_source: ["em_sales", "line", "instagram", "facebook", "x", "tiktok"],
    utm_medium: ["email", "social"],
    utm_campaign: ["manufacturing_initial", "logistics_initial", "online_consultation", "em_sns"],
  };
  for (const [name, allowed] of Object.entries(campaignValues)) {
    const value = window.emCampaignAttribution && window.emCampaignAttribution[name];
    if (!allowed.includes(value)) continue;
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }

  const fields = document.getElementById("inquiry-fields");
  const review = document.getElementById("inquiry-review");
  const reviewContent = document.getElementById("review-content");
  const reviewButton = document.getElementById("review-button");
  const editButton = document.getElementById("edit-button");
  const sendButton = document.getElementById("send-button");
  const success = document.getElementById("inquiry-success");
  const status = document.getElementById("inquiry-status");
  const error = document.getElementById("inquiry-error");
  const fieldLabels = [
    ["topic", "ご相談のテーマ"],
    ["name", "お名前"],
    ["company", "会社名"],
    ["email", "メールアドレス"],
    ["phone", "電話番号"],
    ["consultation", "相談方法"],
    ["industry", "業種"],
    ["support", "希望する支援"],
    ["plan", "希望プラン"],
    ["start", "開始希望時期"],
    ["message", "ご相談内容"],
  ];
  let reviewing = false;
  let pending = false;
  let completed = false;
  let resultUnknown = false;
  let started = false;
  const markStarted = () => {
    if (started || completed || resultUnknown) return;
    started = true;
    track("contact_form_start");
  };
  form.addEventListener("input", markStarted);
  form.addEventListener("change", markStarted);
  reviewButton.hidden = false;
  const selectedPlan = query.get('plan');
  if (['trial','sales','team'].includes(selectedPlan)) {
    const plan = form.elements.namedItem('plan');
    if (plan && !plan.value) plan.value = selectedPlan;
    const details = form.querySelector('.optional-fields');
    if (details) details.open = true;
  }
  if (query.get("consult") === "online30") {
    const consultation = form.elements.namedItem("consultation");
    if (consultation && !consultation.value) consultation.value = "online30";
  }

  const clearError = () => {
    error.hidden = true;
    error.textContent = "";
  };

  const edit = () => {
    if (pending || completed || resultUnknown) return;
    reviewing = false;
    review.hidden = true;
    fields.hidden = false;
    clearError();
    form.elements.namedItem("name").focus();
  };

  const prepareReview = () => {
    if (pending || completed || resultUnknown) return;
    markStarted();
    clearError();
    // Whitespace-only required values must not pass native validation.
    for (const [name] of fieldLabels) {
      const field = form.elements.namedItem(name);
      if (!field) continue;
      field.value = field.value.trim();
    }
    fields.hidden = false;
    if (!form.reportValidity()) {
      track("contact_form_error", { error_type: "validation" });
      return;
    }

    reviewContent.replaceChildren();
    for (const [name, label] of fieldLabels) {
      const field = form.elements.namedItem(name);
      if (!field) continue;
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = field.tagName === "SELECT" ? field.options[field.selectedIndex].text : field.value || "未入力";
      reviewContent.append(term, description);
    }
    reviewing = true;
    fields.hidden = true;
    review.hidden = false;
    document.getElementById("review-title").focus();
    track("contact_form_review");
  };

  reviewButton.addEventListener("click", prepareReview);
  editButton.addEventListener("click", edit);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending || completed || resultUnknown) return;
    // Pressing Enter in an input also opens the confirmation, never sends it.
    if (!reviewing) {
      prepareReview();
      return;
    }
    if (!form.checkValidity()) {
      track("contact_form_error", { error_type: "validation" });
      edit();
      form.reportValidity();
      return;
    }

    if (window.emTrafficExcluded) {
      status.textContent = "確認用画面のため送信していません。";
      return;
    }
    pending = true;
    sendButton.disabled = true;
    editButton.disabled = true;
    form.setAttribute("aria-busy", "true");
    clearError();
    status.textContent = "送信しています。画面を閉じずにお待ちください。";
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 30000);

    try {
      const data = new FormData(form);
      // This reference is for Formspree, the confirmation screen and the notification only.
      let receipt = "";
      if (window.crypto?.getRandomValues) {
        const bytes = window.crypto.getRandomValues(new Uint8Array(8));
        receipt = "EM-" + Array.from(bytes, n=>n.toString(16).padStart(2,"0")).join("").toUpperCase();
        data.set("em_receipt", receipt);
      }
      const response = await fetch(form.action, {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) {
        track("contact_form_error", {
          error_type: response.status === 429 ? "rate_limit" : "server_error",
        });
        error.textContent = response.status === 429
          ? "現在、フォームでの送信を受け付けられません。入力内容は残っています。下記のメールまたはお電話でご連絡ください。"
          : "送信を完了できませんでした。入力内容は残っています。時間をおいて再度送信するか、下記のメールまたはお電話でご連絡ください。";
        error.hidden = false;
        return;
      }

      if (response.redirected || response.status === 202 ||
          (response.headers && !(response.headers.get("content-type") || "").includes("application/json"))) {
        throw new Error("Unconfirmed response");
      }
      if (response.json) {
        const result = await response.json();
        if (!result || result.ok === false || (result.ok !== true && !result.next) || result.error || result.errors?.length) throw new Error("Unconfirmed response");
      }
      completed = true;
      reviewing = false;
      review.hidden = true;
      fields.hidden = true;
      success.hidden = false;
      track("generate_lead");
      if (receipt) {
        const ref = document.createElement("p");
        ref.textContent = "受付番号　" + receipt;
        success.append(ref);
      }
      form.reset();
      reviewContent.replaceChildren();
      document.getElementById("success-title").focus();

    } catch (_) {
      resultUnknown = true;
      track("contact_form_error", { error_type: timedOut ? "timeout" : "network" });
      error.textContent = timedOut
        ? "通信に時間がかかり、送信結果を確認できませんでした。すでに受け付けられている可能性があります。重複送信を避けるため、下記のメールまたはお電話で受信状況をお問い合わせください。入力内容は残っています。"
        : "通信エラーで送信結果を確認できませんでした。入力内容は残っています。すでに受け付けられている可能性もあるため、下記のメールまたはお電話でご確認ください。";
      error.hidden = false;
    } finally {
      clearTimeout(timeout);
      pending = false;
      sendButton.disabled = completed || resultUnknown;
      editButton.disabled = completed || resultUnknown;
      form.removeAttribute("aria-busy");
      status.textContent = "";
    }
  });
})();
