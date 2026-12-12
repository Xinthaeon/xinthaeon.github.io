// Enhance the five ordinary chapter links. The catalogue, timeline and dates
// always come from the server-rendered bilingual mission records.
(() => {
  const hero = document.querySelector(".exploration-hero");
  if (!hero) return;
  const zh = document.documentElement.lang.startsWith("zh");
  const links = Array.from(hero.querySelectorAll(".system-index a"));
  const figure = hero.querySelector(".exploration-plate");
  const art = figure.querySelector(".atlas-image");
  const img = art.querySelector("img");
  const caption = figure.querySelector("figcaption div");
  const title = caption.querySelector("a");
  const note = caption.querySelector("span");
  const original = {src: img.getAttribute("src"), alt: img.alt, note: note.textContent};
  const imagePath = original.src.split("#")[0];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const count = document.querySelectorAll(".mission-record").length;
  hero.querySelector(".atlas-count").textContent = zh ? count + " 项任务" : count + " missions";
  let current = links.findIndex(a => a.hasAttribute("data-preview"));
  let animation;

  // Following the same hash twice fires no hashchange. Reopen the record
  // if the reader folded it before returning to the timeline.
  document.querySelector(".mission-events")?.addEventListener("click", event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const hash = event.target.closest("a")?.hash;
    if (!hash || hash !== location.hash) return;
    const details = document.getElementById(hash.slice(1))?.querySelector("details");
    if (details) details.open = true;
  });

  function select(index) {
    const next = (index + links.length) % links.length;
    if (next === current) return;
    links[current].removeAttribute("data-preview");
    current = next;
    const link = links[next];
    link.setAttribute("data-preview", "");
    const hash = link.hash;
    const name = document.querySelector(hash + " > h2").textContent.trim();
    const jupiter = hash === "#jupiter";
    img.src = jupiter ? original.src : imagePath + hash;
    img.alt = jupiter ? original.alt : (zh ? name + "示意图。" : "Illustration of " + name + ".");
    title.href = hash;
    title.textContent = name;
    note.textContent = jupiter ? original.note :
      link.querySelector("small").textContent + (zh ? "。行星为示意图，未按比例绘制。" : ". Schematic illustration, not to scale.");
    animation?.cancel();
    if (!reduced.matches && img.animate) {
      animation = img.animate([{opacity: .36, transform: "scale(.96)"}, {opacity: 1, transform: "none"}],
        {duration: 380, easing: "cubic-bezier(.2,.68,.2,1)"});
    }
  }

  for (const button of figure.querySelectorAll("button")) {
    button.hidden = false;
    button.addEventListener("click", () => select(current + Number(button.dataset.direction)));
  }
  links.forEach((a, i) => {
    a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") select(i); });
    a.addEventListener("focus", () => select(i));
    a.addEventListener("click", () => select(i));
  });
  hero.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const focused = links.indexOf(event.target);
    if (focused >= 0) links[(focused + step + links.length) % links.length].focus();
    else if (figure.contains(event.target)) select(current + step);
    else return;
    event.preventDefault();
  });
  let touch;
  art.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.pointerType === "mouse") return;
    touch = {id: event.pointerId, x: event.clientX, y: event.clientY};
  });
  art.addEventListener("pointercancel", () => { touch = null; });
  art.addEventListener("pointerup", event => {
    if (event.pointerId !== touch?.id) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    if (Math.abs(dx) > Math.max(40, 1.5 * Math.abs(dy))) select(current + (dx < 0 ? 1 : -1));
    touch = null;
  });

  // A deterministic decorative sky. Paint once per size, without a frame loop.
  const sky = hero.querySelector("canvas");
  const ctx = sky.getContext("2d");
  if (!ctx) return;
  function paint() {
    let seed = 239;
    const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const w = sky.clientWidth;
    const h = sky.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    sky.width = Math.ceil(w * ratio);
    sky.height = Math.ceil(h * ratio);
    ctx.scale(ratio, ratio);
    const points = Math.min(5600, Math.round(w * h / 370));
    for (let i = 0; i < points; i++) {
      const x = rand() * w;
      const y = i % 3 ? rand() * h : (.92 - .81 * x / w + (rand() + rand() + rand() - 1.5) * .25) * h;
      const r = .29 + Math.pow(rand(), 9) * 1.1;
      const rgb = i % 7 ? "184,215,255" : "255,222,199";
      ctx.globalAlpha = (.14 + rand() * .82) * (.4 + .65 * x / w);
      if (r > 1.28) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 6);
        glow.addColorStop(0, "rgba(" + rgb + ",.9)");
        glow.addColorStop(.29, "rgba(" + rgb + ",.27)");
        glow.addColorStop(.7, "rgba(" + rgb + ",.065)");
        glow.addColorStop(1, "rgba(" + rgb + ",0)");
        ctx.fillStyle = glow;
        ctx.fillRect(x - 6, y - 6, 12, 12);
      }
      ctx.fillStyle = "rgb(" + rgb + ")";
      ctx.beginPath();
      ctx.arc(x, y, r * .81, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (window.ResizeObserver) new ResizeObserver(paint).observe(hero);
  else paint();
})();
