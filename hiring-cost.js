(() => {
  const estimator = document.getElementById("hiring-estimator");
  if (!estimator) return;

  const monthly = estimator.querySelector("#cost-monthly");
  const once = estimator.querySelector("#cost-once");
  const result = estimator.querySelector(".cost-result");
  const format = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 4 });

  function calculate() {
    result.textContent = "";
    if (!monthly.reportValidity() || !once.reportValidity()) return;

    const monthlyYen = Math.round(monthly.valueAsNumber * 10000);
    const onceYen = Math.round(once.valueAsNumber * 10000);
    const annualYen = monthlyYen * 12 + onceYen;
    if (!Number.isSafeInteger(annualYen)) {
      result.textContent = "入力した金額が大きいため計算できません。万円単位でご確認ください。";
      return;
    }
    result.textContent = `自社採用の初年度費用は、合計 ${format.format(annualYen / 10000)} 万円です。`;
  }

  estimator.querySelector(".cost-calculate").addEventListener("click", calculate);
  for (const input of [monthly, once]) {
    input.addEventListener("input", () => { result.textContent = ""; });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        calculate();
      }
    });
  }
  estimator.querySelector(".cost-controls").hidden = false;
})();
