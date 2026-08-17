const CARD_SIZE = 300; // px, square cards

// how many cards are visible in the stack at once. The horizontal offset
// between cards is computed at runtime from the viewport width so the
// whole loop spans (most of) the screen no matter how many are showing —
// see computeDepthOffsets() below.
const VISIBLE_DEPTH = 17;
const STAGE_FILL_RATIO = 1; // fraction of the viewport width the loop should span
const DEPTH_OFFSET_Y_RATIO = 0.85;
const CENTER_DEPTH = (VISIBLE_DEPTH - 1) / 2;

function computeDepthOffsets() {
  const offsetX = (window.innerWidth * STAGE_FILL_RATIO) / (VISIBLE_DEPTH - 1);
  return { x: offsetX, y: -offsetX * DEPTH_OFFSET_Y_RATIO };
}

const SCROLL_PER_CARD = 50; // px of accumulated wheel delta to advance one card deep
const SCROLL_TWEEN_DURATION = 0.6;

const HOVER_SLIDE_DISTANCE = 100; // px, rightward on screen
const HOVER_DURATION = 0.45;

function wireHover(card, infoPanel) {
  const titleEl = infoPanel.querySelector(".info-title");
  const artistEl = infoPanel.querySelector(".info-artist");

  card.addEventListener("mouseenter", () => {
    gsap.to(card, {
      x: HOVER_SLIDE_DISTANCE,
      duration: HOVER_DURATION,
      ease: "power2.out",
    });

    titleEl.textContent = card.dataset.title || "";
    artistEl.textContent = card.dataset.artist || "";
    infoPanel.classList.add("is-visible");
  });

  card.addEventListener("mouseleave", () => {
    gsap.to(card, {
      x: 0,
      duration: HOVER_DURATION,
      ease: "power2.out",
    });

    infoPanel.classList.remove("is-visible");
  });
}

function init() {
  const stage = document.querySelector(".stage");
  const track = document.getElementById("track");
  const infoPanel = document.getElementById("info-panel");

  // the master set of card-slots is authored directly in music.html —
  // this reads however many are there and clones them (with their images
  // and data-title / data-artist intact) to build the looping stack,
  // instead of generating them here
  const masterSlots = Array.from(track.children);
  const CARD_COUNT = masterSlots.length;

  // enough duplicated copies of the stack that at least VISIBLE_DEPTH cards
  // (plus a buffer) always exist on both sides of the wrap point, regardless
  // of how many unique cards are authored in the HTML
  const SETS = Math.max(3, Math.ceil((VISIBLE_DEPTH * 2 + CARD_COUNT) / CARD_COUNT));

  masterSlots.forEach((slot) => {
    const card = slot.querySelector(".card");
    card.style.width = `${CARD_SIZE}px`;
    card.style.height = `${CARD_SIZE}px`;
    wireHover(card, infoPanel);
  });

  const slots = [...masterSlots];
  for (let s = 1; s < SETS; s++) {
    masterSlots.forEach((original) => {
      const clone = original.cloneNode(true);
      wireHover(clone.querySelector(".card"), infoPanel);
      track.appendChild(clone);
      slots.push(clone);
    });
  }
  const totalSlots = slots.length;

  // the track itself is just one card's footprint — .stage centers this
  // box, and since cards are anchored on the middle depth, the fanned-out
  // stack ends up symmetric around that centered point
  track.style.width = `${CARD_SIZE}px`;
  track.style.height = `${CARD_SIZE}px`;

  const wrapLength = CARD_COUNT * SCROLL_PER_CARD;

  // position is unbounded; render() wraps it so scrolling in either
  // direction can continue forever
  const position = { offset: 0 };
  let depthOffset = computeDepthOffsets();

  function render() {
    const wrapped = gsap.utils.wrap(0, wrapLength, position.offset);
    const continuousDepth = wrapped / SCROLL_PER_CARD;

    slots.forEach((slot, i) => {
      let depth = (i - continuousDepth) % totalSlots;
      if (depth < 0) depth += totalSlots;
      if (depth > totalSlots / 2) depth -= totalSlots;

      if (depth >= -0.001 && depth < VISIBLE_DEPTH) {
        gsap.set(slot, {
          x: (depth - CENTER_DEPTH) * depthOffset.x,
          y: (depth - CENTER_DEPTH) * depthOffset.y,
          zIndex: Math.round((VISIBLE_DEPTH - depth) * 100),
          opacity: 1,
        });
      } else {
        gsap.set(slot, { opacity: 0, zIndex: 0 });
      }
    });
  }
  render();

  window.addEventListener("resize", () => {
    depthOffset = computeDepthOffsets();
    render();
  });

  stage.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      gsap.to(position, {
        offset: position.offset + event.deltaY,
        duration: SCROLL_TWEEN_DURATION,
        ease: "power3.out",
        overwrite: true,
        onUpdate: render,
      });
    },
    { passive: false }
  );
}

document.addEventListener("DOMContentLoaded", init);
