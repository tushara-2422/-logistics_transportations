const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ */
/* Intro loader                                                        */
/* ------------------------------------------------------------------ */
const loader = document.getElementById("loader");
let introStart = Infinity;
window.addEventListener("load", () => {
  setTimeout(() => {
    loader.classList.add("done");
    document.body.classList.remove("is-loading");
    document.body.classList.add("loaded");
    introStart = performance.now();
    setTimeout(() => loader.remove(), 1600);
  }, reduceMotion ? 0 : 900);
});

/* ------------------------------------------------------------------ */
/* Hero: pointer tracking, route search → quote card                   */
/* ------------------------------------------------------------------ */
const pointer = { x: 0, y: 0, sx: 0, sy: 0 }; // target and smoothed pointer, -1..1
function updatePointer() {
  pointer.sx = lerp(pointer.sx, pointer.x, 0.07);
  pointer.sy = lerp(pointer.sy, pointer.y, 0.07);
}

// the hero search opens an email to the team with the route filled in
document.getElementById("heroSearch").addEventListener("submit", (e) => {
  e.preventDefault();
  const from = document.getElementById("hsFrom").value.trim();
  const to = document.getElementById("hsTo").value.trim();
  const subject = encodeURIComponent(`Quote request: ${from} → ${to}`);
  const body = encodeURIComponent(`Hi Carrivo,\n\nPlease send me a quote for a shipment from ${from} to ${to}.\n\nThanks!`);
  window.location.href = `mailto:hello@carrivo.example?subject=${subject}&body=${body}`;
});

/* ------------------------------------------------------------------ */
/* Nav: full bar on the hero, floating bar afterwards; highlights the  */
/* link for the section currently in view                              */
/* ------------------------------------------------------------------ */
const nav = document.getElementById("nav");
const navLinks = [...nav.querySelectorAll(".nav__links a")];
const spyTargets = navLinks.map((a) => document.querySelector(a.getAttribute("href")));
function updateNavActive() {
  const y = innerHeight * 0.35;
  let current = -1;
  spyTargets.forEach((sec, i) => {
    const r = sec.getBoundingClientRect();
    if (r.top <= y && r.bottom > y) current = i;
  });
  navLinks.forEach((a, i) => a.classList.toggle("active", i === current));
  placeBlob(navHover || navLinks[current] || null);
}

// dark blob that glides to the hovered link, or back to the active one
const navBox = nav.querySelector(".nav__links");
const navBlob = navBox.querySelector(".nav__blob");
let navHover = null, blobKey = "";
navLinks.forEach((a) => {
  a.addEventListener("pointerenter", () => (navHover = a));
  a.addEventListener("focus", () => (navHover = a));
  a.addEventListener("blur", () => (navHover = null));
});
navBox.addEventListener("pointerleave", () => (navHover = null));
function placeBlob(a) {
  const key = a ? `${a.offsetLeft}:${a.offsetWidth}` : "none";
  if (key === blobKey) return;
  blobKey = key;
  navLinks.forEach((x) => x.classList.toggle("is-on", x === a));
  navBlob.classList.toggle("show", !!a);
  if (a) {
    navBlob.style.width = `${a.offsetWidth}px`;
    navBlob.style.transform = `translateX(${a.offsetLeft}px)`;
  }
}


