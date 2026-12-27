(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saver = !!(navigator.connection && navigator.connection.saveData);
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  $('#yr').textContent = new Date().getFullYear();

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
    $('#progress').style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    bar.classList.toggle('is-over', $('.nle').getBoundingClientRect().top > 70);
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

  /* ---------- front page: one film, one timeline ----------
     edit.mp4 holds five scenes back to back, colour in the top half and the cut-out matte in the bottom half.
     WebGL joins the two, so the speakers stand free over the page. The timeline is the film's real clock. */
  const st = $('#stage1'), nle = $('#nle'), headEl = $('#nleHead'), timeEl = $('#nleTime'), nameEl = $('#nleName'), full = $('#nleFull'), playBtn = $('#nlePlay');
  const FPS = 30, cells = $$('.nle__clip', nle);
  const looks = [
    ['#1f3dff', '#4a63ff', '#d8ff2e', 0], ['#2a0050', '#2a0050', '#e2c5ff', 0, 'grid'], ['#b00b14', '#d32a2f', '#ffffff', 0.3], ['#064a50', '#0d6a70', '#b6ff5c', 0.3], ['#cf3a00', '#ff6a2b', '#ffe14d', 0.264, '', 0.752],
  ];
  let sum = 0;
  const scenes = cells.map((c, i) => { const n = +c.style.getPropertyValue('--n'), s = { from: sum, n, cell: c, look: looks[i] }; sum += n; return s; });
  const total = sum / FPS;
  let scene = -1, wanted = !calm, heroSeen = true, scrub = false, pending = null, film = null, paint = null;
  const pad = (n) => String(n).padStart(2, '0');
  const sceneAt = (f) => { let i = scenes.findIndex((s) => f < s.from + s.n); return i < 0 ? scenes.length - 1 : i; };
  function setScene(i, soft) {
    if (i === scene) return;
    const first = scene < 0; scene = i;
    const [field, frame, chip, , extra, wide] = scenes[i].look;
    st.style.setProperty('--field', field); st.style.setProperty('--frame', frame); st.style.setProperty('--chip', chip); st.style.setProperty('--fw', wide || 0.856);
    st.classList.toggle('has-grid', extra === 'grid'); st.classList.toggle('no-frame', extra === 'grid');
    cells.forEach((c, k) => c.classList.toggle('is-on', k === i));
    const src = byId[scenes[i].cell.dataset.work];
    nameEl.textContent = src.dataset.title; full.dataset.work = src.dataset.work;
    if (!first && !soft) { st.classList.remove('is-cut'); void st.offsetWidth; st.classList.add('is-cut'); }
  }
  /* where the red line stands: inside the clip, so the small gaps between clips never shift it */
  function setClock(t) {
    const f = Math.max(0, Math.min(sum - 0.01, t * FPS)), i = sceneAt(f), c = scenes[i].cell;
    headEl.style.transform = `translateX(${c.offsetLeft + c.offsetWidth * ((f - scenes[i].from) / scenes[i].n)}px)`;
    timeEl.textContent = `00:${pad(Math.floor(f / FPS))}:${pad(Math.floor(f % FPS))}`;
    nle.setAttribute('aria-valuenow', (f / FPS).toFixed(1)); nle.setAttribute('aria-valuetext', `${(f / FPS).toFixed(1)} seconds`);
  }
  function show(t, soft) { setScene(sceneAt(Math.floor(t * FPS + 0.01)), soft); if (!scrub) setClock(t); }

  function painter(canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform float side;void main(){vec3 c=texture2D(t,vec2(v.x,min(v.y,.997)*.5)).rgb;float m=texture2D(t,vec2(v.x,max(v.y,.003)*.5+.5)).r;m=smoothstep(.05,.95,m);if(side>0.&&abs(v.x-.5)>side)m=0.;gl_FragColor=vec4(c*m,m);}'));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const side = gl.getUniformLocation(p, 'side');
    return (v, w) => { gl.uniform1f(side, w); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  }
  function frame(t, soft) {
    show(t, soft);
    paint(film, scenes[scene].look[3]);
    $('#heroFirst').hidden = true;
  }
  const run = () => { if (!film) return; if (wanted && heroSeen && !scrub && !player.open && !document.hidden) film.play().catch(() => {}); else film.pause(); };
  function seek(t) {
    pending = Math.max(0, Math.min(total - 0.04, t)); setClock(pending);
    if (film && !film.seeking) { film.currentTime = pending; pending = null; }
    else if (!film) setScene(sceneAt(pending * FPS), true);
  }
  function startHero() {
    if (saver) return;
    paint = painter($('#heroCut'));
    if (!paint) return;
    film = document.createElement('video');
    film.muted = true; film.loop = true; film.playsInline = true; film.preload = 'auto';
    film.setAttribute('aria-hidden', 'true'); film.tabIndex = -1;
    film.style.cssText = 'position:absolute;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
    film.src = 'assets/hero/edit.mp4';
    st.append(film);
    const loop = film.requestVideoFrameCallback
      ? () => film.requestVideoFrameCallback((_, m) => { frame(m.mediaTime, scrub); loop(); })
      : () => requestAnimationFrame(() => { if (!film.paused && film.readyState > 1) frame(film.currentTime, scrub); loop(); });
    loop();
    film.addEventListener('seeked', () => {
      if (!film.requestVideoFrameCallback) frame(film.currentTime, scrub);
      if (pending !== null) { const t = pending; pending = null; film.currentTime = t; }
    });
    run();
  }
  const setWanted = (w) => {
    wanted = w; run();
    playBtn.setAttribute('aria-pressed', !w); playBtn.setAttribute('aria-label', w ? 'Pause' : 'Play');
    $('path', playBtn).setAttribute('d', w ? 'M2 1h3.4v12H2zM8.6 1H12v12H8.6z' : 'M2.5 1v12l10-6z');
  };
  const pointAt = (e) => {
    const c = scenes.map((s) => s.cell.getBoundingClientRect()), x = e.clientX;
    let i = c.findIndex((r) => x < r.right + 1.5); if (i < 0) i = c.length - 1;
    return (scenes[i].from + scenes[i].n * Math.min(0.999, Math.max(0, (x - c[i].left) / c[i].width))) / FPS;
  };
  nle.addEventListener('pointerdown', (e) => { if (e.button) return; scrub = true; nle.setPointerCapture(e.pointerId); run(); seek(pointAt(e)); });
  nle.addEventListener('pointermove', (e) => { if (scrub) seek(pointAt(e)); });
  const letGo = () => { if (scrub) { scrub = false; run(); } };
  nle.addEventListener('pointerup', letGo); nle.addEventListener('pointercancel', letGo);
  nle.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 0.2, ArrowUp: 0.2, ArrowLeft: -0.2, ArrowDown: -0.2, PageUp: 1, PageDown: -1 }[e.key];
    const now = +nle.getAttribute('aria-valuenow');
    if (step) { e.preventDefault(); setWanted(false); seek(now + step); }
    else if (e.key === 'Home') { e.preventDefault(); seek(0); }
    else if (e.key === 'End') { e.preventDefault(); seek(total); }
    else if (e.key === ' ') { e.preventDefault(); setWanted(!wanted); }
  });
  playBtn.addEventListener('click', () => setWanted(!wanted));
  document.addEventListener('visibilitychange', run);
  /* layers drift a little with the mouse, so the depth is felt */
  if (mouse && !calm) {
    let tx = 0, ty = 0, cx = 0, cy = 0, on = false;
    const ease = () => {
      cx += (tx - cx) * 0.1; cy += (ty - cy) * 0.1;
      st.style.setProperty('--px', cx.toFixed(3)); st.style.setProperty('--py', cy.toFixed(3));
      on = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.004;
      if (on) requestAnimationFrame(ease);
    };
    st.addEventListener('pointermove', (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; if (!on) { on = true; requestAnimationFrame(ease); } });
  }

  /* ---------- live channel numbers (saved every day by .github/workflows/channel.yml) ---------- */
  const compact = (n) => (n >= 1e6 ? `${(Math.floor(n / 1e4) / 100).toFixed(2)}M` : n >= 1000 ? `${Math.floor(n / 1000)}K` : String(n));
  const put = (k, v) => $$(`[data-n=${k}]`).forEach((el) => { el.textContent = v; });
  const viewsEl = $('.res__num');
  let viewsNow = +viewsEl.textContent.replace(/\D/g, ''), counted = calm;
  function numbers(d) {
    if (!(d && d.views > 0 && Array.isArray(d.top) && d.top.length > 2)) return;
    viewsNow = d.views;
    if (counted) put('views', d.views.toLocaleString('en-US'));
    put('viewsShort', compact(d.views)); put('videos', d.videos);
    put('past', d.top.filter((v) => v.views >= 1e5).length);
    const m = /^([\d.,]+)([KM]?)$/.exec(d.subscribers || '');
    if (m) put('times', Math.floor(d.top[0].views / (parseFloat(m[1].replace(/,/g, '')) * { '': 1, K: 1e3, M: 1e6 }[m[2]])));
    const best = d.top.slice(0, 3).sort((a, b) => a.short - b.short);
    $$('#hits li').forEach((li, i) => {
      const v = best[i], b = $('.tile', li), img = $('img', b);
      $('p b', li).textContent = compact(v.views);
      if (b.dataset.yt === v.id) return;
      li.className = v.short ? 'is-short' : 'is-long'; li.style.setProperty('--w', v.short ? 0.5625 : 1.7778);
      b.style.setProperty('--ar', v.short ? '9/16' : '16/9'); b.dataset.yt = v.id; b.dataset.title = v.title; b.setAttribute('aria-label', `Play ${v.title}`);
      img.src = `https://i.ytimg.com/vi/${v.id}/${v.short ? 'oar2' : 'maxresdefault'}.jpg`; $('h3', li).textContent = v.title;
    });
  }
  $$('#hits img').forEach((im) => im.addEventListener('error', () => { const q = im.src.replace(/[^/]+$/, 'hqdefault.jpg'); if (im.src !== q) im.src = q; }));
  const get = (u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw 0; return r.json(); });
  get('https://raw.githubusercontent.com/hackermanushya-stack/yash/main/assets/data/channel.json').catch(() => get('assets/data/channel.json')).then(numbers).catch(() => {});
  /* the big number counts up once, when it is first seen */
  new IntersectionObserver(([e], me) => {
    if (!e.isIntersecting || counted) return;
    me.disconnect();
    const t0 = performance.now();
    const go = (t) => {
      const u = Math.min(1, Math.max(0, (t - t0) / 1300)), k = 1 - Math.pow(1 - u, 4);
      viewsEl.textContent = Math.round(viewsNow * (0.55 + 0.45 * k)).toLocaleString('en-US');
      if (u < 1) requestAnimationFrame(go); else { counted = true; viewsEl.textContent = viewsNow.toLocaleString('en-US'); }
    };
    requestAnimationFrame(go);
  }, { threshold: 0.4 }).observe(viewsEl);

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
  const list = [...$$('#hits .tile'), $('.show .tile'), ...$$('.item .tile')];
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
      player.showModal(); run();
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

  /* ---------- start ---------- */
  setWanted(wanted); setScene(0); setClock(0); startHero();
  addEventListener('resize', () => setClock(+nle.getAttribute('aria-valuenow')));
  new IntersectionObserver(([e]) => { heroSeen = e.isIntersecting; run(); }, { threshold: 0.05 }).observe(st);
})();
