/* Landing page calculators. Everything is worked out in the page; nothing typed here is sent anywhere. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const money = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const read = el => { const n = parseFloat(String(el.value).replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? Math.min(n, 1e10) : 0; };

  /* Close the products menu on an outside click or Escape. */
  const menu = document.querySelector('.products');
  if (menu) {
    document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  }

  /* What is free to use = cash + broker balance - open trades - tax reserve. */
  if ($('statement')) {
    const ids = ['cash', 'broker', 'trades', 'gains', 'rate'];
    const draw = () => {
      const [cash, broker, tradesIn, gains, rate] = ids.map(i => read($(i)));
      const total = cash + broker, trades = Math.min(tradesIn, total), tax = gains * rate / 100, free = total - trades - tax;
      const share = n => total > 0 ? Math.max(0, Math.min(100, n / total * 100)) : 0;
      $('oTotal').textContent = money(total);
      $('oTrades').textContent = '−' + money(trades);
      $('oTax').textContent = '−' + money(tax);
      $('oFree').textContent = money(free);
      $('rateOut').textContent = rate + '%';
      [['bFree', share(free)], ['bTrades', share(trades)], ['bTax', share(tax)]].forEach(([id, w]) => { $(id).style.flexBasis = w + '%'; $(id).classList.toggle('zero', w < .5); });
      $('oNote').textContent = total <= 0 ? 'Enter your balances to see what is free.'
        : tradesIn > total ? 'Open trades cannot be more than your total, so the total is used.'
        : free < 0 ? 'Your tax reserve is larger than the money outside your trades.'
        : Math.round(free / total * 100) + '% of what you see is free to use.';
    };
    ids.forEach(i => $(i).addEventListener('input', draw));
    ids.slice(0, 4).forEach(i => $(i).addEventListener('blur', () => { $(i).value = read($(i)).toLocaleString('en-US'); }));
    draw();
  }

  /* Room left on a funded account with a fixed loss limit. */
  if ($('room')) {
    const draw = () => {
      const size = +$('size').value, limit = +$('limit').value, slider = $('bal');
      const floor = size * (1 - limit / 100);
      slider.min = floor; slider.max = size * 1.04; slider.step = size / 500;
      const bal = Math.max(floor, Math.min(+slider.max, slider.dataset.set ? +slider.value : size * .966));
      slider.value = bal;
      const left = bal - floor, whole = size - floor, pct = Math.max(0, Math.min(100, left / whole * 100));
      $('rLeft').textContent = money(left);
      $('rBal').textContent = money(bal);
      slider.setAttribute('aria-valuetext', money(bal));
      $('rBar').style.width = pct + '%';
      $('rText').textContent = left < 1 ? 'The account is at its limit of ' + money(floor) + '.'
        : 'The account closes at ' + money(floor) + '. A ' + money(size) + ' account at ' + money(bal) + ' is really a ' + money(left) + ' account.';
    };
    $('bal').addEventListener('input', () => { $('bal').dataset.set = '1'; draw(); });
    ['size', 'limit'].forEach(i => $(i).addEventListener('change', () => { delete $('bal').dataset.set; draw(); }));
    draw();
  }
})();