/* ------------------------------------------------------------------ */
/* Reviews: nine people rotate one step every 3 seconds; play button   */
/* shows that person's quote (and pauses the rotation)                 */
/* ------------------------------------------------------------------ */
const carousel = document.getElementById("peopleCarousel");
const track = carousel.querySelector(".carousel__track");
const rvDots = document.getElementById("rvDots");
const peopleCount = track.children.length;
rvDots.innerHTML = "<i></i>".repeat(peopleCount);
const dotEls = [...rvDots.children];
let firstPerson = 0;
let sliding = false;
let carouselHover = false;
let carouselVisible = false;
const markDot = () => dotEls.forEach((d, i) => d.classList.toggle("on", i === firstPerson));
markDot();
track.querySelectorAll(".p3").forEach((card) => {
  card.querySelector(".p3__play").addEventListener("click", () => card.classList.toggle("playing"));
});
function nextPerson() {
  if (sliding || carouselHover || !carouselVisible || reduceMotion) return;
  if (track.querySelector(".p3.playing")) return; // someone is reading a quote
  const first = track.firstElementChild;
  const step = first.offsetWidth + parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap);
  sliding = true;
  track.style.transition = "transform .8s cubic-bezier(.65, 0, .25, 1)";
  track.style.transform = `translateX(${-step}px)`;
  track.addEventListener("transitionend", function done(e) {
    if (e.target !== track) return;
    track.removeEventListener("transitionend", done);
    track.style.transition = "none";
    track.appendChild(first); // first card moves to the end: endless loop
    track.style.transform = "none";
    firstPerson = (firstPerson + 1) % peopleCount;
    markDot();
    sliding = false;
  });
}
setInterval(nextPerson, 3000);
carousel.addEventListener("pointerenter", () => (carouselHover = true));
carousel.addEventListener("pointerleave", () => (carouselHover = false));
new IntersectionObserver((entries) => entries.forEach((e) => (carouselVisible = e.isIntersecting)), { threshold: 0.3 }).observe(carousel);

/* ------------------------------------------------------------------ */
/* Global network: draw routes and light up hubs when in view          */
/* ------------------------------------------------------------------ */
new IntersectionObserver(
  (entries, obs) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("on");
    obs.disconnect();
  }),
  { threshold: 0.3 }
).observe(document.getElementById("netMap"));

/* ------------------------------------------------------------------ */
/* CTA quick-quote card                                                */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* How We Work: dotted curve through the step numbers                  */
/* ------------------------------------------------------------------ */
const hwSteps = document.getElementById("missionStage");
const hwPath = document.querySelector("#hwPath path");
function drawHwPath() {
  // layout offsets (not on-screen rects) so the steps' fade-in shift doesn't skew the curve
  const pts = [...hwSteps.querySelectorAll(".hstep__n")].map((n) => {
    const step = n.parentElement;
    return [step.offsetLeft + n.offsetLeft + n.offsetWidth + 12, step.offsetTop + n.offsetTop + n.offsetHeight / 2];
  });
  // smooth curve: horizontal-tangent cubic segments between consecutive numbers
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = [pts[i][0] - 70, pts[i][1]]; // end just before the next number
    const mx = (x0 + x1) / 2;
    d += ` C${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`;
    if (i < pts.length - 1) d += ` M${pts[i][0]} ${pts[i][1]}`;
  }
  hwPath.setAttribute("d", d);
}
window.addEventListener("load", drawHwPath);
window.addEventListener("resize", drawHwPath);
document.fonts?.ready.then(drawHwPath);

// once the steps are shown, highlight them one after another in a loop
const hwStepEls = [...hwSteps.querySelectorAll(".hstep")];
let hwActive = -1;
setInterval(() => {
  if (!hwSteps.classList.contains("show") || reduceMotion) return;
  hwActive = (hwActive + 1) % hwStepEls.length;
  hwStepEls.forEach((s, i) => s.classList.toggle("is-active", i === hwActive));
}, 1600);

/* ------------------------------------------------------------------ */
/* About: animated counters                                            */
/* ------------------------------------------------------------------ */
const counterIO = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const target = parseFloat(el.dataset.count);
      const dec = +(el.dataset.dec || 0);
      const start = performance.now();
      const tick = (now) => {
        const p = clamp((now - start) / 1800);
        el.textContent = (target * easeOut(p)).toFixed(dec);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      counterIO.unobserve(el);
    }),
  { threshold: 0.6 }
);
document.querySelectorAll("[data-count]").forEach((el) => counterIO.observe(el));

