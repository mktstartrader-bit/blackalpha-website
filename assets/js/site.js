(() => {
"use strict";
const $  = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* reveals: one observer, unobserve on first hit, no scroll handler anywhere */
if (!REDUCE){
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); }
  }, { rootMargin:"0px 0px -8% 0px", threshold:.12 });
  $$(".rv").forEach(el => io.observe(el));
} else {
  $$(".rv").forEach(el => el.classList.add("in"));
}

/* sequenced blocks: add .go once they enter, and let CSS own the timing.
   Used by the four-step approach, where the order carries meaning. */
const seq = $$("[data-seq]");
if (seq.length){
  const sio = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting){ e.target.classList.add("go"); sio.unobserve(e.target); }
  }, { threshold:.25 });
  seq.forEach(el => sio.observe(el));
}

/* the hero mark stops drifting once the hero is out of view */
const hero = document.querySelector(".hero");
if (hero) new IntersectionObserver(([e]) => hero.classList.toggle("paused", !e.isIntersecting))
  .observe(hero);

/* nav: condensed state and light/dark inversion, both observer driven */
const nav = $("#nav");
if (!nav) return;
const sentinel = document.createElement("div");
sentinel.style.cssText = "position:absolute;top:0;height:1px;width:1px;pointer-events:none";
document.body.prepend(sentinel);
new IntersectionObserver(([e]) => nav.classList.toggle("stuck", !e.isIntersecting)).observe(sentinel);

/* a 1px band at the nav's midline decides which theme sits under it */
const BAND = 36;
const lit = new Set();
let themeIO;
const buildThemeIO = () => {
  themeIO?.disconnect();
  lit.clear();
  themeIO = new IntersectionObserver((es) => {
    for (const e of es) e.isIntersecting ? lit.add(e.target) : lit.delete(e.target);
    nav.classList.toggle("on-dark", lit.size > 0);
  }, { rootMargin:`-${BAND}px 0px -${Math.max(0, innerHeight - BAND - 1)}px 0px` });
  $$(".t-dark, .t-grey").forEach(el => themeIO.observe(el));
};
buildThemeIO();
addEventListener("resize", buildThemeIO, { passive:true });

/* expanding panels: click, and hover on pointer-fine devices */
const panels = $$(".panel");
const open = (p) => panels.forEach(x => x.setAttribute("aria-expanded", String(x === p)));
panels.forEach(p => {
  p.addEventListener("click", () => open(p));
  p.addEventListener("focus", () => open(p));
});
if (matchMedia("(pointer:fine)").matches && !REDUCE)
  panels.forEach(p => p.addEventListener("pointerenter", () => open(p)));

/* AI section: a flowing particle-wave mesh.
   A grid of points is displaced by summed sine waves and projected with
   perspective, so it reads as a landscape receding to a horizon. Kept cheap
   by rendering at 1x, running at 30fps, drawing square dots rather than arcs,
   and bucketing by brightness so fillStyle is set a handful of times per
   frame instead of once per point. rAF only runs while the section is on
   screen. */
