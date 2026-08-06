document.querySelectorAll(".entry").forEach((wrap) => {
  const flower = wrap.querySelector(".flower");
  if (!flower) return;

  let pending = null;

  wrap.addEventListener("mousemove", (e) => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = null;
      const rect = wrap.getBoundingClientRect();
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      flower.style.transform = `translate(${x - centerX}px, ${y - centerY}px)`;
    });
  });
});