/* ------------------------------------------------------------------ */
/* 3D shipping container                                               */
/* ------------------------------------------------------------------ */
const boxHTML = (variant) => `
  <div class="box box--${variant}">
    <div class="face f-front">
      <div class="c-mark"><i></i><i></i></div>
      <p class="c-title">Logistics<br/>Enhanced</p>
      <div class="c-brand"><span class="c-brand__mark"><i></i><i></i></span>Carrivo.</div>
      <span class="pocket p1"></span><span class="pocket p2"></span>
    </div>
    <div class="face f-back"></div>
    <div class="face f-right">
      <div class="doors">
        <i class="bar b1"></i><i class="bar b2"></i><i class="bar b3"></i><i class="bar b4"></i>
        <div class="d-mark"><i></i><i></i><b>Carrivo.</b></div>
      </div>
    </div>
    <div class="face f-left">
      <div class="doors doors--plain"><i class="bar b1"></i><i class="bar b2"></i><i class="bar b3"></i><i class="bar b4"></i></div>
    </div>
    <div class="face f-top"><span class="pin p0"></span><span class="pin p1"></span><span class="pin p2"></span><span class="pin p3"></span></div>
    <div class="face f-bottom"></div>
  </div>`;

const scenes = [];
function makeScene(el, opts) {
  const variant = el.dataset.variant;
  el.innerHTML =
    `<div class="c-shadow"></div>` +
    `<div class="layer">${boxHTML(variant)}</div>` +
    (el.dataset.reveal ? `<div class="layer layer--clip">${boxHTML("white")}</div>` : "") +
    (opts.rig === false ? "" : `<svg class="rig" aria-hidden="true"></svg>`);
  const sc = {
    el,
    boxes: [...el.querySelectorAll(".box")],
    pins: [...el.querySelector(".layer .f-top").querySelectorAll(".pin")],
    svg: el.querySelector(".rig"), // null for scenes without a crane
    shadow: el.querySelector(".c-shadow"),
    clip: el.querySelector(".layer--clip"),
    dropAt: null,
    r: 0, mx: 0.72, my: 0.62, tr: 0, tmx: 0.72, tmy: 0.62, hover: false,
    ...opts,
  };
  scenes.push(sc);
  return sc;
}

// hero: green container lowered on a crane hook, then the hook lets go and lifts away
const hero = makeScene(document.getElementById("heroScene"), { rx: -14, ry: 30, rz0: 5, spin: 14, scaleBase: 1560, maxS: 0.86, boxTop: 0.72, boxTopMobile: 0.71, minSMobile: 0.46, crane: true, userRy: 0, userRyS: 0 });
const mission = makeScene(document.getElementById("missionScene"), { rx: 7, ry: -28, spin: 24, scaleBase: 820, maxS: 1.0, boxTop: 0.62 });
const heroSection = document.querySelector(".hero");
const heroImpact = document.querySelector(".hero__impact");
const heroHead = document.querySelector(".hero__head");
const heroSearch = document.getElementById("heroSearch");
const heroBand = document.querySelector(".hero__band");
const heroPuff = document.getElementById("heroPuff");
const heroArc = document.getElementById("heroArc");
const heroArcPath = document.getElementById("heroArcPath");
const heroPlane = document.getElementById("heroPlane");
const CONTAINER_H = 400; // on-screen height of the hero container at scale 1 (incl. roof)

// free space between the search bar and the band (layout offsets, so the
// intro slide-ins don't disturb it)
function heroRoom() {
  return {
    head: heroHead.offsetTop + heroSearch.offsetTop + heroSearch.offsetHeight,
    band: heroBand.offsetTop,
  };
}