const aiCv = $("#aiCanvas");
if (aiCv && !REDUCE){
  const ctx = aiCv.getContext("2d", { alpha: true });
  const sec = aiCv.closest(".ai");
  const BUCKETS = 12;                 // brightness levels, one fillStyle each

  let w = 0, h = 0, cols = 0, rows = 0, horizonY = 0;
  let raf = 0, live = false, lastPaint = 0, t = 0;
  const STEP = 1000 / 30;
  const mouse = { x: -9999, y: -9999, on: false };
  const bins = Array.from({ length: BUCKETS }, () => []);   // reused, never reallocated

  const size = () => {
    const r = sec.getBoundingClientRect();
    w = aiCv.width  = Math.max(1, Math.round(r.width));
    h = aiCv.height = Math.max(1, Math.round(r.height));
    cols = Math.max(24, Math.min(128, Math.round(w / 13)));
    rows = Math.max(16, Math.min(46, Math.round(h / 26)));
    horizonY = h * 0.30;              // the top third stays empty, as in the reference
  };

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - lastPaint < STEP) return;
    lastPaint = now;
    t += 0.015;

    ctx.clearRect(0, 0, w, h);
    for (const b of bins) b.length = 0;

    const cx = w / 2, TAU = Math.PI * 2;
    for (let j = 0; j < rows; j++){
      // rows bunch toward the horizon, so the surface recedes
      const rowT = j / (rows - 1);
      const p = Math.pow(rowT, 1.9);
      const yBase = horizonY + (h * 1.18 - horizonY) * p;
      const rowW  = w * (0.16 + 1.12 * p);
      const amp   = 7 + 52 * p;
      const dot   = p > 0.55 ? 2 : p > 0.26 ? 1.5 : 1;
      const depth = 0.42 + 0.58 * p;
      const v = rowT * Math.PI * 3;

      for (let i = 0; i < cols; i++){
        const colT = i / (cols - 1);
        const sx = cx + (colT - 0.5) * rowW;
        if (sx < -6 || sx > w + 6) continue;

        const u = colT * TAU * 2;
        // three summed waves give the folded, dune-like surface
        const wave = Math.sin(u + t * 0.9) * 0.55
                   + Math.sin(v * 1.3 - t * 0.7) * 0.45
                   + Math.sin((u + v) * 0.7 + t * 0.4) * 0.35;
        const sy = yBase + wave * amp;
        if (sy < -6 || sy > h + 6) continue;

        // crests catch the light; the cursor lifts a soft pool
        let lit = 0.18 + 0.92 * Math.pow((wave + 1.35) / 2.7, 1.35);
        if (mouse.on){
          const dx = sx - mouse.x, dy = sy - mouse.y;
          const d2 = dx*dx + dy*dy;
          if (d2 < 48400) lit += (1 - Math.sqrt(d2) / 220) * 0.9;
        }
        const a = Math.max(0, Math.min(1, lit)) * depth;
        if (a < 0.04) continue;

        bins[Math.min(BUCKETS - 1, (a * BUCKETS) | 0)].push(sx, sy, dot);
      }
    }

    // one fillStyle per brightness level, then that level's points in one pass
    for (let b = 0; b < BUCKETS; b++){
      const arr = bins[b];
      if (!arr.length) continue;
      ctx.fillStyle = `rgba(230,255,40,${((b + 0.5) / BUCKETS).toFixed(3)})`;   // brand lime
      for (let k = 0; k < arr.length; k += 3) ctx.fillRect(arr[k], arr[k+1], arr[k+2], arr[k+2]);
    }
  };

  const animates = () => innerWidth >= 760 && matchMedia("(pointer:fine)").matches;
  const paintOnce = () => { lastPaint = -1e9; frame(performance.now()); cancelAnimationFrame(raf); live = false; };
  const start = () => {
    if (!animates()){ paintOnce(); return; }
    if (!live){ live = true; raf = requestAnimationFrame(frame); }
  };
  const stop  = () => { if (live){ live = false; cancelAnimationFrame(raf); } };

  let sized = 0;
  const sizeIfChanged = () => {
    const r = sec.getBoundingClientRect();
    const key = Math.round(r.width) * 1e5 + Math.round(r.height);
    if (key !== sized){ sized = key; size(); }
  };
  size();
  addEventListener("resize", sizeIfChanged, { passive: true });
  new IntersectionObserver(([e]) => {
    sec.classList.toggle("paused", !e.isIntersecting);
    if (e.isIntersecting){ sizeIfChanged(); start(); } else stop();
  }, { threshold: 0 }).observe(sec);
  document.addEventListener("visibilitychange", () => {
    document.hidden ? stop() : (sec.classList.contains("paused") || start());
  });

  if (matchMedia("(pointer:fine)").matches){
    sec.addEventListener("pointermove", (ev) => {
      const r = aiCv.getBoundingClientRect();
      mouse.x = ev.clientX - r.left; mouse.y = ev.clientY - r.top; mouse.on = true;
    });
    sec.addEventListener("pointerleave", () => { mouse.on = false; });
  }
}

