// pairs each index line with its image on the canvas by data-piece —
// hovering either one tilts the image and fades in the glow behind it
// clicking either one (or Enter / Space on it) opens the caption popup
const viewer = document.getElementById("viewer");
if (viewer) viewer.tabIndex = -1; // lets the popup itself hold focus
let opener = null;
let openedByKeyboard = false;
let currentId = null;

// fills the popup with a piece's image, title and caption
function showPiece(id) {
  const figure = document.querySelector(`.life-canvas [data-piece="${id}"]`);
  const line = document.querySelector(`.index-list [data-piece="${id}"]`);
  if (!figure) return false;

  const img = figure.querySelector("img");
  const viewerImg = document.getElementById("viewer-img");
  viewerImg.src = img.src;
  viewerImg.alt = img.alt;
  document.getElementById("viewer-title").textContent = line ? line.textContent : img.alt;
  document.getElementById("viewer-caption").textContent =
    figure.querySelector("figcaption")?.textContent.trim() || "";
  currentId = id;
  markCurrentThumb();
  return true;
}

function openViewer(id, from, byKeyboard = false) {
  if (!viewer || !showPiece(id)) return;
  openedByKeyboard = byKeyboard;
  document.querySelectorAll(".is-active").forEach((el) => el.classList.remove("is-active"));
  opener = from;
  viewer.showModal();
  // keyboard users start on "back"; mouse users get no focused button
  // (so nothing is outlined or underlined until they tab)
  if (!byKeyboard) viewer.focus();
  fitTitle();
}

// "explore more": a row of thumbnails along the bottom of the popup, one
// per piece in sidebar order. Clicking one swaps the popup to that piece
// with a soft fade; the one being shown is marked as current.
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

function swapTo(id) {
  if (id === currentId || !showPiece(id)) return;
  fitTitle();
  if (!calm.matches) {
    const fade = [
      { opacity: 0, translate: "0 6px" },
      { opacity: 1, translate: "0 0" },
    ];
    viewer.querySelectorAll(".viewer-title, .viewer-img, .viewer-card").forEach((el) =>
      el.animate(fade, { duration: 380, easing: "ease-out" })
    );
  }
}

function buildExploreMore() {
  const list = document.getElementById("viewer-more");
  if (!list) return;
  document.querySelectorAll(".index-list [data-piece]").forEach((line) => {
    const id = line.dataset.piece;
    const img = document.querySelector(`.life-canvas [data-piece="${id}"] img`);
    if (!img) return;
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "viewer-more-item";
    button.dataset.goto = id;
    button.setAttribute("aria-label", line.textContent.trim());
    const thumb = document.createElement("img");
    thumb.src = img.src;
    thumb.alt = "";
    thumb.loading = "lazy";
    const name = document.createElement("span");
    name.className = "viewer-more-name";
    name.setAttribute("aria-hidden", "true");
    name.textContent = line.textContent.trim();
    button.append(thumb, name);
    button.addEventListener("click", () => swapTo(id));
    item.append(button);
    list.append(item);
  });
}

