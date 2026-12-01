const canvas = document.getElementById("sky");
const column = document.querySelector(".container");
const ctx = canvas.getContext("2d");

const BANDS = 9;
const STAR_COUNT = 110;

// [top, horizon] colors from day to night
const SKY = [
  [[250, 226, 200], [247, 205, 168]],
  [[244, 196, 160], [236, 140, 92]],
  [[214, 120, 110], [232, 96, 44]],
  [[78, 42, 74], [170, 70, 70]],
  [[15, 11, 22], [42, 26, 51]],
];

const SUN_START = [232, 96, 44];
const SUN_END = [250, 170, 90];

const stars = [];
for (let i = 0; i < STAR_COUNT; i++) {
  stars.push({ x: Math.random(), y: Math.random() * 0.75, appearAt: Math.random() });
}

let width = 0;
let height = 0;

function mix(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function rgb(c) {
  return `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;
}

function skyAt(progress) {
  const last = SKY.length - 1;
  const pos = Math.min(last - 0.000001, Math.max(0, progress * last));
  const i = Math.floor(pos);
  const t = pos - i;
  return {
    top: mix(SKY[i][0], SKY[i + 1][0], t),
    horizon: mix(SKY[i][1], SKY[i + 1][1], t),
  };
}

let anchorA = 0;
let anchorB = 0;
let anchorC = 0;

// the sun finishes setting when "the summer, in three parts" hits the middle of the screen, on any screen size
function measureAnchors() {
  const crew = document.getElementById("summer");
  const crewTop = crew ? crew.getBoundingClientRect().top + window.scrollY : 0;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  anchorA = 0;
  anchorC = Math.max(0, maxScroll);
  anchorB = Math.min(Math.max(crewTop - window.innerHeight * 0.5, anchorA + 1), anchorC - 1);
}

function timelineProgress() {
  const y = window.scrollY;
  if (anchorC <= 0 || y <= anchorA) return 0;
  if (y >= anchorC) return 1;
  if (y <= anchorB) return ((y - anchorA) / (anchorB - anchorA)) * 0.55;
  return 0.55 + ((y - anchorB) / (anchorC - anchorB)) * 0.45;
}

function luminance(c) {
  const channel = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
}

function drawSky(top, horizon, px) {
  for (let b = 0; b < BANDS; b++) {
    const y0 = Math.floor((b * height) / BANDS / px) * px;
    let y1 = Math.floor(((b + 1) * height) / BANDS / px) * px;
    if (b === BANDS - 1) y1 += px;

    ctx.fillStyle = rgb(mix(top, horizon, Math.pow(b / (BANDS - 1), 1.4)));
    ctx.fillRect(0, y0, width, y1 - y0);
  }
}

function drawStars(progress, px) {
  const amount = Math.max(0, (progress - 0.6) / 0.3);
  if (amount === 0) return;

  const isPhone = width < 700;
  const col = column.getBoundingClientRect();
  const size = Math.max(2, px / 3);
  for (const star of stars) {
    if (star.appearAt >= amount) continue;
    const sx = star.x * width;
    const sy = star.y * height;
    // stay off the text. on phones the column is the whole width, so check what's under the star instead
    if (!isPhone && sx > col.left - 24 && sx < col.right + 24) continue;
    if (isPhone && !isEmptySpot(sx, sy)) continue;
    const alpha = Math.min(1, (amount - star.appearAt) * 3) * 0.9;
    ctx.fillStyle = `rgba(250, 226, 200, ${alpha})`;
    ctx.fillRect(
      Math.floor((star.x * width) / px) * px,
      Math.floor((star.y * height) / px) * px,
      size,
      size
    );
  }
}

function isEmptySpot(x, y) {
  const el = document.elementFromPoint(x, y);
  return !el || el === canvas || el.matches("html, body, main, section, .container, .faq, details");
}

function drawSun(progress, px) {
  // stay in the empty space right of the text
  const col = column.getBoundingClientRect();
  const free = width - col.right;
  // no empty space beside the text on narrow screens, so skip it there
  if (free < 100) return;
  const r = Math.min(Math.min(width, height) * 0.11, (free - 40) / 2);
  const cx = col.right + free / 2;
  const startY = height * 0.5;
  const sink = Math.pow(Math.min(1, progress / 0.55), 1.15);
  const cy = startY + sink * (height - startY + r * 1.3);

  const color = progress < 0.3 ? SUN_START : mix(SUN_START, SUN_END, Math.min(1, (progress - 0.3) / 0.4));
  ctx.fillStyle = rgb(color);

  for (let y = Math.floor((cy - r) / px) * px; y < cy + r; y += px) {
    for (let x = Math.floor((cx - r) / px) * px; x < cx + r; x += px) {
      const dx = x + px / 2 - cx;
      const dy = y + px / 2 - cy;
      if (dx * dx + dy * dy <= r * r) ctx.fillRect(x, y, px, px);
    }
  }
}

function drawMoon(progress, skyPx) {
  // a bit finer than the sky so the crescent keeps its shape
  const px = Math.max(6, Math.round(skyPx * 0.6));
  // the sun is gone by 0.55, so leave a gap of just stars before the moon comes up
  const rise = Math.min(1, Math.max(0, (progress - 0.61) / 0.39));
  if (rise === 0) return;

  // sit in the empty space right of the text, shrinking to fit
  const col = column.getBoundingClientRect();
  const free = width - col.right;
  // no empty space beside the text on narrow screens, so skip it there
  if (free < 100) return;
  const r = Math.min(Math.min(width, height) * 0.1, (free - 40) / 2);
  const cx = col.right + free / 2;
  const endY = height * 0.43;
  const ease = rise * rise * (3 - 2 * rise);
  const cy = height + r * 1.3 - ease * (height + r * 1.3 - endY);

  // a second circle offset up and left cuts out the crescent
  const sx = cx - r * 0.55;
  const sy = cy - r * 0.25;
  const sr = r * 0.8;

  ctx.fillStyle = rgb([250, 226, 200]);
  for (let y = Math.floor((cy - r) / px) * px; y < cy + r; y += px) {
    for (let x = Math.floor((cx - r) / px) * px; x < cx + r; x += px) {
      const mx = x + px / 2;
      const my = y + px / 2;
      const inMoon = (mx - cx) ** 2 + (my - cy) ** 2 <= r * r;
      const inShadow = (mx - sx) ** 2 + (my - sy) ** 2 <= sr * sr;
      if (inMoon && !inShadow) ctx.fillRect(x, y, px, px);
    }
  }
}

function updateTextColor(top, horizon) {
  const L = luminance(mix(top, horizon, 0.5));
  const blackContrast = (L + 0.05) / 0.05;
  const creamContrast = 0.85 / (L + 0.05);
  document.documentElement.classList.toggle("night", creamContrast > blackContrast);
}

function draw() {
  const progress = timelineProgress();
  const { top, horizon } = skyAt(progress);
  const px = Math.round(8 + progress * 10);

  drawSky(top, horizon, px);
  drawStars(progress, px);
  drawSun(progress, px);
  drawMoon(progress, px);
  updateTextColor(top, horizon);
  document.body.style.background = rgb(top);
}

function resize() {
  width = canvas.width = Math.ceil(window.innerWidth);
  height = canvas.height = Math.ceil(window.innerHeight);
  measureAnchors();
  draw();
}

let ticking = false;
window.addEventListener(
  "scroll",
  () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      draw();
    });
  },
  { passive: true }
);

window.addEventListener("resize", resize);
resize();
document.fonts?.ready.then(() => {
  measureAnchors();
  draw();
});

// example cards only, the real crew finder comes later
document.querySelectorAll(".crew-card button").forEach((btn) => {
  const label = btn.textContent;
  btn.addEventListener("click", () => {
    const sent = !btn.classList.contains("sent");
    btn.classList.toggle("sent", sent);
    btn.setAttribute("aria-pressed", sent);
    btn.textContent = sent ? "request sent (example)" : label;
  });
});
