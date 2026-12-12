/* Schematic ocean currents. A seeded family of curved strands is twisted into
   eddies. The image uses neither observations nor results from an ocean model. */
(async () => {
  'use strict';
  const field = document.querySelector('.current-field');
  if (!field) return;
  const lines = field.querySelector('.current-lines');
  const tracers = field.querySelector('.current-tracers');
  const ink = lines.getContext('2d');
  const light = tracers.getContext('2d');
  if (!ink || !light) return;
  const width = 1250, height = 780;
  const density = field.clientWidth < 720 ? 1 : 1.6;
  for (const context of [ink, light]) {
    const scale = context === ink ? density : 1;
    context.canvas.width = width * scale;
    context.canvas.height = height * scale;
    context.scale(scale, scale);
    context.lineCap = 'round';
    context.lineJoin = 'round';
  }
  let seed = 34257;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const normal = () => (random() + random() + random() - 1.5) * 2;
  const {sin, cos} = Math;

  // Warp a shared mesh just once. Animation samples short precomputed paths.
  const eddies = [
    [714, 406, 183, 4.6], [949, 339, 170, -4.8], [777, 404, 369, 8.9],
    [381, 553, 167, -7.2], [1141, 196, 156, -7.1],
    [539, 186, 143, -5.1], [1088, 642, 142, -5.7], [552, 681, 84, 3.4],
    [425, 369, 84, -3.9], [834, 98, 65, 4], [1154, 408, 103, 4.2],
    [526, 501, 53, 2.6], [573, 619, 58, -3.9], [203, 670, 96, 6],
    [1196, 656, 93, -4], [957, 670, 74, 3.5], [955, 144, 52, -4.8]
  ];
  const step = 2, cols = width / step + 1, rows = 701;
  // Yield during the one-time mesh build to keep navigation responsive.
  const yieldTask = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
  async function mesh() {
    let slice = performance.now();
    const xy = new Float32Array(2 * cols * rows);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      if (r % 16 === 0 && performance.now() - slice > 12) {
        await yieldTask();
        slice = performance.now();
      }
      const depth = (r - (rows - 1) / 2) * step;
      for (let c = 0; c < cols; c++) {
        let x = c * step;
        let y = depth + 659 - x * .386 + 84 * sin((x - 200) * .008 + depth * .006);
        y += 19 * sin(x * .014 + depth * .031) + 6 * sin(x * .027 - depth * .055);
        for (let k = 0; k < eddies.length; k++) {
          const eddy = eddies[k];
          const cx = eddy[0], cy = eddy[1], radius = eddy[2], twist = eddy[3];
          if (Math.abs(x - cx) > radius || Math.abs(y - cy) > radius) continue;
          const u = x - cx, v = y - cy;
          const f = 1 - (u*u + v*v) / (radius * radius);
          if (f <= 0) continue;
          const a = twist * f * f * f, ca = cos(a), sa = sin(a);
          x = cx + u * ca - v * sa;
          y = cy + v * ca + u * sa;
        }
        xy[i++] = x + 40 * sin(y * .006 + x * .002) + 5 * sin(.03 * y + .017 * x) + .64 * sin(.116 * y + .025 * x);
        xy[i++] = 400 + (y - 400) * .84 - .18 * (x - 777) + 21 * sin(x * .011 - y * .003) + 3 * sin(.036 * x + .022 * y) + .7 * sin(.11*x-.069*y);
      }
    }
    return xy;
  }

  const bands = [
    // Cross-stream offset, spread, color and intensity of each filament family
    [0, 275, '#0b7fe0', .22], [-12, 130, '#177cff', .24],
    [22, 80, '#4cd4fa', .24], [-95, 29, '#73deff', .32],
    [153, 16, '#70beff', .27], [3, 17, '#d3f9ff', .50],
    [-165, 43, '#307dca', .19], [191, 66, '#257dda', .19],
    [-36, 14, '#ff751f', .94], [115, 21, '#ffb04d', .96]
  ];
  const paths = [];
  // Equal spacing prevents a tracer from jumping as it enters a tight bend.
  function sample(points) {
    const result = [points[0], points[1]];
    let next = 1;
    for (let i = 2; i < points.length; i += 2) {
      const x = points[i-2], y = points[i-1];
      const u = points[i] - x, v = points[i+1] - y;
      const length = Math.hypot(u, v);
      while (next <= length) {
        result.push(x + u * next / length, y + v * next / length);
        next++;
      }
      next -= length;
    }
    return new Float32Array(result);
  }
  async function draw() {
    const grid = await mesh();
    await yieldTask();
    const weights = [0,0,0,0,0,0,0,1,1,1,1,2,2,2,3,4,5,6,6,7,7,2,4,7,0,0,0,0,6,2,6,3,8,9,8,9,5,7];
    for (let n = 0; n < 11000; n++) {
      const glow = n < 730;
      const moving = n >= 10650;
      const index = weights[Math.floor(random() * weights.length)];
      const [center, spread, color, strength] = bands[index];
      const layer = (center + spread * normal()) / step + (rows - 1) / 2;
      const row = Math.floor(layer);
      if (row < 0 || row >= rows - 1) continue;
      const mix = layer - row;
      const start = Math.floor(random() * (cols + 75)) - 138;
      const end = Math.min(cols, start + Math.floor(12 + random() * (moving ? 138 : index >= 8 ? 67 : 113)));
      if (end < 1) continue;
      const points = moving ? [] : null;
      const dx = normal() * .66, dy = normal() * .66;
      ink.beginPath();
      for (let j = Math.max(0, start); j < end; j++) {
        const i = 2 * (row * cols + j);
        const x = grid[i] * (1-mix) + grid[i + 2*cols] * mix + dx;
        const y = grid[i+1] * (1-mix) + grid[i + 2*cols + 1] * mix + dy;
        if (moving) points.push(x,y);
        else ink.lineTo(x,y);
      }
      if (moving) {
        if (points.length > 70) {
          const curve = sample(points);
          if (curve.length > 86) {
            paths.push({curve, t: random(), speed: 16 + random() * 23, warm: index >= 8});
          }
        }
        continue;
      }
      ink.strokeStyle = color;
      ink.lineWidth = glow ? 8 + random()*21 : .25 + Math.pow(random(), 4) * .95;
      ink.globalAlpha = strength * (.1 + random() * .9) * (glow ? .15 : 1);
      ink.stroke();
      if (!glow && random() < .35) {
        const i = 2 * (row * cols + end - 1);
        ink.beginPath();
        ink.arc(grid[i], grid[i+1], .18 + Math.pow(random(),3), 0, Math.PI * 2);
        ink.fillStyle = index >= 8 ? '#fff6b5' : '#c8f4ff';
        ink.globalAlpha = .15 + random() * .56;
        ink.fill();
      }
    }
  }
  await draw();

  const caption = document.querySelector('.current-caption');
  const toggle = caption.querySelector('button');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, visible = false, frame = 0, previous = 0;
  caption.hidden = false;
  function tick(time) {
    frame = requestAnimationFrame(tick);
    if (time - previous < 40) return;
    const dt = Math.min(80, time - previous) / 1000;
    previous = time;
    light.clearRect(0,0,width,height);
    for (const path of paths) {
      const {curve, warm} = path;
      const distance = curve.length / 2 - 22;
      path.t = (path.t + dt * path.speed / distance) % 1;
      const pos = path.t * distance;
      const i = 2 * Math.floor(pos), mix = pos % 1;
      light.strokeStyle = warm ? '#ffb464' : '#c6f5ff';
      light.lineWidth = warm ? 1.4 : .95;
      const alpha = sin(Math.PI * path.t);
      for (let segment = 0; segment < 3; segment++) {
        light.globalAlpha = alpha * (.25 + segment * .35);
        light.beginPath();
        const start = i + segment * 12;
        for (let j = start; j <= start + 12; j += 4) {
          light.lineTo(curve[j] + (curve[j+2] - curve[j]) * mix,
                       curve[j+1] + (curve[j+3] - curve[j+1]) * mix);
        }
        light.stroke();
      }
    }
  }
  function sync() {
    cancelAnimationFrame(frame);
    toggle.classList.toggle('paused', paused);
    toggle.setAttribute('aria-label', paused ? toggle.dataset.play : toggle.dataset.pause);
    if (visible && !document.hidden && !paused) frame = requestAnimationFrame(tick);
  }
  toggle.addEventListener('click', () => { paused = !paused; sync(); });
  motion.addEventListener('change', () => { paused = motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(field);
  sync();
})();