// dotted flight arc from one side of the band to the other, passing behind the container
let arc = null;
function layoutArc() {
  const w = heroSection.clientWidth, h = heroSection.clientHeight;
  const { head, band } = heroRoom();
  arc = { p0: [w * 0.1, band - 6], c: [w * 0.5, head - 40], p2: [w * 0.9, band - 6] };
  heroArc.setAttribute("viewBox", `0 0 ${w} ${h}`);
  heroArcPath.setAttribute("d", `M${arc.p0} Q${arc.c} ${arc.p2}`);
  const ends = heroArc.querySelectorAll(".ha-end");
  [arc.p0, arc.p2].forEach(([x, y], i) => { ends[i].setAttribute("cx", x); ends[i].setAttribute("cy", y); });
}
layoutArc();
window.addEventListener("resize", layoutArc);
document.fonts?.ready.then(layoutArc);

function updatePlane(t) {
  if (!hero.landedAt || reduceMotion || window.scrollY > innerHeight) return;
  const u = (((t - hero.landedAt - 900) / 6500) % 1 + 1) % 1;
  const q = (a, b, c) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c;
  const x = q(arc.p0[0], arc.c[0], arc.p2[0]);
  const y = q(arc.p0[1], arc.c[1], arc.p2[1]);
  const dx = 2 * (1 - u) * (arc.c[0] - arc.p0[0]) + 2 * u * (arc.p2[0] - arc.c[0]);
  const dy = 2 * (1 - u) * (arc.c[1] - arc.p0[1]) + 2 * u * (arc.p2[1] - arc.c[1]);
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI + 90; // icon's nose points up
  heroPlane.style.transform = `translate(${x}px, ${y}px) rotate(${ang}deg)`;
  heroPlane.style.opacity = t - hero.landedAt < 900 ? 0 : Math.min(1, u * 8, (1 - u) * 8);
}

// a burst of dust along the container's base when it touches down
function kickDust(cx, cy, s) {
  if (reduceMotion) return;
  heroPuff.innerHTML = "";
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    const along = (230 + Math.random() * 110) * s; // from the two ends of the container
    const p = document.createElement("i");
    p.style.left = `${cx + side * along}px`;
    p.style.top = `${cy + (Math.random() - 0.5) * 20 * s}px`;
    p.style.setProperty("--sz", `${(60 + Math.random() * 70) * s}px`);
    p.style.setProperty("--dx", `${side * (60 + Math.random() * 140) * s}px`);
    p.style.setProperty("--dy", `${-(10 + Math.random() * 50) * s}px`);
    p.style.animationDelay = `${Math.random() * 120}ms`;
    heroPuff.appendChild(p);
  }
  setTimeout(() => (heroPuff.innerHTML = ""), 1800);
}

// the container turns gently toward the mouse; dragging spins it (the 360° badge)
let drag = null;
heroSection.addEventListener("pointerdown", (e) => {
  if (e.target.closest("form, a, button, input")) return;
  drag = { x: e.clientX, ry: hero.userRy };
});
window.addEventListener("pointerup", () => (drag = null));
heroSection.addEventListener("pointermove", (e) => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = (e.clientY / innerHeight) * 2 - 1;
  if (drag) hero.userRy = drag.ry + (e.clientX - drag.x) * 0.45;
});
heroSection.addEventListener("pointerleave", () => (pointer.x = pointer.y = 0));

// Drop the mission container in when it scrolls into view
new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (!e.isIntersecting || mission.dropAt !== null) return;
    mission.dropAt = performance.now();
    setTimeout(() => document.getElementById("missionStage").classList.add("show"), reduceMotion ? 0 : 1200);
  }),
  { threshold: 0.2 }
).observe(mission.el);