// marks the thumbnail of the piece being shown
function markCurrentThumb() {
  document.querySelectorAll(".viewer-more-item").forEach((button) => {
    if (button.dataset.goto === currentId) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
}

// the popup title is one fixed size (set in the CSS). This only steps in
// as a safety net: if a future title is too long to fit the height or
// 20% of the width at that size, that one title shrinks just enough.
const TITLE_MAX_WIDTH = 0.2; // most of the screen's width the title may take
const stacked = window.matchMedia("(max-width: 1000px)");

function fitTitle() {
  const title = document.getElementById("viewer-title");
  if (!title) return;
  title.style.fontSize = "";
  if (stacked.matches) return;

  const tooBig = () =>
    title.scrollHeight > title.clientHeight + 1 || title.offsetWidth > innerWidth * TITLE_MAX_WIDTH;
  let size = parseFloat(getComputedStyle(title).fontSize);
  while (size > 24 && tooBig()) {
    size *= 0.96;
    title.style.fontSize = `${size}px`;
  }
}

window.addEventListener("resize", () => {
  if (viewer?.open) fitTitle();
});

document.querySelectorAll(".index-list [data-piece], .life-canvas [data-piece]").forEach((el) => {
  const id = el.dataset.piece;
  const pair = document.querySelectorAll(`[data-piece="${id}"]`);
  const on = () => pair.forEach((p) => p.classList.add("is-active"));
  const off = () => pair.forEach((p) => p.classList.remove("is-active"));

  el.addEventListener("mouseenter", on);
  el.addEventListener("mouseleave", off);
  el.addEventListener("focus", on);
  el.addEventListener("blur", off);

  // make every piece and line reachable and openable from the keyboard
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  el.setAttribute("aria-haspopup", "dialog");
  el.addEventListener("click", (e) => openViewer(id, el, e.detail === 0));
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openViewer(id, el, true);
    }
  });
});

if (viewer) {
  document.getElementById("viewer-back").addEventListener("click", () => viewer.close());
  buildExploreMore();

  // clicking the blurred background (anything outside the image and card)
  viewer.addEventListener("click", (e) => {
    if (!e.target.closest(".viewer-img, .viewer-card, .viewer-title, .viewer-more")) viewer.close();
  });

  // Esc closes natively. Keyboard users get focus handed back to what
  // opened the popup (so they don't lose their place); mouse users don't,
  // so no focus ring appears around the image they clicked.
  viewer.addEventListener("close", () => {
    if (openedByKeyboard) opener?.focus({ preventScroll: true });
    else document.activeElement?.blur();
    opener = null;
    currentId = null;
  });
}

// ── random collage ──
// every load shuffles the pieces and lets them settle like things
// dropped on a floor: each one, in random order, tries lots of random
// spots and keeps one that sits high up without covering its
// neighbours much, with a little randomness so no two loads match.
// No rows, so there are no lonely stragglers or grid-like lines.
// Each piece keeps its own --w from the HTML. Distances are % of the
// canvas width, same as --w.
const EDGE = 1.5;        // space kept clear at the canvas edges
const SPOTS = 300;       // random spots each piece tries
const MAX_COVER = 0.1;   // most of any piece another may cover (0–1)
const LOOSENESS = 10;    // randomness in where pieces settle (0 = tightest)
const MIN_TILT = 1;      // every piece leans at least this much…
const MAX_TILT = 5;      // …and at most this much, in degrees
const FLAT_CHANCE = 0.2; // odds a piece lies almost straight instead

const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// random lean: mostly gentle tilts, a few near-flat ones, and the
// direction flips more often than not so neighbours don't all match
let lastLean = Math.random() < 0.5 ? 1 : -1;
function randomTilt() {
  const lean = Math.random() < 0.7 ? -lastLean : lastLean;
  lastLean = lean;
  const size = Math.random() < FLAT_CHANCE ? rand(0, 0.8) : rand(MIN_TILT, MAX_TILT);
  return lean * size;
}

// how much of the smaller box the two boxes share, 0–1
function coverage(a, b) {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (x <= 0 || y <= 0) return 0;
  return (x * y) / Math.min(a.w * a.h, b.w * b.h);
}

