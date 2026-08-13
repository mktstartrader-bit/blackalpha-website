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

/* aurora costs nothing once the hero is out of view */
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
  $$(".t-dark").forEach(el => themeIO.observe(el));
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

/* AI section: a live node graph that reacts to the cursor.
   rAF only runs while the section is on screen, so it costs nothing on the
   rest of the page. Skipped entirely under reduced motion. */
const aiCv = $("#aiCanvas");
if (aiCv && !REDUCE){
  const ctx = aiCv.getContext("2d", { alpha: true });
  const sec = aiCv.closest(".ai");
  const LINK = 148, PULL = 190;
  let w = 0, h = 0, dpr = 1, nodes = [], raf = 0, live = false;
  const mouse = { x: -9999, y: -9999 };

  const size = () => {
    const r = sec.getBoundingClientRect();
    dpr = 1;   // diffuse graph: a retina buffer costs 4x fill for no visible gain
    w = aiCv.width  = Math.max(1, Math.round(r.width  * dpr));
    h = aiCv.height = Math.max(1, Math.round(r.height * dpr));
    const count = Math.min(40, Math.max(16, Math.round(r.width / 34)));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - .5) * .16 * dpr, vy: (Math.random() - .5) * .16 * dpr,
      r: (Math.random() * 1.5 + 1) * dpr
    }));
  };

  let lastPaint = 0;
  const STEP = 1000 / 30;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - lastPaint < STEP) return;   // 30fps is plenty for a slow drift
    lastPaint = now;
    ctx.clearRect(0, 0, w, h);
    const link = LINK * dpr, pull = PULL * dpr;

    for (const n of nodes){
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;
    }
    // edges between nearby nodes, faded by distance
    for (let i = 0; i < nodes.length; i++){
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++){
        const b = nodes[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx*dx + dy*dy;
        if (d2 > link*link) continue;
        const t = 1 - Math.sqrt(d2) / link;
        ctx.strokeStyle = `rgba(255,255,255,${(t * .26).toFixed(3)})`;
        ctx.lineWidth = dpr * .7;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    // the cursor becomes a node too, so the graph answers the pointer
    for (const n of nodes){
      const dx = n.x - mouse.x, dy = n.y - mouse.y;
      const d = Math.hypot(dx, dy);
      const near = d < pull ? 1 - d / pull : 0;
      if (near > 0){
        ctx.strokeStyle = `rgba(255,255,255,${(near * .34).toFixed(3)})`;
        ctx.lineWidth = dpr * .8;
        ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
      ctx.fillStyle = `rgba(255,255,255,${(.45 + near * .55).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r * (1 + near * .8), 0, 6.2832); ctx.fill();
    }
  };

  const start = () => { if (!live){ live = true; raf = requestAnimationFrame(frame); } };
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
  document.addEventListener("visibilitychange", () => { document.hidden ? stop() : (sec.classList.contains("paused") || start()); });

  if (matchMedia("(pointer:fine)").matches){
    sec.addEventListener("pointermove", (ev) => {
      const r = aiCv.getBoundingClientRect();
      mouse.x = (ev.clientX - r.left) * dpr;
      mouse.y = (ev.clientY - r.top)  * dpr;
    });
    sec.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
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
      submit.disabled = false; submit.style.opacity = ""; label.textContent = "Send message";
    }, 800);
  });
}
})();
