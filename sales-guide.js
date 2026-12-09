(() => {
 const form = document.getElementById('inquiry-form');
 document.querySelectorAll('a[data-plan]').forEach(link => {
   const choice = link.dataset.plan;
   if (!form) { const url = new URL(link.href); url.searchParams.set('plan', choice); link.href = url.href; return; }
   link.addEventListener('click', () => { form.elements.namedItem('plan').value = choice; const details = form.querySelector('.optional-fields'); if (details) details.open = true; });
 });
})();