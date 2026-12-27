(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saver = !!(navigator.connection && navigator.connection.saveData);
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  $('#yr').textContent = new Date().getFullYear();

  /* ---------- menu, active section, scroll progress ---------- */
  const nav = $('#nav'), burger = $('#burger');
  const menu = (open) => { nav.classList.toggle('is-open', open); burger.setAttribute('aria-expanded', open); };
  burger.addEventListener('click', () => menu(burger.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) menu(false); });

  const links = $$('a', nav), parts = links.map((a) => $(a.getAttribute('href')));
  let queued = false;
  const onScroll = () => {
    queued = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    $('#progress').style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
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
      ($('.clip__pic', host) || host).append(v);
      const label = $('.tile__play', host); if (label) host.append(label);
    } else if (!v.paused) return;
    else if (v.readyState > 2) v.classList.add('on');
    v.play().catch(() => {});
  }
  const tiles = $$('.tile[data-pv]');
  if (mouse) {
    tiles.forEach((t) => {
      if (t.closest('.show')) return;
      t.addEventListener('pointerenter', () => preview(t, true));
      t.addEventListener('pointerleave', () => preview(t, false));
      t.addEventListener('focus', () => preview(t, true));
      t.addEventListener('blur', () => preview(t, false));
    });
  }
  /* the featured reel shows its poster first, then plays while it stays on screen */
  const feat = $('.show .tile');
  let dwell = 0;
  new IntersectionObserver(([e]) => {
    clearTimeout(dwell);
    if (e.intersectionRatio > 0.55) dwell = setTimeout(() => preview(feat, !player.open), 1600);
    else preview(feat, false);
  }, { threshold: [0, 0.56] }).observe(feat);

  /* the After Effects card loops real motion graphics while it is on screen */
  const loops = new IntersectionObserver((es) => es.forEach((e) => preview(e.target, e.isIntersecting && !player.open)), { threshold: 0.35 });
  $$('.tool__pic[data-pv]').forEach((p) => loops.observe(p));

  /* ---------- hero timeline ---------- */
  const tl = $('#tl'), track = $('#tlTrack'), now = $('#tlNow'), pauseBtn = $('#tlPause');
  const set = track.firstElementChild;
  for (let i = 0; i < 2; i++) {
    const copy = set.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    $$('button', copy).forEach((b) => (b.tabIndex = -1));
    track.append(copy);
  }
  const clips = $$('.clip', track);
  let x = 0, width = 1, boxes = [], live = null, paused = calm, vel = 0, drag = null, moved = false, onScreen = true, hover = false, last = 0, aim = null;
  const measure = () => {
    width = set.getBoundingClientRect().width;
    const o = track.getBoundingClientRect().left;
    boxes = clips.map((c) => { const r = c.getBoundingClientRect(); return [r.left - o, r.width]; });
  };
  const secs = (t) => t.split(':').reduce((a, b) => a * 60 + +b, 0);
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const wrapX = () => { while (x > -width * 0.5) x -= width; while (x < -width * 1.5) x += width; };
  const nowB = $('b', now), nowS = $('span', now);
  let nowText = '';
  function draw() {
    track.style.transform = `translate3d(${x}px,0,0)`;
    const at = tl.clientWidth / 2 - x;
    const i = boxes.findIndex(([l, w]) => at >= l - 3 && at < l + w + 3);
    if (i < 0) return;
    const c = clips[i];
    if (c !== live) {
      if (live) { live.classList.remove('is-live'); preview(live, false); }
      live = c; c.classList.add('is-live'); preview(c, onScreen);
      nowB.textContent = c.dataset.name;
    }
    const len = c.dataset.len;
    const f = Math.min(1, Math.max(0, (at - boxes[i][0]) / boxes[i][1]));
    const text = len ? `${clock(secs(len) * f)} / ${len}` : 'Still';
    if (text !== nowText) nowS.textContent = nowText = text;
  }
  function tick(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (onScreen && !document.hidden && !player.open) {
      if (!drag) {
        if (aim !== null) { const d = aim - x; x += d * Math.min(1, dt * 8); if (Math.abs(d) < 0.5) aim = null; }
        else {
          vel *= Math.pow(0.04, dt);
          x += vel * dt;
          if (!paused && !hover && Math.abs(vel) < 40) x -= 42 * dt;
          wrapX();
        }
      }
      draw();
    }
    requestAnimationFrame(tick);
  }
  const centre = (i) => tl.clientWidth / 2 - boxes[i][0] - boxes[i][1] / 2;

  tl.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    aim = null; vel = 0; moved = false;
    drag = { id: e.pointerId, from: e.clientX, x, px: e.clientX, t: e.timeStamp };
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = e.clientX - drag.from;
    if (!moved && Math.abs(d) > 6) { moved = true; tl.classList.add('is-drag'); }
    if (!moved) return;
    x = drag.x + d;
    const k = x; wrapX(); drag.x += x - k;
    const dt = Math.max(1, e.timeStamp - drag.t) / 1000;
    vel = vel * 0.6 + ((e.clientX - drag.px) / dt) * 0.4;
    drag.px = e.clientX; drag.t = e.timeStamp;
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (e.timeStamp - drag.t > 90) vel = 0;
    vel = Math.max(-2600, Math.min(2600, vel));
    drag = null; tl.classList.remove('is-drag');
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  tl.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  tl.addEventListener('dragstart', (e) => e.preventDefault());
  tl.addEventListener('pointerenter', (e) => { hover = e.pointerType === 'mouse'; });
  tl.addEventListener('pointerleave', () => { hover = false; });
  tl.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); aim = null; vel = 0; x -= e.deltaX; wrapX();
  }, { passive: false });
  set.addEventListener('focusin', (e) => {
    const i = clips.indexOf(e.target.closest('.clip'));
    if (i < 0 || !e.target.matches(':focus-visible')) return;
    tl.scrollLeft = 0; vel = 0; aim = centre(i);
    setPaused(true);
  });
  tl.addEventListener('scroll', () => { tl.scrollLeft = 0; });
  function setPaused(p) {
    paused = p;
    pauseBtn.setAttribute('aria-pressed', p);
    pauseBtn.setAttribute('aria-label', p ? 'Play the timeline' : 'Pause the timeline');
    $('path', pauseBtn).setAttribute('d', p ? 'M2.5 1v12l10-6z' : 'M2 1h3.4v12H2zM8.6 1H12v12H8.6z');
  }
  pauseBtn.addEventListener('click', () => setPaused(!paused));
  setPaused(calm);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (live) preview(live, onScreen); }).observe(tl);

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
  const list = [$('.show .tile'), ...$$('.item .tile')];
  const byId = Object.fromEntries([...list, $('.clip[data-work=art]')].map((b) => [b.dataset.work, b]));
  const home = location.pathname + location.search;
  let id = null;

  function load(work, start) {
    const d = byId[work].dataset, i = list.indexOf(byId[work]);
    id = work;
    let el;
    if (d.img) {
      el = new Image(); el.src = d.img; el.alt = d.title;
      el.style.setProperty('--r1', work === 'art' ? 1.5 : 16 / 9);
    } else {
      el = document.createElement('iframe');
      el.title = d.title; el.allowFullscreen = true;
      el.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      el.referrerPolicy = 'strict-origin-when-cross-origin';
      el.src = d.yt
        ? `https://www.youtube-nocookie.com/embed/${d.yt}?autoplay=1&rel=0&playsinline=1${start ? `&start=${start}` : ''}`
        : `https://drive.google.com/file/d/${d.drive}/preview`;
      el.style.setProperty('--r1', byId[work].style.getPropertyValue('--ar').trim() === '16/9' ? 16 / 9 : 9 / 16);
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
      player.showModal();
      document.documentElement.classList.add('no-scroll');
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
    document.documentElement.classList.remove('no-scroll');
    if (history.state && history.state.work) history.replaceState({ shut: true }, '', home);
    if (live) preview(live, onScreen);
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

  const shared = location.hash.match(/^#watch=([\w-]+)$/);
  if (shared && byId[shared[1]]) {
    history.replaceState(null, '', home);
    open(shared[1]);
  }

  /* ---------- contact ---------- */
  const form = $('#form'), status = $('#status'), send = $('#send');
  const need = $$('[required]', form);
  $$('[data-type]').forEach((a) => a.addEventListener('click', () => {
    form.project_type.value = a.dataset.type; mark(form.project_type, true);
    if (a.dataset.length) { form.video_length.value = a.dataset.length; mark(form.video_length, true); }
  }));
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

  /* ---------- start the timeline once fonts have settled the widths ---------- */
  const begin = () => { measure(); x = -width + centre(0); wrapX(); draw(); };
  begin();
  document.fonts.ready.then(begin);
  addEventListener('resize', () => { measure(); wrapX(); });
  requestAnimationFrame((t) => { last = t; tick(t); });
})();