/* cursor spotlight on the AI cards */
if (matchMedia("(pointer:fine)").matches && !REDUCE){
  let pending = 0;
  $$("[data-spot]").forEach(card => {
    card.addEventListener("pointermove", (ev) => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${((ev.clientX - r.left) / r.width) * 100}%`);
        card.style.setProperty("--my", `${((ev.clientY - r.top) / r.height) * 100}%`);
        pending = 0;
      });
    });
  });
}

/* mobile sheet */
const burger = $("#burger"), sheet = $("#sheet");
if (burger && sheet){
  const setSheet = (o) => {
    sheet.classList.toggle("on", o);
    o ? sheet.removeAttribute("inert") : sheet.setAttribute("inert","");
    burger.setAttribute("aria-expanded", String(o));
    burger.setAttribute("aria-label", o ? "Close menu" : "Open menu");
    document.body.classList.toggle("lock", o);
    if (o) sheet.querySelector("a")?.focus();
  };
  burger.addEventListener("click", () => setSheet(!sheet.classList.contains("on")));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sheet.classList.contains("on")){ setSheet(false); burger.focus(); }
  });
  $$("#sheet a").forEach(a => a.addEventListener("click", () => setSheet(false)));
  matchMedia("(min-width:1001px)").addEventListener("change", (e) => { if (e.matches) setSheet(false); });
}

/* services dropdown: click/keyboard toggle; CSS also opens it on hover */
const ddBtn = $(".dd__btn");
if (ddBtn){
  const dd = ddBtn.closest(".dd");
  const setDD = (o) => ddBtn.setAttribute("aria-expanded", String(o));
  ddBtn.addEventListener("click", () => setDD(ddBtn.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", (e) => { if (!dd.contains(e.target)) setDD(false); });
  dd.addEventListener("keydown", (e) => { if (e.key === "Escape"){ setDD(false); ddBtn.focus(); } });
  $$(".dd__menu a").forEach(a => a.addEventListener("click", () => { setDD(false); ddBtn.blur(); }));
}

/* rails: one dot per card for services, prev/next for testimonials.
   Position is read on scroll inside rAF, never on every event. */
const step = (rail) => {
  const c = rail.firstElementChild;
  return c ? c.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap || 16) : rail.clientWidth;
};
const nearest = (rail) => Math.round(rail.scrollLeft / step(rail));

const svcRail = $("#svcRail"), svcDots = $("#svcDots");
if (svcRail && svcDots){
  const cards = [...svcRail.children];
  cards.forEach((_, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.tabIndex = -1;
    b.addEventListener("click", () => svcRail.scrollTo({ left: i * step(svcRail) }));
    svcDots.appendChild(b);
  });
  let q = 0;
  const mark = () => {
    q = 0;
    const max = svcRail.scrollWidth - svcRail.clientWidth;
    const i = svcRail.scrollLeft >= max - 2 ? cards.length - 1 : nearest(svcRail);
    [...svcDots.children].forEach((d, k) => d.setAttribute("aria-current", String(k === i)));
  };
  svcRail.addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(mark); }, { passive:true });
  mark();
}

const tRail = $("#tRail"), tPrev = $("#tPrev"), tNext = $("#tNext");
if (tRail && tPrev && tNext){
  tPrev.addEventListener("click", () => tRail.scrollBy({ left: -step(tRail) }));
  tNext.addEventListener("click", () => tRail.scrollBy({ left:  step(tRail) }));
  let q = 0;
  const edges = () => {
    q = 0;
    tPrev.disabled = tRail.scrollLeft <= 2;
    tNext.disabled = tRail.scrollLeft >= tRail.scrollWidth - tRail.clientWidth - 2;
  };
  tRail.addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(edges); }, { passive:true });
  addEventListener("resize", edges, { passive:true });
  edges();
}

/* form. This file is shared across pages, so every block guards its own
   elements; the About page has no form and must not throw here. */
const form = $("#form");
if (form){
  const sent = $("#sent"), submit = $("#submit"), label = $("#submitLabel");
  const ok = (el) => {
    if (!el.value.trim()) return false;
    if (el.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value);
    if (el.type === "tel")   return el.value.replace(/\D/g,"").length >= 7;
    return true;
  };
  const mark = (el) => el.closest(".field").classList.toggle("bad", !ok(el));
  const fields = () => $$("#form input, #form select, #form textarea");
  fields().forEach(el => {
    el.addEventListener("blur",  () => mark(el));
    el.addEventListener("input", () => { if (el.closest(".field").classList.contains("bad")) mark(el); });
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = fields(); f.forEach(mark);
    const bad = f.find(el => !ok(el));
    if (bad){ bad.focus(); return; }
    submit.disabled = true; submit.style.opacity = ".6"; label.textContent = "Sending";
    setTimeout(() => {               // demo only: wire to the real endpoint
      form.reset(); sent.classList.add("on");
      submit.disabled = false; submit.style.opacity = ""; label.textContent = "Send Message";
    }, 800);
  });
}
})();
