// ── winter snow ──
// little six-armed snowflakes drift down over every page and gather into soft drifts along
// the bottom of the screen, up to MAX_PILE tall; once a spot is full, flakes
// that land there just melt away. It's drawn on one canvas that ignores the
// mouse (so nothing underneath is blocked), and it's switched off entirely
// for anyone who prefers reduced motion.
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // ── settings ──
  const FLAKE_DENSITY = 1 / 14; // flakes per pixel of screen width
  const MAX_PILE = 56;          // px — tallest the snow can gather (less on phones)
  const COLUMN = 4;             // px — width of each slice of the pile
  const GATHER_SPEED = 2.5;     // how fast the drift builds (higher = faster)
  const FLAKE_COLOUR = "rgba(176, 190, 218, 0.9)"; // pale icy blue-grey
  const PILE_TOP = "#f3f6fb";   // drift colour at its surface
  const PILE_BOTTOM = "#e1e7f2"; // and deeper down
  const PILE_EDGE = "rgba(150, 164, 196, 0.35)"; // soft shadow along the top

  const canvas = document.createElement("canvas");
  canvas.className = "snow";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: "50",
  });
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");

  let W, H, dpr, maxPile, pile, flakes;
  const rand = (min, max) => min + Math.random() * (max - min);

  function newFlake(anywhere) {
    const r = rand(1.2, 3.2);
    return {
      x: rand(0, W),
      y: anywhere ? rand(-H, H) : rand(-40, -5),
      r,
      arm: r * 2.2,                    // snowflake arm length
      dot: Math.random() < 0.3,        // a few tiny far-away dots, for depth
      speed: rand(0.35, 1.1),
      sway: rand(0.4, 1.2),
      phase: rand(0, Math.PI * 2),
      rot: rand(0, Math.PI),
      spin: rand(-0.01, 0.01),
    };
  }

  // a little six-armed snowflake, with a small V branch on each arm
  function drawFlake(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -f.arm);
      // branches, about 60% of the way out
      const b = f.arm * 0.6;
      const len = f.arm * 0.35;
      ctx.moveTo(0, -b);
      ctx.lineTo(-len * 0.7, -b - len * 0.7);
      ctx.moveTo(0, -b);
      ctx.lineTo(len * 0.7, -b - len * 0.7);
    }
    ctx.stroke();
    ctx.restore();
  }

  function setup() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const oldPile = pile;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    maxPile = Math.min(MAX_PILE, H * 0.08);

    // keep whatever snow has already gathered when the window resizes
    const cols = Math.ceil(W / COLUMN) + 1;
    pile = new Float32Array(cols);
    if (oldPile) {
      for (let i = 0; i < cols; i++) {
        pile[i] = Math.min(oldPile[Math.floor((i / cols) * oldPile.length)] || 0, maxPile);
      }
    }

    const count = Math.round(W * FLAKE_DENSITY);
    flakes = Array.from({ length: count }, () => newFlake(true));
  }

  // a landed flake adds a little rounded mound of snow, spread over a few
  // columns so the pile grows into soft drifts instead of spikes
  function settle(x, r) {
    const centre = Math.round(x / COLUMN);
    const spread = 3;
    for (let d = -spread; d <= spread; d++) {
      const i = centre + d;
      if (i < 0 || i >= pile.length) continue;
      const amount = r * 0.55 * GATHER_SPEED * Math.exp(-(d * d) / 4);
      pile[i] = Math.min(maxPile, pile[i] + amount);
    }
  }

  // lets steep bits slump into their neighbours, like real snow does
  function smooth() {
    for (let i = 1; i < pile.length - 1; i++) {
      const avg = (pile[i - 1] + pile[i + 1]) / 2;
      if (pile[i] - avg > 1.5) {
        const shift = (pile[i] - avg) * 0.25;
        pile[i] -= shift;
        pile[i - 1] = Math.min(maxPile, pile[i - 1] + shift / 2);
        pile[i + 1] = Math.min(maxPile, pile[i + 1] + shift / 2);
      }
    }
  }

  function drawPile() {
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H - pile[0]);
    for (let i = 1; i < pile.length; i++) {
      const x = i * COLUMN;
      const prevX = (i - 1) * COLUMN;
      const midX = (prevX + x) / 2;
      const midY = H - (pile[i - 1] + pile[i]) / 2;
      ctx.quadraticCurveTo(prevX, H - pile[i - 1], midX, midY);
    }
    ctx.lineTo(W, H - pile[pile.length - 1]);
    ctx.lineTo(W, H);
    ctx.closePath();

    const fill = ctx.createLinearGradient(0, H - maxPile, 0, H);
    fill.addColorStop(0, PILE_TOP);
    fill.addColorStop(1, PILE_BOTTOM);
    ctx.fillStyle = fill;
    ctx.fill();

    // soft shadow line along the surface so the drift reads on a light page
    ctx.strokeStyle = PILE_EDGE;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  let frame = 0;
  function tick(time) {
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = FLAKE_COLOUR;
    ctx.strokeStyle = FLAKE_COLOUR;
    ctx.lineWidth = 0.9;
    ctx.lineCap = "round";
    for (const f of flakes) {
      f.y += f.speed;
      f.rot += f.spin;
      f.x += Math.sin(time / 1000 * f.sway + f.phase) * 0.35;
      if (f.x < -5) f.x = W + 5;
      if (f.x > W + 5) f.x = -5;

      const col = Math.min(pile.length - 1, Math.max(0, Math.round(f.x / COLUMN)));
      if (f.y + (f.dot ? f.r : f.arm * 0.5) >= H - pile[col]) {
        if (pile[col] < maxPile) settle(f.x, f.r); // full spots: the flake melts
        Object.assign(f, newFlake(false));
        continue;
      }
      if (f.dot) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawFlake(f);
      }
    }

    if (++frame % 6 === 0) smooth();
    drawPile();
    requestAnimationFrame(tick);
  }

  setup();
  window.addEventListener("resize", setup);
  requestAnimationFrame(tick);
})();
