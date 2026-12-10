(() => {
  'use strict';
  const button = document.getElementById('booking-load');
  if (!button || button.dataset.initialized) return;
  button.dataset.initialized = 'true';
  button.hidden = false;
  const region = document.getElementById('booking-region');
  const status = document.getElementById('booking-status');
  let started = false;
  let completed = false;
  let formOpened = false;
  const track = (name) => {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name, {
        booking_provider: 'timerex', consultation_type: 'online', page_path: location.pathname,
      });
    } catch (_) { /* Measurement must not interrupt a booking. */ }
  };
  button.addEventListener('click', () => {
    if (started) return;
    started = true;
    button.disabled = true;
    region.hidden = false;
    track('booking_widget_open');
    const script = document.createElement('script');
    script.id = 'timerex_embed';
    script.src = 'https://asset.timerex.net/js/embed.js';
    script.onload = () => {
      if (typeof window.TimerexCalendar !== 'function') { fail(); return; }
      try {
        window.TimerexCalendar({
          onLoad: () => { status.textContent = 'ご都合の良い日時をお選びください（60分枠）。'; },
          onFormOpen: () => { if (!formOpened) { formOpened = true; track('booking_form_open'); } },
          onBookingComplete: () => {
            if (completed) return;
            completed = true;
            status.textContent = 'オンライン相談の予約が完了しました。TimeRexからの案内をご確認ください。';
            track('booking_complete');
          },
        });
      } catch (_) { fail(); }
    };
    const fail = () => { status.textContent = 'カレンダーを読み込めませんでした。別画面の予約ページ、または相談フォームをご利用ください。'; };
    script.onerror = fail;
    document.body.appendChild(script);
  });
})();
