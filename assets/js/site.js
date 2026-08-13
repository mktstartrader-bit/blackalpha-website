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