function layoutCollage(canvas, pieces) {
  const scale = parseFloat(getComputedStyle(canvas).getPropertyValue("--piece-scale")) || 1;
  const placed = [];
  let bottom = EDGE;

  pieces.forEach((piece) => {
    const w = parseFloat(piece.style.getPropertyValue("--w")) * scale;
    const h = (w * piece.offsetHeight) / piece.offsetWidth;

    let best = null;
    let leastCovered = null;
    for (let i = 0; i < SPOTS; i++) {
      const box = {
        x: rand(EDGE, 100 - EDGE - w),
        y: rand(EDGE, bottom + h * 0.5),
        w,
        h,
      };
      const cover = Math.max(0, ...placed.map((other) => coverage(box, other)));
      if (!leastCovered || cover < leastCovered.cover) leastCovered = { box, cover };
      if (cover > MAX_COVER) continue;
      // lower score wins: sit high, avoid overlaps, plus a dash of chance
      const score = box.y + h / 2 + cover * 30 + rand(0, LOOSENESS);
      if (!best || score < best.score) best = { box, score };
    }

    const box = (best || leastCovered).box;
    placed.push(box);
    bottom = Math.max(bottom, box.y + box.h);
    piece.style.setProperty("--x", box.x.toFixed(2));
    piece.style.setProperty("--y", box.y.toFixed(2));
    piece.style.setProperty("--r", `${randomTilt().toFixed(1)}deg`);
    piece.style.setProperty("--tilt-dir", Math.random() < 0.5 ? 1 : -1);
  });

  // random stacking, so any overlaps look like a pile
  shuffle([...pieces]).forEach((piece, i) => piece.style.setProperty("--z", i + 1));

  canvas.style.setProperty("--canvas-h", (bottom + EDGE).toFixed(2));
}

const canvas = document.querySelector(".life-canvas");
if (canvas) {
  const pieces = shuffle([...canvas.querySelectorAll(".piece")]);
  canvas.append(...pieces); // DOM order too, so phones get the shuffle as well

  // wait for images so each piece's height is known before placing it
  const loaded = pieces.map((p) => p.querySelector("img").decode().catch(() => {}));
  Promise.all(loaded).then(() => {
    layoutCollage(canvas, pieces);
    canvas.classList.add("is-ready");
  });

  enableDragging(canvas, pieces.length);
}

// ── drag to rearrange (desktop, just for fun) ──
// press and move an image to carry it around the canvas; it lands on top
// of the pile. A plain click (moving less than DRAG_START px) still opens
// the popup. Positions reset on refresh, like the shuffle.
function enableDragging(canvas, count) {
  const DRAG_START = 5; // px of movement before a press counts as a drag
  const canDrag = window.matchMedia("(min-width: 701px)");
  let topZ = count;
  let drag = null;
  let justDragged = false;

  canvas.addEventListener("pointerdown", (e) => {
    const piece = e.target.closest(".piece");
    if (!piece || !canDrag.matches || e.button !== 0) return;
    drag = {
      piece,
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: parseFloat(piece.style.getPropertyValue("--x")) || 0,
      y: parseFloat(piece.style.getPropertyValue("--y")) || 0,
      moved: false,
    };
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_START) return;
      drag.moved = true;
      try {
        drag.piece.setPointerCapture(e.pointerId); // keep following fast drags
      } catch {}
      drag.piece.classList.add("is-dragging");
      drag.piece.style.setProperty("--z", ++topZ);
    }
    // positions are in % of the canvas width (cqw), same as the layout
    const unit = canvas.offsetWidth / 100;
    const maxX = 100 - drag.piece.offsetWidth / unit;
    const maxY = (canvas.offsetHeight - drag.piece.offsetHeight) / unit;
    drag.piece.style.setProperty("--x", clamp(drag.x + dx / unit, 0, maxX).toFixed(2));
    drag.piece.style.setProperty("--y", clamp(drag.y + dy / unit, 0, maxY).toFixed(2));
  });

  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) {
      drag.piece.classList.remove("is-dragging");
      justDragged = true; // swallow the click that follows a drag
    }
    drag = null;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // runs before the piece's own click handler, so a drag doesn't also
  // open the popup
  canvas.addEventListener(
    "click",
    (e) => {
      if (!justDragged) return;
      justDragged = false;
      e.stopPropagation();
      e.preventDefault();
    },
    true
  );
}

document.querySelectorAll(".index-group").forEach((group) => {
  const count = group.querySelector(".index-count");
  if (count) count.textContent = `(${group.querySelectorAll(".index-list li").length})`;
});
