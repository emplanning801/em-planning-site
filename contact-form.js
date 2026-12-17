(() => {
  "use strict";

  const form = document.getElementById("inquiry-form");
  if (!form) return;
  if (form.dataset.emInquiryInitialized) return;
  form.dataset.emInquiryInitialized = "true";

  const entry = new URLSearchParams(location.search).get("entry");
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
    if (typeof window.gtag !== "function") return;
    try {
      window.gtag("event", name, {
        form_id: "em_contact",
        contact_method: "form",
        ...sourceInfo,
        ...parameters,
      });
    } catch (_) { /* Analytics must not interrupt the inquiry. */ }
  };
  // Revalidate the attribution at the submission boundary. Hidden fields must
  // contain fixed campaign labels, never the landing URL or arbitrary queries.
  const campaignValues = {
    utm_source: ["em_sales", "line", "instagram", "facebook"],
    utm_medium: ["email", "social"],
    utm_campaign: ["manufacturing_initial", "logistics_initial", "online_consultation"],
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
  const selectedPlan = new URLSearchParams(location.search).get('plan');
  if (['trial','sales','team'].includes(selectedPlan)) {
    form.elements.namedItem('plan').value = selectedPlan;
    const details = form.querySelector('.optional-fields');
    if (details) details.open = true;
  }
  if (new URLSearchParams(location.search).get("consult") === "online30") {
    const consultation = form.elements.namedItem("consultation");
    if (consultation) consultation.value = "online30";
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
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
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
      form.reset();
      reviewContent.replaceChildren();
      document.getElementById("success-title").focus();
      // Only a confirmed successful request is a lead. Never send field values.
      track("generate_lead");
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
