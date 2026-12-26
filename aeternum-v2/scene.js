/* AETERNUM V2 | Local, independent of WebGL. Distances, lunar relief, paths,
   pulse speeds and brightness are schematic. Only the supplied state controls
   active paths. No energy calculation depends on anything drawn here.
   Earth day map and cloud artwork by Solar System Scope, CC BY 4.0
   https://www.solarsystemscope.com/textures/ — resampled, projected and relit.
   The airless lunar surface below is procedural, not a cartographic product. */
(function () {
  'use strict';
  const { PI, sin, cos, sqrt, min, max, floor, exp, abs } = Math;
  const TAU = PI * 2, W = 2048, H = W / 2, MASK = W - 1;
  const SX = -.755, SY = .39, SZ = sqrt(1 - SX * SX - SY * SY);
  const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
  function surface(w, h = w) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function random(seed) {
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  // Embedded JPEGs work under file://. Discard each decoded 8K image after
  // resampling, retaining a single RGBA array with clouds in the last byte.
  let maps, lunar;
  async function decodeMaps() {
    const c = surface(W, H).getContext('2d', { willReadFrequently: true });
    async function load(src) {
      if (!src) throw new Error('Missing Earth texture');
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = src;
      });
      c.imageSmoothingQuality = 'high';
      c.drawImage(img, 0, 0, W, H);
      img.removeAttribute('src');
      return c.getImageData(0, 0, W, H).data;
    }
    const day = await load(window.earthTextures.daymap);
    const clouds = await load(window.earthTextures.clouds);
    for (let i = 0; i < day.length; i += 4) day[i + 3] = clouds[i];
    return day;
  }

  // Orthographic ray / sphere intersections. Rotation around the polar axis
  // only changes the longitude offset, so cache the rest between frames.
  function earthGrid(n, tilt) {
    const c = surface(n), ctx = c.getContext('2d'), image = ctx.createImageData(n, n);
    const buf = () => new Float32Array(n * n);
    const u = buf(), row = new Int32Array(n * n), sun = buf(), haze = buf(), flash = buf();
    const ct = cos(tilt), st = sin(tilt), ca = cos(.24), sa = sin(.24);
    const half = 1 / sqrt(2 + 2 * SZ);
    for (let j = 0, k = 0; j < n; j++) {
      const y = 1 - (2 * j + 1) / n;
      for (let i = 0; i < n; i++, k++) {
        const x = (2 * i + 1) / n - 1, rr = x * x + y * y;
        if (rr >= 1) continue;
        const z = sqrt(1 - rr), a = x * ca + y * sa, b = y * ca - x * sa;
        u[k] = W * (.5 + Math.atan2(a, ct * z - st * b) / TAU);
        row[k] = min(H - 1, floor(H * (.5 - Math.asin(clamp(b * ct + z * st, -1, 1)) / PI))) * W;
        const light = SX * x + SY * y + SZ * z, rim = 1 - z;
        sun[k] = .057 + 1.075 * sqrt(max(0, light + .022));
        haze[k] = (4 + 80 * rim ** 2 + 158 * rim ** 6) * (.095 + clamp(light * 2 + .52));
        const h = max(0, (light + z) * half);
        flash[k] = 68 * h ** 32 + 134 * h ** 245;
        image.data[k * 4 + 3] = (1 - rr) * n * 86;
      }
    }
    return { c, ctx, image, u, row, sun, haze, flash };
  }
  function paintEarth(grid, map, longitude, wind) {
    const { ctx, image, row, u, sun, haze, flash } = grid;
    const pixels = image.data, turn = longitude * W / TAU;
    for (let k = 0, p = 0; k < u.length; k++, p += 4) {
      const light = sun[k];
      if (!light) continue;
      let red = 27, green = 59, blue = 117, cloud = 0, shade = 0;
      if (map) {
        const s = u[k] + turn, x = floor(s), t = s - x, r = row[k];
        const a = (r + (x & MASK)) * 4, b = (r + ((x + 1) & MASK)) * 4;
        red = map[a] + (map[b] - map[a]) * t;
        green = map[a + 1] + (map[b + 1] - map[a + 1]) * t;
        blue = map[a + 2] + (map[b + 2] - map[a + 2]) * t;
        const v = s + wind, y = floor(v), f = v - y;
        const c = map[(r + (y & MASK)) * 4 + 3], d = map[(r + ((y + 1) & MASK)) * 4 + 3];
        cloud = clamp((c + (d - c) * f - 3) / 230);
        const sr = max(0, r - W);
        shade = (map[(sr + ((y - 3) & MASK)) * 4 + 3] * (1 - f)
          + map[(sr + ((y - 2) & MASK)) * 4 + 3] * f) / 255;
      }
      const ocean = clamp((blue - red - 13) / 53), air = haze[k];
      const cover = cloud * (1.48 - .48 * cloud);
      const diffuse = (1 - cover) * light * (1 - .53 * shade);
      const gleam = ocean * flash[k] * (1 - cover);
      const vapor = cover * light * (224 + 35 * cloud - 35 * shade);
      pixels[p] = (red * (1.06 - .72 * ocean)) * diffuse + vapor + gleam + air * .35 + 1;
      pixels[p + 1] = (green * 1.07 + 10 * ocean) * diffuse + vapor * 1.025 + gleam * .94 + air * .75 + 3;
      pixels[p + 2] = (blue + 19 * ocean) * diffuse + vapor * 1.06 + gleam * .82 + air + 9;
    }
    ctx.putImageData(image, 0, 0);
  }

  // Deterministic, irregular basalt plains and highlands. Each crater uses a
  // chord distance in 3D, giving foreshortened rims towards the limb.
  function moonDisc() {
    const n = 448, R = n / 2, c = surface(n), ctx = c.getContext('2d');
    const image = ctx.createImageData(n, n), pixels = image.data;
    const z = new Float32Array(n * n), albedo = z.slice(), height = z.slice();
    const rand = random(883), field = Float32Array.from({ length: 65536 }, () => rand() - .5);
    function noise(x, y) {
      const ix = floor(x), iy = floor(y);
      const a = (iy & 255) << 8, b = ((iy + 1) & 255) << 8;
      const i = ix & 255, j = (ix + 1) & 255;
      const p = x - ix, q = y - iy, fx = p * p * (3 - 2 * p), fy = q * q * (3 - 2 * q);
      return (field[a + i] * (1 - fx) + field[a + j] * fx) * (1 - fy)
        + (field[b + i] * (1 - fx) + field[b + j] * fx) * fy;
    }
    const basins = [
      [-.55, .12, .28, .46], [-.29, .40, .32, .26], [-.28, -.15, .22, .18],
      [-.07, .15, .14, .14], [.22, .43, .17, .17], [.39, .14, .22, .18],
      [.70, .29, .105, .115], [.59, -.085, .14, .19], [.28, -.17, .105, .12],
      [-.65, -.41, .13, .14], [-.06, .69, .43, .047]
    ];
    for (let j = 0, k = 0; j < n; j++) {
      const y = 1 - (j + .5) / R;
      for (let i = 0; i < n; i++, k++) {
        const x = (i + .5) / R - 1, disc = 1 - x * x - y * y;
        if (disc <= 0) continue;
        z[k] = sqrt(disc);
        pixels[4 * k + 3] = disc * n * 86;
        const a = noise(9 * x, 9 * y), b = noise(24 * x, 24 * y);
        const f = noise(65 * x, 65 * y), fine = noise(144 * x, 144 * y), grain = rand() - .5;
        let edge = 2;
        for (const m of basins) edge = min(edge, ((x - m[0]) / m[2]) ** 2 + ((y - m[1]) / m[3]) ** 2);
        const mare = clamp((1.14 - edge + a + .58 * b + .36 * f + .22 * grain) * 2);
        albedo[k] = 193 - 68 * mare + 34 * a + 31 * b + 25 * f + 22 * fine + 23 * grain;
        height[k] = (.006 * a + .0042 * b + .0026 * f + .0017 * fine + .001 * grain) * (1 - .68 * mare);
      }
    }
    function impact(cx, cy, radius, rays) {
      const cz = sqrt(1 - cx * cx - cy * cy), span = radius * (rays ? 17 : 1.6);
      const x0 = max(0, floor(R * (1 + cx - span))), x1 = min(n, R * (1 + cx + span));
      const y0 = max(0, floor(R * (1 - cy - span))), y1 = min(n, R * (1 - cy + span));
      for (let j = y0; j < y1; j++) {
        const dy = 1 - (j + .5) / R - cy;
        for (let i = x0; i < x1; i++) {
          const k = j * n + i;
          if (!z[k]) continue;
          const dx = (i + .5) / R - 1 - cx;
          const d = sqrt(dx * dx + dy * dy + (z[k] - cz) ** 2) / radius;
          if (d < 1.6) {
            height[k] += radius * (.078 * exp(-39 * (d - 1) ** 2) - .17 * clamp((1 - d * d) * 1.36));
            albedo[k] += 29 * exp(-17 * (d - 1) ** 2) - 14 * clamp(1 - d);
          }
          if (rays && d < 17) {
            const theta = Math.atan2(dy, dx);
            const spray = abs(sin(11 * theta + 1.5 * sin(5 * theta) + .013 * d));
            albedo[k] += (59 + 76 * spray ** 26) * exp(-d * .24) * (.64 + .64 * rand());
          }
        }
      }
    }
    for (let i = 0; i < 2200; i++) {
      const a = TAU * rand(), r = sqrt(1 - rand() ** 2);
      const x = r * cos(a), y = r * sin(a);
      if (albedo[floor((1 - y) * R) * n + floor((1 + x) * R)] < 150 && rand() < .77) continue;
      impact(x, y, .005 + .053 * rand() ** 10, false);
    }
    impact(-.17, -.68, .036, true);
    impact(-.34, .13, .033, true);
    // Project the height gradient onto the spherical tangent plane. The
    // Lambert term sees the same distant light as Earth, with no air halo.
    for (let k = 0; k < z.length; k++) {
      if (!z[k]) continue;
      const x = (k % n + .5) / R - 1, y = 1 - (floor(k / n) + .5) / R;
      const dx = ((height[k + 1] || 0) - (height[k - 1] || 0)) * R * .5;
      const dy = ((height[k - n] || 0) - (height[k + n] || 0)) * R * .5;
      const normal = dx * x + dy * y, incidence = SX * x + SY * y + SZ * z[k];
      const diffuse = ((1 + normal) * incidence - SX * dx - SY * dy)
        / sqrt(1 + dx * dx + dy * dy - normal * normal);
      const light = clamp(diffuse) * clamp(incidence * 10 + .75);
      const gray = albedo[k] * (.062 + 1.11 * light ** .52);
      pixels[4 * k] = gray * 1.034;
      pixels[4 * k + 1] = gray + 1;
      pixels[4 * k + 2] = gray * .95 + 6;
    }
    ctx.putImageData(image, 0, 0);
    return c;
  }

  function glow(ctx, x, y, radius, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  function stars(w, h, scale, earth, center, r) {
    const sky = surface(Math.round(w * scale), Math.round(h * scale));
    const ctx = sky.getContext('2d'), rand = random(7474);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#030810';
    ctx.fillRect(0, 0, w, h);
    glow(ctx, w * .44, h * .68, w * .62, '#12385d55');
    glow(ctx, w * .80, h * .42, h * .66, '#4e504b30');
    glow(ctx, earth - r * .65, center - r * .4, r * 2, '#18487882');
    for (let i = 0; i < w * h / 495; i++) {
      const x = rand() * w, y = rand() * h, brightness = rand() ** 6;
      const tint = rand() > .85 ? '#fff2d8' : '#c8e3ff';
      if (brightness > .95) glow(ctx, x, y, 4.6, '#80bbff54');
      ctx.globalAlpha = .17 + brightness * .72;
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(x, y, .29 + rand() * .25 + brightness * .39, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Attenuate only the atmosphere around the night limb, leaving the
    // background stars and space visible all the way to the silhouette.
    const size = Math.ceil(2.8 * r * scale), halo = surface(size);
    const air = halo.getContext('2d');
    air.setTransform(size / 2.8, 0, 0, size / 2.8, size / 2, size / 2);
    const g = air.createRadialGradient(0, 0, .99, 0, 0, 1.38);
    g.addColorStop(0, '#adf0ff');
    g.addColorStop(.035, '#389affb5');
    g.addColorStop(.092, '#1374f354');
    g.addColorStop(.37, '#105ac721');
    g.addColorStop(1, '#004cff00');
    air.fillStyle = g;
    air.fillRect(-1.4, -1.4, 2.8, 2.8);
    const shade = air.createLinearGradient(-.64, -.33, .82, .42);
    shade.addColorStop(0, '#ffffff00');
    shade.addColorStop(.55, '#ffffff12');
    shade.addColorStop(.98, '#ffffffec');
    air.globalCompositeOperation = 'destination-out';
    air.fillStyle = shade;
    air.fillRect(-1.4, -1.4, 2.8, 2.8);
    ctx.drawImage(halo, earth - r * 1.4, center - r * 1.4, r * 2.8, r * 2.8);
    return sky;
  }
  function mark(ctx, x, y, color, radius) {
    glow(ctx, x, y, radius * 6, color + '94');
    ctx.fillStyle = color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = .8;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  function path(ctx, z, color, from, mid, to, time, dashed) {
    if (!(z > 0)) return;
    const [x, y] = from, [cx, cy] = mid, [ex, ey] = to;
    const at = t => [
      (1 - t) ** 2 * x + 2 * t * (1 - t) * cx + t * t * ex,
      (1 - t) ** 2 * y + 2 * t * (1 - t) * cy + t * t * ey
    ];
    const strength = clamp(.65 + Math.log10(z) * .085, .18, 1);
    const len = Math.hypot(ex - x, ey - y);
    const width = (dashed ? .78 : 1.05) + .77 * strength;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.strokeStyle = color + '14';
    ctx.lineWidth = width + 5;
    ctx.stroke();
    if (dashed) ctx.setLineDash([4, 5]);
    ctx.lineWidth = width;
    ctx.strokeStyle = color + (dashed ? '98' : 'c6');
    ctx.stroke();
    ctx.setLineDash([]);
    if (!dashed) {
      mark(ctx, x, y, color, width + .85);
      mark(ctx, ex, ey, color, width + .85);
    }
    // A fixed arrow preserves direction even when all movement is paused.
    const p = at(.62), dir = at(.63), tip = clamp(len / 18, 7, 10);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.atan2(dir[1] - p[1], dir[0] - p[0]));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(.58 * tip, 0);
    ctx.lineTo(-.54 * tip, -.45 * tip);
    ctx.lineTo(-.33 * tip, 0);
    ctx.lineTo(-.54 * tip, .45 * tip);
    ctx.fill();
    ctx.restore();
    const count = clamp(Math.ceil(len / 205), 1, 4);
    for (let i = 0; i < count; i++) {
      const t = (time * (.18 + .08 * strength) + (i + .42) / count) % 1;
      const a = at(max(0, t - min(.14, 32 / len))), b = at(t);
      ctx.globalAlpha = clamp(min(t, 1 - t) * 11);
      const grad = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      grad.addColorStop(0, color + '00');
      grad.addColorStop(.76, color);
      grad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = grad;
      ctx.lineWidth = width + .95;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      mark(ctx, b[0], b[1], color, width + .38);
    }
    ctx.restore();
  }
  function links(ctx, geom, state, time) {
    const { w, h, earth: a, moon: b, center: y, r, m } = geom;
    const x = a + r * .89, end = b - m * .87, gap = end - x;
    const bend = min(.28 * h, gap * .52), mid = .5 * (x + end);
    const ocean = '#4ecbff', solar = '#ffc356';
    path(ctx, state.loss, '#c0cbd5', [a + .70 * r, y - .63 * r],
      [x + gap * .10, y - .91 * r], [x + gap * .32, h * .10], time, true);
    path(ctx, state.sun, solar, [x + gap * .43, h * .076],
      [end, h * .14], [b - m * .59, y - .68 * m], time);
    path(ctx, state.ocean, ocean, [x, y - .23 * r],
      [mid, y - bend], [end, y - .23 * m], time);
    path(ctx, state.ambient, '#f4ae91', [x, y - .23 * r],
      [mid, y - bend], [end, y - .23 * m], time);
    path(ctx, state.back, '#a1eeff', [end, y + .24 * m],
      [mid, y + bend], [x, y + .23 * r], time);
    path(ctx, state.external, '#c7afff', [x + .28 * gap, h * .88],
      [x + .07 * gap, h * .82], [a + .71 * r, y + r * .61], time, true);
    if (state.stored > 0) {
      const tint = state.ambient ? '#f4ae91' : state.sun > state.ocean ? solar : ocean;
      const size = clamp(m * .09, 4.2, 8.7), px = b - .58 * m;
      ctx.save();
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = tint;
      ctx.fillStyle = '#030713ad';
      ctx.beginPath();
      ctx.arc(px, y, size, 0, TAU);
      ctx.fill();
      ctx.stroke();
      mark(ctx, px, y, tint, .35 * size);
      ctx.restore();
    }
  }

  window.twinScene = function twinScene(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const data = canvas.dataset;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let grid, tex, bg, geom, drag, lastFrame = 0, lastSurface = -1, time = 0;
    let longitude = 2.18, tilt = .25, zoom = 1, visible = true, frameId = 0;
    let state = {}, dirty = true, paused = reduce.matches, ready = false;
    data.renderer = 'canvas2d';
    data.ready = 'false';
    data.paused = String(paused);
    canvas.style.touchAction = 'pan-y pinch-zoom';
    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const scale = min(2.25, max(1.4, window.devicePixelRatio || 1), sqrt(2800000 / (w * h)));
      const r = min(h * .415, w * .17) * zoom, m = .58 * r;
      const earth = w * .20, moon = w * .81, center = h * .49;
      if (!geom || geom.w !== w || geom.h !== h || geom.scale !== scale || geom.r !== r) {
        geom = { w, h, scale, earth, moon, center, r, m };
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        bg = stars(w, h, scale, earth, center, r);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.imageSmoothingQuality = 'high';
      }
      const size = min(drag ? 304 : 640, Math.ceil(2 * r * scale / 16) * 16);
      if (!grid || grid.c.width !== size || grid.tilt !== tilt) {
        grid = earthGrid(size, tilt);
        grid.tilt = tilt;
        lastSurface = -1;
      }
      if (lastSurface < 0 || time - lastSurface >= .064) {
        paintEarth(grid, tex, longitude, time * .52);
        lastSurface = time;
      }
      ctx.drawImage(bg, 0, 0, w, h);
      ctx.drawImage(grid.c, earth - r, center - r, 2 * r, 2 * r);
      ctx.drawImage(lunar || (lunar = moonDisc()), moon - m, center - m, 2 * m, 2 * m);
      links(ctx, geom, state, time);
      if (ready && data.ready !== 'true') data.ready = 'true';
    }
    function request() {
      if (!frameId && visible && !document.hidden) frameId = requestAnimationFrame(frame);
    }
    function refresh() {
      dirty = true;
      request();
    }
    function frame(now) {
      frameId = 0;
      if (document.hidden || !visible) return;
      const elapsed = lastFrame ? min(now - lastFrame, 110) : 0;
      if (dirty || (!paused && (elapsed >= 31 || !lastFrame))) {
        if (!paused) {
          time += elapsed * .001;
          if (!drag) longitude += elapsed * .000017;
        }
        lastFrame = now;
        draw();
        dirty = false;
      }
      if (!paused) request();
    }
    function reset() {
      longitude = 2.18;
      tilt = .25;
      zoom = 1;
      time = 0;
      lastSurface = -1;
      data.zoom = '1';
      refresh();
    }
    function pause(value) {
      paused = !!value;
      data.paused = String(paused);
      lastFrame = 0;
      refresh();
    }
    function update(value) {
      state = {};
      for (const k of ['ocean', 'sun', 'loss', 'back', 'stored', 'external', 'ambient', 't']) {
        state[k] = Number.isFinite(value?.[k]) ? max(0, value[k]) : 0;
      }
      data.time = String(state.t);
      refresh();
    }
    function overEarth(e) {
      if (!geom) return false;
      const rect = canvas.getBoundingClientRect();
      return Math.hypot(e.clientX - rect.left - geom.earth, e.clientY - rect.top - geom.center) <= geom.r * 1.06;
    }
    function rotate(dx, dy) {
      longitude -= dx / geom.r;
      tilt = clamp(tilt + dy / geom.r, -1.5, 1.5);
      lastSurface = -1;
      refresh();
    }
    function magnify(factor) {
      zoom = clamp(zoom * factor, .72, 1.12);
      data.zoom = zoom.toFixed(3);
      refresh();
    }
    canvas.addEventListener('pointerdown', e => {
      if (drag || e.button !== 0 || !overEarth(e)) return;
      drag = e;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag) {
        canvas.style.cursor = overEarth(e) ? 'grab' : '';
      } else if (drag.pointerId === e.pointerId) {
        rotate(e.clientX - drag.clientX, e.clientY - drag.clientY);
        drag = e;
      }
    });
    function release(e) {
      if (drag?.pointerId !== e.pointerId) return;
      drag = null;
      canvas.style.cursor = overEarth(e) ? 'grab' : '';
      refresh();
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, release);
    canvas.addEventListener('wheel', e => {
      if (!overEarth(e) || e.ctrlKey) return;
      e.preventDefault();
      magnify(exp(clamp(-e.deltaY * (e.deltaMode ? .035 : .0013), -.25, .25)));
    }, { passive: false });
    canvas.addEventListener('keydown', e => {
      if (!geom || e.altKey || e.ctrlKey || e.metaKey) return;
      switch (e.key) {
        case 'ArrowLeft': rotate(-18, 0); break;
        case 'ArrowRight': rotate(18, 0); break;
        case 'ArrowDown': rotate(0, 18); break;
        case 'ArrowUp': rotate(0, -18); break;
        case '+': case '=': magnify(1.10); break;
        case '-': magnify(1 / 1.10); break;
        case 'Home': reset(); break;
        default: return;
      }
      e.preventDefault();
    });
    canvas.addEventListener('dblclick', reset);
    if (window.ResizeObserver) new ResizeObserver(refresh).observe(canvas);
    if (window.IntersectionObserver) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        lastFrame = 0;
        refresh();
      }).observe(canvas);
    }
    document.addEventListener('visibilitychange', () => { lastFrame = 0; refresh(); });
    window.addEventListener('resize', refresh);
    reduce.addEventListener?.('change', e => pause(e.matches));
    reset();
    (maps || (maps = decodeMaps())).catch(() => null).then(pixels => {
      tex = pixels;
      ready = true;
      data.texture = tex ? 'embedded' : 'fallback';
      lastSurface = -1;
      refresh();
    });
    return { update, pause, reset };
  };
})();
