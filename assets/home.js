/* First pages of FYNX Money and FYNX Legacy. Everything is worked out in the page; nothing entered here is sent anywhere.
   The waitlist form is in public-waitlist.js. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];

  /* Phone menu, and the product line that moves as soon as a tab is tapped. */
  const menu = $('.mn'),
    nav = $('#nav');
  const setMenu = (on) => {
    nav.dataset.open = on;
    menu.setAttribute('aria-expanded', String(on));
  };
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', () => setMenu(false));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('header')) setMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.dataset.open === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
  $$('.fm a:not([aria-current])').forEach((a) =>
    a.addEventListener('click', (e) => {
      if (!e.metaKey && !e.ctrlKey && !e.shiftKey) a.dataset.going = '';
    }),
  );
  addEventListener('pageshow', () => $$('[data-going]').forEach((a) => delete a.dataset.going));

  /* One field of points that gathers into each picture, the way the FYNX Data first screen does. */
  function startField(scenes, says, quiet) {
    const figure = $('#field'),
      canvas = figure.querySelector('canvas'),
      pen = canvas.getContext && canvas.getContext('2d');
    if (!pen || !window.ResizeObserver || !window.IntersectionObserver) {
      figure.hidden = true;
      return;
    }
    const tabs = figure.querySelector('.ss'),
      pause = figure.querySelector('.ps'),
      note = figure.querySelector('figcaption');
    const first = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? quiet : 0;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)'),
      HOLD = 7000,
      MORPH = 1300;
    const rnd = (seed) => () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const mix = (a, b, t) => a + (b - a) * t,
      ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const n = canvas.clientWidth < 560 ? 4200 : 8200,
      r1 = rnd(7),
      r2 = rnd(11),
      box = { w: 0, h: 0 };
    const mk = () => new Float32Array(n),
      x = mk(),
      y = mk(),
      a = mk(),
      fx = mk(),
      fy = mk(),
      fa = mk(),
      wait = mk(),
      u = mk(),
      v = mk(),
      q = mk(),
      d = mk();
    for (let i = 0; i < n; i++) {
      wait[i] = r1();
      u[i] = r1();
      v[i] = r1();
      q[i] = (i + 0.5) / n;
      d[i] = r2() + r2() - 1;
    }
    const p = { u, v, q, d, wait, n },
      out = { x: 0, y: 0, a: 0, r: 1.3 };
    let now = 0,
      cur = first,
      changed = still.matches ? -9999 : 0,
      spent = 0,
      before = 0,
      frame = 0,
      paused = still.matches,
      seen = true;
    const mark = () => {
      [...tabs.children].forEach((b, i) => b.firstChild.style.setProperty('--done', i === cur ? (paused ? 1 : Math.min(1, spent / HOLD)) : 0));
    };
    const draw = () => {
      if (!box.w) return;
      pen.clearRect(0, 0, box.w, box.h);
      const moving = now - changed < MORPH * 1.6;
      let shade = -1;
      pen.fillStyle = '#fff';
      for (let i = 0; i < n; i++) {
        scenes[cur].place(i, now, box, out, p);
        if (moving) {
          const t = ease(Math.max(0, Math.min(1, (now - changed - wait[i] * MORPH * 0.5) / MORPH)));
          out.x = mix(fx[i], out.x, t);
          out.y = mix(fy[i], out.y, t);
          out.a = mix(fa[i], out.a, t);
        }
        x[i] = out.x;
        y[i] = out.y;
        a[i] = out.a;
        const level = Math.round(Math.max(0, Math.min(1, out.a)) * 12) / 12;
        if (level !== shade) {
          shade = level;
          pen.globalAlpha = level;
        }
        pen.fillRect(out.x - out.r / 2, out.y - out.r / 2, out.r, out.r);
      }
      pen.globalAlpha = Math.max(0, Math.min(1, (now - changed - MORPH * 0.9) / 500));
      if (scenes[cur].label && pen.globalAlpha > 0) scenes[cur].label(pen, box);
    };
    const size = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        s = Math.min(window.devicePixelRatio || 1, 2);
      if (!w || (w === box.w && h === box.h)) return;
      if (!box.w)
        for (let i = 0; i < n; i++) {
          fx[i] = wait[(i * 5) % n] * w;
          fy[i] = wait[(i * 11) % n] * h;
          fa[i] = 0.15;
        }
      box.w = w;
      box.h = h;
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      pen.setTransform(s, 0, 0, s, 0, 0);
      draw();
    };
    const wake = () => {
      if (!frame && !still.matches) frame = requestAnimationFrame(run);
    };
    const show = (i) => {
      fx.set(x);
      fy.set(y);
      fa.set(a);
      cur = i;
      spent = 0;
      changed = still.matches ? -9999 : now;
      [...tabs.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
      note.textContent = says[i];
      mark();
      if (still.matches) draw();
      wake();
    };
    const run = (stamp) => {
      frame = 0;
      const step = Math.min(50, stamp - (before || stamp));
      before = stamp;
      const settling = now - changed < MORPH * 2.2;
      if (!paused || settling) now += step;
      if (!paused) {
        spent += step;
        if (spent > HOLD) show((cur + 1) % scenes.length);
        mark();
      }
      draw();
      if (seen && !document.hidden && (!paused || settling)) wake();
      else before = 0;
    };
    const hold = (on) => {
      paused = on;
      pause.setAttribute('aria-pressed', String(on));
      pause.setAttribute('aria-label', on ? 'Play animation' : 'Pause animation');
      mark();
      wake();
    };
    [...tabs.children].forEach((b, i) =>
      b.addEventListener('click', () => {
        hold(true);
        show(i);
      }),
    );
    pause.addEventListener('click', () => hold(!paused));
    pause.hidden = still.matches;
    const ro = new ResizeObserver(() => requestAnimationFrame(size));
    ro.observe(canvas);
    const io = new IntersectionObserver((e) => {
      seen = e[0].isIntersecting;
      if (seen) wake();
    });
    io.observe(canvas);
    document.addEventListener('visibilitychange', wake);
    if (first) {
      [...tabs.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === first)));
      note.textContent = says[first];
    }
    size();
    mark();
    wake();
  }

  /* FYNX Money */
  if (document.body.classList.contains('money')) {
    // Bars with a slanted end, the shape of the FYNX Data mark. Width and points follow the amounts.
    const parts = [
        [53430, 1, 'Free to use', '$53,430'],
        [72400, 0.62, 'In open trades', '$72,400'],
        [11500, 0.44, 'Set aside for tax', '$11,500'],
      ],
      all = 137330;
    const loose = (p, i) => (p.wait[i] < 0.04 ? 16 : 1.4),
      sway = (now, i) => Math.sin(now / 1500 + i) * 0.9;
    const bar = (out, p, i, now, x0, y0, w, h, light, turn) => {
      const v = p.v[i],
        end = w - h * 0.55 * v;
      out.x = x0 + Math.max(p.u[i] * end, 0) + p.d[i] * loose(p, i) + turn * (v - 0.5) * 14;
      out.y = y0 + v * h + p.d[(i * 7) % p.n] * loose(p, i) + sway(now, i);
      out.a = light * (0.5 + p.wait[(i * 3) % p.n] * 0.5);
      out.r = 1.6;
    };
    const room = (b) => ({ x: b.w * 0.06, w: b.w * 0.88 });
    const text = (pen, s, x, y, c, f, al) => {
      pen.font = f + ' -apple-system,BlinkMacSystemFont,Inter,"Segoe UI",Arial,sans-serif';
      pen.fillStyle = c;
      pen.textAlign = al || 'left';
      pen.fillText(s, x, y);
    };
    const all1 = {
      place(i, now, b, out, p) {
        const r = room(b),
          h = b.h * 0.36;
        bar(out, p, i, now, r.x, b.h * 0.34, r.w, h, 0.85, Math.sin(now / 4200));
      },
      label(pen, b) {
        const r = room(b);
        text(pen, 'What your apps show', r.x, b.h * 0.34 - 20, '#a3aaa6', '15px');
        text(pen, '$137,330', r.x + r.w, b.h * 0.34 - 20, '#fff', '500 15px', 'right');
      },
    };
    const split = {
      at: (b, k) => ({ y: b.h * 0.11 + k * b.h * 0.305, h: b.h * 0.185 }),
      place(i, now, b, out, p) {
        const r = room(b);
        let k = 0,
          c = p.q[i] * all;
        while (k < 2 && c > parts[k][0]) c -= parts[k++][0];
        const s = split.at(b, k);
        bar(out, p, i, now, r.x, s.y, (r.w * parts[k][0]) / parts[1][0], s.h, parts[k][1], Math.sin(now / 4200));
      },
      label(pen, b) {
        const r = room(b);
        parts.forEach((q, k) => {
          const s = split.at(b, k);
          text(pen, q[2], r.x, s.y - 11, k ? '#a3aaa6' : '#fff', '15px');
          text(pen, q[3], r.x + r.w, s.y - 11, k ? '#a3aaa6' : '#fff', '500 15px', 'right');
        });
      },
    };
    const limit = {
      place(i, now, b, out, p) {
        const r = room(b),
          y0 = b.h * 0.24,
          h = b.h * 0.56,
          lit = p.q[i] > 0.94;
        if (lit) {
          out.x = r.x + p.u[i] * Math.max(3, r.w * 0.006);
          out.y = y0 + p.v[i] * h;
          out.a = 1;
          out.r = 1.9;
          return;
        }
        out.x = r.x + 8 + p.u[i] * (r.w - 8) + p.d[i] * loose(p, i);
        out.y = y0 + p.v[i] * h + sway(now, i);
        out.a = 0.2 + p.wait[(i * 3) % p.n] * 0.32;
        out.r = 1.4;
      },
      label(pen, b) {
        const r = room(b),
          y = b.h * 0.24 - 20;
        text(pen, '$300 left', r.x, y, '#fff', '500 15px');
        text(pen, 'of a $50,000 account', r.x + r.w, y, '#a3aaa6', '15px', 'right');
      },
    };
    startField(
      [all1, split, limit],
      ['$137,330 across your bank and broker', '$53,430 is free to use, 39% of what you see', 'Every point is part of a $50,000 account. The bright line is what you can lose.'],
      1,
    );

    const base = { cash: 18430, broker: 118900, trades: 72400, gains: 46000, rate: 25, size: 50000, limit: 4, bal: 48300 },
      s = { ...base };
    const f = (v) => '$' + Math.round(v).toLocaleString('en-US');
    const fields = $$('[data-in]');
    const draw = () => {
      const total = s.cash + s.broker,
        trades = Math.min(s.trades, total),
        tax = Math.min((s.gains * s.rate) / 100, total - trades),
        free = total - trades - tax;
      const loss = (s.size * s.limit) / 100,
        floor = s.size - loss,
        top = s.size * 1.04;
      s.bal = Math.min(top, Math.max(floor, s.bal));
      const room = s.bal - floor;
      const text = {
        cash: f(s.cash),
        broker: f(s.broker),
        inTrades: f(s.trades),
        gains: f(s.gains),
        rate: s.rate + '%',
        limitText: s.limit + '%',
        total: f(total),
        trades: f(trades),
        tax: f(tax),
        free: f(free),
        share: (total ? Math.round((free / total) * 100) : 0) + '%',
        size: f(s.size),
        maxLoss: f(loss),
        floor: f(floor),
        bal: f(s.bal),
        room: f(room),
        roomText: room > 0 ? 'A ' + f(s.size) + ' account at ' + f(s.bal) + ' is really a ' + f(room) + ' account.' : 'The account is closed.',
      };
      $$('[data-v]').forEach((e) => {
        const t = text[e.dataset.v];
        if (e.textContent !== t) e.textContent = t;
      });
      const parts = { free, trades, tax };
      $$('[data-grow]').forEach((e) => {
        e.style.flexGrow = total ? parts[e.dataset.grow] / total : 0;
      });
      $('#roomBar').style.width = (room / s.size) * 100 + '%';
      fields.forEach((e) => {
        const k = e.dataset.in;
        if (k === 'bal') {
          e.min = floor;
          e.max = top;
        }
        if (+e.value !== s[k]) e.value = s[k];
        e.style.setProperty('--at', ((s[k] - e.min) / (e.max - e.min)) * 100 + '%');
        e.setAttribute('aria-valuetext', k === 'rate' || k === 'limit' ? s[k] + '%' : f(s[k]));
      });
    };
    fields.forEach((e) =>
      e.addEventListener('input', () => {
        s[e.dataset.in] = +e.value;
        if (e.dataset.in === 'size') s.bal = s.size * (1 - s.limit / 100) + s.size * 0.006;
        draw();
      }),
    );
    $('#reset').addEventListener('click', () => {
      Object.assign(s, base);
      draw();
    });
    $$('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        $$('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $$('[data-part]').forEach((p) => {
          p.hidden = p.dataset.part !== b.dataset.tab;
        });
      }),
    );
    draw();
  }

  /* FYNX Legacy. The family is the made-up one in legacy/sample.js; tests/home-pages.test.cjs checks that both agree. */
  if (document.body.classList.contains('legacy')) {
    const text = (pen, s, x, y, c, f) => {
      pen.font = f + ' -apple-system,BlinkMacSystemFont,Inter,"Segoe UI",Arial,sans-serif';
      pen.fillStyle = c;
      pen.textAlign = 'left';
      pen.fillText(s, x, y);
    };
    // A home made of points: a roof, walls and an open door.
    const home = {
      place(i, now, b, out, p) {
        const k = Math.min(b.w / 1.5, b.h / 1.12) * 0.92,
          cx = b.w / 2,
          top = b.h * 0.09,
          turn = Math.sin(now / 4200) * 0.3,
          far = p.wait[i] < 0.04 ? 15 : 1.3;
        let px, py, l;
        if (p.q[i] < 0.36) {
          const t = Math.sqrt(p.v[i]);
          px = (p.u[i] - 0.5) * 1.24 * t;
          py = t * 0.42;
          l = 0.95;
        } else {
          py = 0.47 + p.v[i] * 0.47;
          px = (p.u[i] - 0.5) * 0.94;
          l = 0.64;
          if (Math.abs(px) < 0.1 && py > 0.64) px = (px < 0 ? -1 : 1) * (0.1 + p.wait[i] * 0.37);
        }
        const z = (p.wait[(i * 5) % p.n] - 0.5) * 0.16;
        out.x = cx + (px * Math.cos(turn) + z * Math.sin(turn)) * k + p.d[i] * far;
        out.y = top + py * k + p.d[(i * 7) % p.n] * far + Math.sin(now / 1500 + i) * 0.9;
        out.a = l * (0.45 + p.wait[(i * 3) % p.n] * 0.55);
        out.r = 1.6;
      },
    };
    const lost = {
      place(i, now, b, out, p) {
        const s = 0.4 + p.wait[i];
        out.x = ((p.u[i] + now * 4e-6 * s) % 1) * b.w;
        out.y = p.v[i] * b.h + Math.sin((now / 2600) * s + i) * 7;
        out.a = 0.12 + p.wait[(i * 3) % p.n] * 0.42;
        out.r = 1.3;
      },
    };
    const to = [
      ['Dana Whitlock', 'Call her first'],
      ['Everyday checking', 'Ask for the estate team'],
      ['Stock broker', 'Ask for its process'],
      ['Bitcoin savings', 'Ask Omar first'],
      ['Life insurance', 'Ask for a claim form'],
    ];
    const geo = (b) => ({ x0: b.w * 0.05 + 8, x1: b.w < 560 ? b.w * 0.44 : b.w * 0.6, y: (k) => b.h * (0.1 + k * 0.2) });
    const plan = {
      place(i, now, b, out, p) {
        const g = geo(b),
          k = i % 5,
          first = k === 0,
          ym = b.h * 0.5;
        out.r = first ? 1.8 : 1.3;
        if (p.q[i] < 0.1) {
          const an = p.u[i] * 6.283,
            r = Math.sqrt(p.v[i]) * 11;
          out.x = g.x0 + Math.cos(an) * r;
          out.y = ym + Math.sin(an) * r;
          out.a = 1;
          return;
        }
        if (p.q[i] < 0.3) {
          const an = p.u[i] * 6.283,
            r = Math.sqrt(p.v[i]) * (first ? 9 : 6);
          out.x = g.x1 + Math.cos(an) * r;
          out.y = g.y(k) + Math.sin(an) * r;
          out.a = first ? 1 : 0.7;
          return;
        }
        const t = (p.u[i] + now / (first ? 5200 : 22000)) % 1,
          w = 1 - t,
          mid = (g.x0 + g.x1) / 2;
        out.x = w * w * w * g.x0 + 3 * w * w * t * mid + 3 * w * t * t * mid + t * t * t * g.x1;
        out.y = (w * w * w + 3 * w * w * t) * ym + (3 * w * t * t + t * t * t) * g.y(k) + p.d[i] * (first ? 2.2 : 1.5);
        out.a = first ? 1 : 0.3 + 0.25 * Math.abs(t - 0.5) * 2;
      },
      label(pen, b) {
        const g = geo(b),
          x = g.x1 + 22;
        text(pen, 'Maya', g.x0 - 10, b.h * 0.5 + 34, '#fff', '500 15px');
        to.forEach((q, k) => {
          text(pen, q[0], x, g.y(k) - 2, k ? '#d5dad7' : '#fff', '500 15px');
          text(pen, q[1], x, g.y(k) + 17, '#a3aaa6', '14px');
        });
      },
    };
    startField([home, lost, plan], ['A home, savings, bitcoin and a small business', 'It is all still there. No one knows where.', 'Maya knows who to call, and what to ask for'], 2);

    const row = (n, a, b, c) => ({ n, a, b: b || '', c: c || '' });
    const steps = [
      row('1', 'Ask Dana what to do about the will.', 'Dana Whitlock, attorney'),
      row('2', 'Do not sign in to any account as Jordan.'),
      row('3', 'Leave the crypto device alone until Omar can help.', 'Omar Haddad, backup helper'),
    ];
    const start = { kicker: 'First person to call', title: 'Dana Whitlock, attorney', rows: steps };
    const no = (who, what) => ({ kicker: 'Not shared', title: 'Jordan has not shared this with ' + who + '.', rows: [], locked: what });
    const views = {
      maya: {
        start,
        accounts: {
          kicker: 'Shared with Maya',
          title: '4 accounts, with who to ask',
          rows: [
            row('1', 'Everyday checking', 'Call the bank and ask for the estate team.', 'Amount hidden'),
            row('2', 'Stock broker', 'Contact the firm and ask for its process after a death.', 'Amount hidden'),
            row('3', 'Bitcoin savings', 'Ask Omar before touching the device.', 'Amount hidden'),
            row('4', 'Life insurance', 'Ask the insurer for a claim form.', 'Amount hidden'),
          ],
        },
        papers: { kicker: 'Shared with Maya', title: '1 paper, and where to find it', rows: [row('1', 'Will', 'Whitlock Estate Law, client file', 'Signed')] },
        business: no('Maya', 'Lena can see the business plan, because she can run the studio for now.'),
      },
      omar: {
        start,
        accounts: no('Omar', 'He can help with the device, but he cannot see what Jordan owns.'),
        papers: no('Omar', 'Helping with one thing does not open everything.'),
        business: no('Omar', 'Helping with one thing does not open everything.'),
      },
      lena: {
        start: no('Lena', 'Her part is the business. Open Business to see it.'),
        accounts: no('Lena', 'Her part is the business. Personal accounts stay private.'),
        papers: no('Lena', 'Her part is the business. Personal papers stay private.'),
        business: {
          kicker: 'Reyes Design Studio',
          title: 'Lena can run it for now',
          rows: [row('1', 'Payroll', 'Lena Park'), row('2', 'Customers', 'Lena Park'), row('3', 'Legal', 'Dana Whitlock'), row('4', 'Banking and suppliers', 'No one is named yet', 'To do')],
        },
      },
    };
    const none = { kicker: 'Without a plan', title: 'Nothing here yet.', rows: [], locked: 'You would have to search the house, the email and the phone, and guess.' };
    let who = 'maya',
      part = 'start';
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      return e;
    };
    const draw = () => {
      const v = who === 'none' ? none : views[who][part],
        out = [el('p', 'q', v.kicker), el('p', 'big', v.title)];
      v.rows.forEach((r) => {
        const line = el('div', 'ln'),
          main = el('div', '', r.a);
        if (r.b) main.append(el('small', '', r.b));
        line.append(el('span', '', r.n), main);
        if (r.c) line.append(el('em', '', r.c));
        out.push(line);
      });
      if (v.locked) out.push(el('p', 'q', v.locked));
      $('#view').replaceChildren(...out);
      $$('[data-go]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.go === part)));
    };
    $('#who').addEventListener('change', (e) => {
      who = e.target.value;
      part = who === 'lena' ? 'business' : 'start';
      draw();
    });
    $$('[data-go]').forEach((b) =>
      b.addEventListener('click', () => {
        part = b.dataset.go;
        draw();
      }),
    );
    $('#who').value = 'maya';
    draw();
  }
})();