function drawRig(sc, t) {
  const r = sc.el.getBoundingClientRect();
  if (r.bottom < -300 || r.top > innerHeight + 300) return;

  const small = innerWidth < 860; // phones/tablets can use their own size and position
  let s = clamp(r.width / sc.scaleBase, (small && sc.minSMobile) || 0.38, sc.maxS);
  let boxTop = (small && sc.boxTopMobile) || sc.boxTop;
  if (sc.crane) {
    // fit the container between the search bar and the band (it overlaps the band a little),
    // so it never covers the search on wide-but-short screens
    const { head, band } = heroRoom();
    s = clamp(Math.min(s, (band + 60 - head - 28) / CONTAINER_H), 0.3, sc.maxS);
    // just under the search bar, but always low enough to rest on the band
    boxTop = Math.max(head + 28 + 0.45 * CONTAINER_H * s, band + 50 - 0.55 * CONTAINER_H * s) / r.height;
  }
  const prog = clamp((innerHeight - r.top) / (innerHeight + r.height)); // 0 → 1 while it scrolls past

  // drop-in
  let dropP = 1, dy, vis;
  let swing = 0, spinIn = 0, lift = 0; // crane-only extras
  if (sc.crane) {
    // 1) lowered on the cable, turning slowly and swinging like a pendulum
    // 2) touches down with a small settle  3) the hook lets go and lifts away
    const since = reduceMotion ? 1e6 : t - introStart - 200;
    const LOWER = 2400;
    const land = since - LOWER;
    dropP = clamp(since / LOWER);
    dy = (1 - easeOut(dropP)) * -innerHeight * 1.15;
    if (land > 0 && land < 460) dy -= Math.sin((land / 460) * Math.PI) * 9 * s;
    swing = Math.sin(since * 0.0045) * 6 * Math.exp(-Math.max(since, 0) / 1700) * (land > 0 ? Math.exp(-land / 160) : 1);
    spinIn = (1 - easeOut(dropP)) * -70;
    lift = easeInOut(clamp((land - 500) / 1500));
    vis = since > 0 ? 1 : 0;
    if (!sc.landed && land >= 0) {
      sc.landed = true;
      sc.landedAt = t;
      heroSection.classList.add("landed");
      kickDust(heroSection.clientWidth / 2, heroRoom().band, s);
    }
  } else {
    if (sc.static) dropP = 1;
    else if (sc.dropAt !== null) dropP = reduceMotion ? 1 : clamp((t - sc.dropAt) / 1400);
    else dropP = 0;
    dy = (1 - easeOutBack(dropP)) * -innerHeight * 0.9;
    vis = clamp(dropP * 4);
  }
  sc.el.style.opacity = vis; // keep the container (and its cables) hidden until it drops in

  const sway = reduceMotion ? 0 : 1;
  // the hero container also turns gently toward the mouse, and spins when dragged
  const isHero = sc === hero;
  if (isHero) sc.userRyS = lerp(sc.userRyS, sc.userRy, 0.12);
  const tiltY = isHero ? pointer.sx * 9 * sway + sc.userRyS : 0;
  const tiltX = isHero ? pointer.sy * -4 * sway : 0;
  const ry = sc.ry + (prog - 0.5) * sc.spin + Math.sin(t * 0.00055) * 3 * sway + tiltY + spinIn;
  const rz = (sc.rz0 || 0) + Math.sin(t * 0.0008) * 1.1 * sway + swing;
  const rx = sc.rx + Math.sin(t * 0.0006) * 1 * sway + tiltX;
  const tx = Math.sin(t * 0.0008) * 10 * s * sway + swing * 7 * s;
  const top = r.height * boxTop - r.height * 0.56; // shift relative to CSS default (56%)
  if (isHero) {
    heroImpact.style.top = `${r.height * boxTop + 0.5 * CONTAINER_H * s}px`;
    heroImpact.style.setProperty("--k", s.toFixed(4));
  }

  const tf = `translate3d(${tx}px, ${dy + top}px, 0) rotateZ(${rz}deg) scale(${s}) rotateX(${rx}deg) rotateY(${ry}deg)`;
  sc.boxes.forEach((b) => (b.style.transform = tf));

  // floor shadow
  sc.shadow.style.top = `${r.height * boxTop + 230 * s}px`;
  sc.shadow.style.transform = `translateX(${tx}px) scale(${s * (0.6 + 0.4 * dropP)})`;
  sc.shadow.style.opacity = sc.crane ? dropP * dropP : dropP;

  // crane cables, computed from the projected corners of the roof
  if (!sc.svg) return;
  if (lift >= 1) { // hook has been hauled out of view
    if (sc.svg.firstChild) sc.svg.innerHTML = "";
    return;
  }
  let pts = sc.pins.map((p) => {
    const q = p.getBoundingClientRect();
    return [q.left + q.width / 2 - r.left, q.top + q.height / 2 - r.top];
  });
  let hx = pts.reduce((a, p) => a + p[0], 0) / 4;
  let hy = Math.min(...pts.map((p) => p[1])) - 150 * s;
  if (lift > 0) {
    // released: the spreader and its slings are hauled straight up, slings drawing in
    const L = lift * (hy + r.top + 320 * s);
    pts = pts.map(([x, y]) => [lerp(x, hx + (x - hx) * 0.55, lift), y - L - 20 * s * lift]);
    hy -= L;
  }
  const pr = 24 * s; // pulley radius
  const py = hy - 58 * s;
  const w = Math.max(1.2, 2.2 * s);
  let d = "";
  pts.forEach(([x, y]) => (d += `<line x1="${hx}" y1="${hy}" x2="${x}" y2="${y}" stroke="#6f737a" stroke-width="${w}" stroke-linecap="round"/>`));
  pts.forEach(([x, y]) => (d += `<circle cx="${x}" cy="${y - 3 * s}" r="${5 * s}" fill="none" stroke="#7d8189" stroke-width="${w}"/>`));
  sc.svg.innerHTML = `
    <defs><radialGradient id="pg${scenes.indexOf(sc)}" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#f4f5f7"/><stop offset=".6" stop-color="#a9adb5"/><stop offset="1" stop-color="#6b6f77"/></radialGradient></defs>
    <line x1="${hx - 7 * s}" y1="${-r.top - 50}" x2="${hx - 7 * s}" y2="${py}" stroke="#8a8e95" stroke-width="${w * 1.4}"/>
    <line x1="${hx + 7 * s}" y1="${-r.top - 50}" x2="${hx + 7 * s}" y2="${py}" stroke="#8a8e95" stroke-width="${w * 1.4}"/>
    ${d}
    <circle cx="${hx}" cy="${py}" r="${pr}" fill="url(#pg${scenes.indexOf(sc)})" stroke="#6b6f77" stroke-width="${w * 0.6}"/>
    <circle cx="${hx}" cy="${py}" r="${pr * 0.35}" fill="#5c6068"/>
    <path d="M${hx} ${py + pr} v${14 * s} a${12 * s} ${12 * s} 0 1 1 ${-12 * s} ${12 * s}" fill="none" stroke="#5f636b" stroke-width="${w * 2}" stroke-linecap="round"/>`;

  // circle that reveals a white container (hero only)
  if (sc.clip) {
    const since = t - introStart;
    const demo = since > 1800 && since < 4200 ? Math.sin(((since - 1800) / 2400) * Math.PI) : 0;
    const scrollGrow = clamp(window.scrollY / (innerHeight * 0.7));
    sc.tr = Math.max(sc.hover ? 150 * s : demo * 135 * s, easeInOut(scrollGrow) * Math.hypot(r.width, r.height));
    if (!sc.hover) { sc.tmx = 0.71; sc.tmy = 0.6; }
    sc.r = lerp(sc.r, sc.tr, 0.12);
    if (sc.r < 1.5 && sc.tr === 0) sc.r = 0;
    sc.mx = lerp(sc.mx, sc.tmx, 0.15);
    sc.my = lerp(sc.my, sc.tmy, 0.15);
    sc.clip.style.setProperty("--r", `${sc.r.toFixed(1)}px`);
    sc.clip.style.setProperty("--mx", `${(sc.mx * 100).toFixed(2)}%`);
    sc.clip.style.setProperty("--my", `${(sc.my * 100).toFixed(2)}%`);
  }
}
function easeOutBack(t) {
  const c1 = 1.2, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/* ------------------------------------------------------------------ */
/* About: photos wipe in as a group; images drift inside their frames  */
/* ------------------------------------------------------------------ */
// clipped pieces have zero visible area, so watch their group instead
document.querySelectorAll("[data-wipe-group]").forEach((group) => {
  new IntersectionObserver(
    (entries, obs) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      group.querySelectorAll(".wipe").forEach((el) => el.classList.add("visible"));
      obs.disconnect();
    }),
    { threshold: 0.15 }
  ).observe(group);
});
// about cards: photos drift slightly inside their slanted frames while scrolling
const acardImgs = [...document.querySelectorAll(".acard img")];
const acards = document.querySelector(".acards");
function updateAbout() {
  const r = acards.getBoundingClientRect();
  if (r.bottom < -200 || r.top > innerHeight + 200 || reduceMotion) return;
  const offset = (r.top + r.height / 2 - innerHeight / 2) / innerHeight; // -1..1 around centre
  acardImgs.forEach((img, i) => {
    img.style.translate = `0 ${(offset * (i ? -24 : 24)).toFixed(1)}px`;
  });
}

