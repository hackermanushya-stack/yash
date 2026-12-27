(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saver = !!(navigator.connection && navigator.connection.saveData);
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.documentElement;
  $('#yr').textContent = new Date().getFullYear();

  /* ---------- the stack: one real edit at a time ----------
     The top card plays. Flick it, press an arrow key, or pick a bar to change it; the page takes its colour.
     Until someone touches it, it deals the next card by itself when the clip ends. */
  const hero = $('#hero'), deck = $('#deck'), cards = $$('.card', deck), segs = $$('.seg'), head = $('#head');
  const playBtn = $('#play'), soundBtn = $('#sound'), tint = $('meta[name=theme-color]'), words = $$('#phrase span');
  const N = cards.length, STILL = 4;
  let cur = 0, wanted = !calm && !saver, touched = false, seen = true, sound = false, still = 0, last = 0;
  const work = (k) => $('button', cards[k]).dataset.work;

  function film(k) {
    const c = cards[k];
    if (!c.dataset.clip) return null;
    let v = $('video', c);
    if (!v) {
      v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true');
      v.src = c.dataset.clip;
      v.addEventListener('playing', () => { if (k === cur && N > 1) film((k + 1) % N); }, { once: true });
      v.addEventListener('ended', () => { if (k === cur) finished(); });
      $('button', c).append(v);
    }
    return v;
  }
  function finished() {
    if (!touched) return go(cur + 1, -1);
    const v = film(cur); still = 0;
    if (v) { v.currentTime = 0; run(); }
  }
  function run() {
    const on = wanted && seen && !document.hidden && !$('dialog[open]');
    cards.forEach((c, k) => { const v = $('video', c); if (v && k !== cur) v.pause(); });
    if (on && !cards[cur].dataset.clip) film((cur + 1) % N);
    const v = on || $('video', cards[cur]) ? film(cur) : null;
    if (!v) return;
    v.muted = !sound;
    if (on) v.play().catch(() => { if (!v.muted) { v.muted = true; v.play().catch(() => {}); } }); else v.pause();
  }
  function paint(first) {
    const d = cards[cur].dataset, w = d.say.split('|');
    cards.forEach((c, k) => {
      const i = (k - cur + N) % N; c.dataset.i = i < 3 ? i : 'x';
      $('button', c).tabIndex = i ? -1 : 0; i ? c.setAttribute('aria-hidden', 'true') : c.removeAttribute('aria-hidden');
      $('img', c).classList.toggle('zoom', !i && !d.clip && !calm);
    });
    segs.forEach((s, k) => { s.classList.toggle('is-on', k === cur); k === cur ? s.setAttribute('aria-current', 'true') : s.removeAttribute('aria-current'); });
    root.style.setProperty('--was', getComputedStyle(root).getPropertyValue('--field'));
    root.style.setProperty('--field', d.field); root.style.setProperty('--on', d.on);
    root.style.setProperty('--off', d.on === '#fff' ? '#0b0c12' : '#fff'); tint.content = d.field;
    words[0].textContent = w[0]; words[1].textContent = w[1];
    $('#now').textContent = byId[work(cur)].dataset.title; $('#full').dataset.work = work(cur);
    hero.classList.remove('is-cut');
    if (!first) { void hero.offsetWidth; hero.classList.add('is-cut'); }
    deck.classList.toggle('is-wide', +cards[cur].style.getPropertyValue('--ar') > 1);
    still = 0; clock();
  }
  function go(n, dir, y) {
    const old = cards[cur], back = n === cur - 1; n = (n + N) % N;
    if (n === cur) return;
    const up = cards[n];
    old.classList.remove('is-held'); old.style.transform = '';
    cards.forEach((c) => c.classList.remove('is-out'));
    if (back) { /* the last card comes back the way it left */
      up.style.setProperty('--d', -1); up.classList.add('is-out', 'is-held'); void up.offsetWidth; up.classList.remove('is-held', 'is-out');
    } else {
      old.style.setProperty('--d', dir || -1); old.style.setProperty('--y', y ? `${y}px` : '-4vh'); void old.offsetWidth; old.classList.add('is-out');
      setTimeout(() => old.classList.remove('is-out'), 480);
    }
    const before = $('video', old); if (before) before.pause();
    cur = n; paint();
    const v = film(cur); if (v && v.readyState > 0) v.currentTime = 0;
    run();
  }
  const hand = (n, dir, y) => { touched = true; go(n, dir, y); };

  /* the red-line idea of a timeline, kept to one line: it runs along the bars with the clip */
  function clock() {
    const v = $('video', cards[cur]), p = cards[cur].dataset.clip ? (v && v.duration ? v.currentTime / v.duration : 0) : still / STILL, s = segs[cur];
    head.style.transform = `translateX(${s.offsetLeft + s.offsetWidth * Math.min(1, p)}px)`;
  }
  const tick = (t) => {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    if (wanted && seen && !$('dialog[open]')) {
      if (!cards[cur].dataset.clip) { still += dt; if (still >= STILL) finished(); }
      clock();
    }
    requestAnimationFrame(tick);
  };

  /* flick */
  let grab = null, moved = false;
  deck.addEventListener('pointerdown', (e) => { if (e.button || !e.target.closest('.card')) return; moved = false; grab = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
  deck.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y, c = cards[cur];
    if (!moved) {
      if (Math.abs(dx) < 7) return;
      moved = true; deck.setPointerCapture(e.pointerId); deck.classList.add('is-drag'); c.classList.add('is-held');
    }
    grab.dx = dx; grab.dy = dy; grab.v = dx / Math.max(1, e.timeStamp - grab.t);
    c.style.transform = `translate(${dx}px,${dy * 0.35}px) rotate(${dx * 0.045}deg)`;
  });
  const drop = (e) => {
    if (!grab) return;
    const g = grab, c = cards[cur]; grab = null;
    if (!moved) return;
    deck.classList.remove('is-drag'); c.classList.remove('is-held');
    if (e.type === 'pointerup' && (Math.abs(g.dx) > 90 || Math.abs(g.v) > 0.45)) hand(cur + 1, Math.sign(g.dx), g.dy * 0.35);
    else c.style.transform = '';
    setTimeout(() => { moved = false; }, 60);
  };
  deck.addEventListener('pointerup', drop); deck.addEventListener('pointercancel', drop);
  deck.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  deck.addEventListener('dragstart', (e) => e.preventDefault());

  segs.forEach((s) => s.addEventListener('click', () => { const k = +s.dataset.k; if (k !== cur) hand(k); }));
  $('#skip').addEventListener('click', () => hand(cur + 1, -1));
  document.addEventListener('keydown', (e) => {
    if ($('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !seen || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') hand(cur + 1, -1);
    if (e.key === 'ArrowLeft') hand(cur - 1);
  });
  const setWanted = (w) => {
    wanted = w; playBtn.setAttribute('aria-label', w ? 'Pause' : 'Play');
    $('path', playBtn).setAttribute('d', w ? 'M5 3h4v14H5zM11 3h4v14h-4z' : 'M6 3v14l11-7z'); run();
  };
  playBtn.addEventListener('click', () => { touched = true; setWanted(!wanted); });
  soundBtn.addEventListener('click', () => {
    sound = !sound; touched = true; soundBtn.setAttribute('aria-pressed', sound); soundBtn.setAttribute('aria-label', sound ? 'Turn sound off' : 'Turn sound on');
    if (sound && !wanted) setWanted(true); else run();
  });
  document.addEventListener('visibilitychange', run);

  /* ---------- live channel numbers (saved every day by .github/workflows/channel.yml) ---------- */
  const compact = (n) => (n >= 1e6 ? `${(Math.floor(n / 1e4) / 100).toFixed(2)}M` : n >= 1000 ? `${Math.floor(n / 1000)}K` : String(n));
  const put = (k, v) => $$(`[data-n=${k}]`).forEach((el) => { el.textContent = v; });
  const big = $('.num__big');
  let viewsNow = +big.textContent.replace(/\D/g, ''), counted = calm;
  function numbers(d) {
    if (!(d && d.views > 0 && Array.isArray(d.top) && d.top.length > 2)) return;
    viewsNow = d.views;
    if (counted) big.textContent = d.views.toLocaleString('en-US');
    put('videos', d.videos); put('past', d.top.filter((v) => v.views >= 1e5).length);
    const m = /^([\d.,]+)([KM]?)$/.exec(d.subscribers || '');
    if (m) put('times', Math.floor(d.top[0].views / (parseFloat(m[1].replace(/,/g, '')) * { '': 1, K: 1e3, M: 1e6 }[m[2]])));
    $$('#rows button').forEach((b, i) => {
      const v = d.top[i];
      $('b', b).textContent = compact(v.views);
      if (b.dataset.yt === v.id) return;
      b.dataset.yt = v.id; b.dataset.title = v.title; b.dataset.short = +v.short; $('span', b).textContent = v.title;
    });
  }
  const get = (u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw 0; return r.json(); });
  get('https://raw.githubusercontent.com/hackermanushya-stack/yash/main/assets/data/channel.json').catch(() => get('assets/data/channel.json')).then(numbers).catch(() => {});
  new IntersectionObserver(([e], me) => {
    if (!e.isIntersecting || counted) return;
    me.disconnect();
    const t0 = performance.now();
    const step = (t) => {
      const u = Math.min(1, Math.max(0, (t - t0) / 1300)), k = 1 - Math.pow(1 - u, 4);
      big.textContent = Math.round(viewsNow * (0.55 + 0.45 * k)).toLocaleString('en-US');
      if (u < 1) requestAnimationFrame(step); else { counted = true; big.textContent = viewsNow.toLocaleString('en-US'); }
    };
    requestAnimationFrame(step);
  }, { threshold: 0.4 }).observe(big);
  /* with a mouse, the video's picture follows the pointer along the row */
  if (mouse) {
    const peek = $('#peek');
    peek.addEventListener('error', () => { const q = peek.src.replace(/[^/]+$/, 'hqdefault.jpg'); if (peek.src !== q) peek.src = q; });
    $$('#rows button').forEach((b) => {
      const put = (e) => {
        const w = peek.offsetWidth || 200, h = peek.offsetHeight || 280;
        peek.style.transform = `translate(${Math.max(12, Math.min(innerWidth - w - 24, e.clientX + 28))}px,${Math.max(12, Math.min(innerHeight - h - 12, e.clientY - h / 2))}px) rotate(-3deg)`;
      };
      b.addEventListener('pointerenter', (e) => { peek.src = `https://i.ytimg.com/vi/${b.dataset.yt}/${b.dataset.short === '1' ? 'oar2' : 'hq720'}.jpg`; peek.hidden = false; put(e); });
      b.addEventListener('pointermove', put);
      b.addEventListener('pointerleave', () => { peek.hidden = true; });
    });
  }

  const lock = () => root.classList.toggle('no-scroll', player.open);

  /* ---------- menu, active section, scroll progress ---------- */
  const nav = $('#nav'), burger = $('#burger');
  const bar = $('#bar');
  const menu = (open) => { bar.classList.toggle('is-menu', open); nav.classList.toggle('is-open', open); burger.setAttribute('aria-expanded', open); };
  burger.addEventListener('click', () => menu(burger.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) menu(false); });

  const links = $$('a', nav), parts = links.map((a) => $(a.getAttribute('href')));
  let queued = false;
  const onScroll = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.classList.toggle('is-over', $('#results').getBoundingClientRect().top > 70);
    let cur = -1;
    parts.forEach((p, i) => { if (p.getBoundingClientRect().top < innerHeight * 0.4) cur = i; });
    if (scrollY >= max - 4) cur = parts.length - 1;
    links.forEach((a, i) => (i === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- silent previews (made on first use) ---------- */
  function preview(host, on) {
    if (!host || !host.dataset.pv || calm || saver) return;
    let v = $('video', host);
    if (!on) { if (v) { v.classList.remove('on'); v.pause(); } return; }
    if (!v) {
      v = document.createElement('video');
      v.className = 'pv'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1; v.src = host.dataset.pv;
      v.addEventListener('playing', () => { if (!v.paused) v.classList.add('on'); });
      host.append(v); const go = $('.go', host); if (go) host.append(go);
    } else if (!v.paused) return;
    else if (v.readyState > 2) v.classList.add('on');
    v.play().catch(() => {});
  }
  const tiles = $$('.tile[data-pv]');
  if (mouse) {
    tiles.forEach((t) => {
      if (t.closest('.feat')) return;
      t.addEventListener('pointerenter', () => preview(t, true));
      t.addEventListener('pointerleave', () => preview(t, false));
      t.addEventListener('focus', () => preview(t, true));
      t.addEventListener('blur', () => preview(t, false));
    });
  }
  /* the featured reel shows its poster first, then plays while it stays on screen */
  const feat = $('.feat .tile');
  let dwell = 0;
  new IntersectionObserver(([e]) => {
    clearTimeout(dwell);
    if (e.intersectionRatio > 0.55) dwell = setTimeout(() => preview(feat, !player.open), 1600);
    else preview(feat, false);
  }, { threshold: [0, 0.56] }).observe(feat);

  /* the After Effects card loops real motion graphics while it is on screen */
  const loops = new IntersectionObserver((es) => es.forEach((e) => preview(e.target, e.isIntersecting && !player.open)), { threshold: 0.35 });
  $$('.tool__pic[data-pv]').forEach((p) => loops.observe(p));

  /* ---------- filters ---------- */
  const chips = $$('[data-filter]');
  const filter = (f) => {
    chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.filter === f));
    $$('[data-group]').forEach((g) => { g.hidden = f !== 'all' && g.dataset.group !== f; });
    onScroll();
  };
  chips.forEach((c) => c.addEventListener('click', () => filter(c.dataset.filter)));
  $$('[data-filter-link]').forEach((a) => a.addEventListener('click', () => filter(a.dataset.filterLink)));

  /* ---------- player: previous / next, arrow keys, shareable links ---------- */
  const player = $('#player'), stage = $('#stage'), link = $('#playerLink');
  const list = [$('.feat .tile'), ...$$('.grid .tile'), ...$$('#rows button')];
  const byId = Object.fromEntries(list.map((b) => [b.dataset.work, b]));
  const home = location.pathname + location.search;
  let id = null;

  function load(work, start) {
    const d = byId[work].dataset, i = list.indexOf(byId[work]);
    id = work;
    let el;
    if (d.img) {
      el = new Image(); el.src = d.img; el.alt = d.title;
      el.style.setProperty('--r1', 16 / 9);
    } else {
      el = document.createElement('iframe');
      el.title = d.title; el.allowFullscreen = true;
      el.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      el.referrerPolicy = 'strict-origin-when-cross-origin';
      el.src = d.yt
        ? `https://www.youtube-nocookie.com/embed/${d.yt}?autoplay=1&rel=0&playsinline=1${start ? `&start=${start}` : ''}`
        : `https://drive.google.com/file/d/${d.drive}/preview`;
      el.style.setProperty('--r1', (d.short ? d.short === '0' : byId[work].style.getPropertyValue('--ar').trim() === '16/9') ? 16 / 9 : 9 / 16);
    }
    stage.replaceChildren(el);
    $('#playerTitle').textContent = d.title;
    const out = d.link || (d.yt && `https://www.youtube.com/watch?v=${d.yt}`) || (d.drive && `https://drive.google.com/file/d/${d.drive}/view`);
    link.hidden = !out;
    if (out) { link.href = out; link.textContent = d.yt ? 'YouTube ↗' : d.drive ? 'Drive ↗' : 'Full master ↗'; }
    $('#count').textContent = i < 0 ? '' : `${i + 1} of ${list.length}`;
  }
  function open(work, start) {
    if (!byId[work]) return;
    load(work, start);
    if (!player.open) {
      $$('video.pv').forEach((v) => v.pause());
      player.showModal(); run();
      lock();
      /* Back closes the player; the spare entry left by Close is reused, so Back never piles up */
      const go = history.state && history.state.shut ? 'replaceState' : 'pushState';
      history[go]({ work }, '', `#watch=${work}`);
    }
  }
  function shut() {
    if (player.open) player.close();
  }
  player.addEventListener('close', () => {
    stage.replaceChildren(); id = null;
    lock();
    if (history.state && history.state.work) history.replaceState({ shut: true }, '', home);
    run();
  });
  addEventListener('popstate', () => { if (player.open) shut(); });
  const step = (n) => {
    const i = list.indexOf(byId[id]);
    const w = list[(Math.max(0, i) + n + list.length) % list.length].dataset.work;
    load(w);
    history.replaceState({ work: w }, '', `#watch=${w}`);
  };
  $('#prev').addEventListener('click', () => step(-1));
  $('#next').addEventListener('click', () => step(1));
  $('[data-close]').addEventListener('click', shut);
  stage.addEventListener('click', (e) => { if (e.target === stage) shut(); });
  player.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-work]');
    if (b) open(b.dataset.work, b.dataset.start);
  });

  async function copy(text, btn) {
    const old = btn.dataset.label || (btn.dataset.label = btn.textContent);
    try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
    catch { btn.textContent = 'Copy failed'; }
    clearTimeout(btn.t); btn.t = setTimeout(() => (btn.textContent = old), 1800);
  }
  $('#playerCopy').addEventListener('click', (e) => copy(`${location.origin}${location.pathname}#watch=${id}`, e.currentTarget));
  $('#copyMail').addEventListener('click', (e) => copy(e.currentTarget.dataset.copy, e.currentTarget));

  /* ---------- contact ---------- */
  const form = $('#form'), status = $('#status'), send = $('#send');
  const need = $$('[required]', form);
  $$('[data-type]').forEach((a) => a.addEventListener('click', () => {
    form.project_type.value = a.dataset.type; mark(form.project_type, true);
    if (a.dataset.length) { form.video_length.value = a.dataset.length; mark(form.video_length, true); }
  }));
  /* "I want one like this" brings the edit on screen into the brief */
  const KIND = { 'a reel': [1, 1], 'a YouTube film': [2, 3], 'a thumbnail': [3, 4] };
  let filled = '';
  $('#want').addEventListener('click', () => {
    const [t, l] = KIND[cards[cur].dataset.kind], box = form.message;
    touched = true;
    form.project_type.selectedIndex = t; mark(form.project_type, true);
    form.video_length.selectedIndex = l; mark(form.video_length, true);
    if (!box.value.trim() || box.value === filled) { filled = `I want one like “${byId[work(cur)].dataset.title}”. `; box.value = filled; mark(box, true); }
  });
  function mark(el, ok) {
    ok ? el.removeAttribute('aria-invalid') : el.setAttribute('aria-invalid', 'true');
    $(`#${el.id}-e`).textContent = ok ? '' : el.dataset.msg;
  }
  need.forEach((el) => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => mark(el, true)));
  const say = (cls, text) => { status.className = `status ${cls}`; status.textContent = text; };
  function valid() {
    const bad = need.filter((el) => { const ok = !!el.value.trim(); mark(el, ok); return !ok; });
    if (bad.length) { bad[0].focus(); say('bad', 'Please complete the highlighted fields before sending.'); }
    else say('', '');
    return !bad.length;
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!valid()) return;
    send.disabled = true; send.textContent = 'Sending inquiry...';
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form) });
      const out = await res.json();
      if (!res.ok || !out.success) throw new Error(out.message);
      form.reset();
      say('ok', 'Inquiry sent. Yash will review your brief and reply shortly.');
    } catch {
      say('bad', 'The inquiry did not go through. Your details are still here: try again, or use Send on WhatsApp.');
    } finally {
      send.disabled = false; send.textContent = 'Send inquiry';
    }
  });
  $('#sendWa').addEventListener('click', () => {
    if (!valid()) return;
    const f = form.elements;
    const text = [`Hi Yash, I'm ${f.name.value.trim()}.`, `Project: ${f.project_type.value}`, `Length: ${f.video_length.value}`,
      f.footage_link.value.trim() && `Footage: ${f.footage_link.value.trim()}`, `Reply to: ${f.contact_handle.value.trim()}`, '', f.message.value.trim()]
      .filter((l) => l !== false && l !== undefined && l !== null).filter((l, i, a) => l !== '' || i === a.length - 2).join('\n');
    window.open(`https://wa.me/919421641610?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });

  /* ---------- start ---------- */
  if (calm || saver) cards.forEach((c) => { if (c.dataset.clip) $('img', c).src = `assets/posters/${$('button', c).dataset.work}.webp?v=2`; });
  addEventListener('resize', clock);
  paint(true); setWanted(wanted); requestAnimationFrame(tick);
  const shared = location.hash.match(/^#watch=([\w-]+)$/);
  if (shared && byId[shared[1]]) {
    history.replaceState(null, '', home);
    open(shared[1]);
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.25 }).observe(hero);
})();