/* ------------------------------------------------------------------ */
/* Main loop                                                           */
/* ------------------------------------------------------------------ */
function frame(t) {
  updateNavActive();
  updatePointer();
  updatePlane(t);
  scenes.forEach((sc) => drawRig(sc, t));
  updateAbout();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */
const io = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("visible");
        io.unobserve(e.target);
      }
    }),
  { threshold: 0.15 }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

/* ------------------------------------------------------------------ */
/* Footer: wordmark rise + newsletter                                  */
/* ------------------------------------------------------------------ */
const fWord = document.getElementById("fWord");
new IntersectionObserver(
  (entries, obs) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        fWord.classList.add("on");
        obs.disconnect();
      }
    }),
  { threshold: 0.3 }
).observe(fWord);


/* ------------------------------------------------------------------ */
/* Services: expanding panels — auto-advance every 5s, hover/click/   */
/* focus opens a panel and pauses the cycle                            */
/* ------------------------------------------------------------------ */
const svcAcc = document.getElementById("svcAcc");
const svPanels = [...svcAcc.querySelectorAll(".sv")];
const SV_DUR = 5000;
let svOpen = 0, svTimer = null, svHover = false, svSeen = false;
function openSv(i) {
  svOpen = i;
  svPanels.forEach((p, k) => p.classList.toggle("is-open", k === i));
}
function scheduleSv() {
  clearTimeout(svTimer);
  if (reduceMotion || svHover || !svSeen) { svcAcc.classList.remove("auto"); return; }
  svcAcc.classList.remove("auto");
  void svcAcc.offsetWidth; // restart the timer bar
  svcAcc.classList.add("auto");
  svTimer = setTimeout(() => { openSv((svOpen + 1) % svPanels.length); scheduleSv(); }, SV_DUR);
}
svcAcc.style.setProperty("--dur", SV_DUR + "ms");
svPanels.forEach((p, i) => {
  p.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") openSv(i); });
  p.addEventListener("click", () => openSv(i));
  p.addEventListener("focus", () => openSv(i));
});
svcAcc.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { svHover = true; scheduleSv(); } });
svcAcc.addEventListener("pointerleave", () => { svHover = false; scheduleSv(); });
new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) svcAcc.classList.add("in");
  svSeen = e.isIntersecting;
  scheduleSv();
}), { threshold: 0.25 }).observe(svcAcc);

/* ------------------------------------------------------------------ */
/* CTA: the truck drives in from the right every time the banner      */
/* comes into view (scrolling down or back up)                         */
/* ------------------------------------------------------------------ */
const ctaBanner = document.querySelector(".app");
new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.intersectionRatio >= 0.3) ctaBanner.classList.add("visible");
  else if (!e.isIntersecting) ctaBanner.classList.remove("visible"); // fully out of view: reset so it drives in again
}), { threshold: [0, 0.3] }).observe(ctaBanner);
