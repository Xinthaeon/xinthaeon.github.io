/* Software globe for browsers without WebGL. Angles are east and north positive.
   All arrows illustrate global fluxes, without identifying geographic sources. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, DEG = TAU / 360, TW = 2048, TH = TW / 2;
  const cameras = {
    orbit: [132, 13, .76], ocean: [173, 4, 1.22],
    polar: [32, 86, .76], inside: [135, 13, .85]
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Decode sequentially. Only the reduced RGB image and one cloud channel persist.
  async function textures() {
    const buffer = document.createElement('canvas');
    buffer.width = TW;
    buffer.height = TH;
    const ctx = buffer.getContext('2d', {willReadFrequently: true});
    async function load(src) {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = src;
      });
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, TW, TH);
      return ctx.getImageData(0, 0, TW, TH).data;
    }
    const rgb = await load(window.earthTextures.daymap);
    const cloud = await load(window.earthTextures.clouds);
    for (let i = 0; i < rgb.length; i += 4) rgb[i + 3] = cloud[i];
    return rgb;
  }

  // Cache a perspective ray / unit sphere intersection, UV and illumination per
  // pixel. A rotation around Earth's axis changes only the longitude offset.
  function project(ctx, size, latitude) {
    const image = ctx.createImageData(size, size);
    const count = size * size;
    const map = new Uint32Array(count), fraction = new Float32Array(count);
    const light = new Float32Array(count), haze = new Float32Array(count);
    const glint = new Float32Array(count);
    const cp = Math.cos(latitude), sp = Math.sin(latitude);
    const eye = 5, focal = Math.sqrt(eye * eye - 1);
    for (let j = 0; j < size; j++) {
      const dy = 1 - (2 * j + 1) / size;
      for (let i = 0; i < size; i++) {
        const dx = (2 * i + 1) / size - 1;
        const rr = dx * dx + dy * dy;
        if (rr >= 1) continue;
        const k = j * size + i;
        const mu = Math.sqrt(1 - rr);
        const depth = focal / (eye + mu);
        const x = dx * depth, y = dy * depth, z = eye - focal * depth;
        const u = (.5 + Math.atan2(x, z * cp - y * sp) / TAU) * TW;
        const v = (.5 - Math.asin(clamp(y * cp + z * sp, -1, 1)) / Math.PI) * TH;
        map[k] = Math.min(TH - 1, Math.floor(v)) * TW + (Math.floor(u) % TW);
        fraction[k] = u - Math.floor(u);

        const sun = -.79 * x + .39 * y + .47 * z;
        const day = Math.sqrt(Math.max(0, sun + .07));
        light[k] = .115 + .99 * day;
        const rim = 1 - mu;
        haze[k] = (1.6 + 115 * rim ** 3 + 78 * rim ** 12) * (.45 + .62 * day);
        glint[k] = 59 * Math.max(0, -.461 * x + .228 * y + .857 * z) ** 65;
        image.data[4 * k + 3] = Math.min(255, (1 - rr) * size * 64);
      }
    }
    return {image, map, fraction, light, haze, glint};
  }

  function shade(ctx, cache, tex, longitude) {
    const {image, map, fraction, light, haze, glint} = cache;
    const out = image.data, shift = longitude / TAU * TW;
    const mask = TW - 1;
    for (let k = 0; k < map.length; k++) {
      if (!light[k]) continue;
      const base = map[k], u = fraction[k] + shift;
      const step = Math.floor(u), t = u - step;
      const column = (base + step) & mask;
      const a = ((base & ~mask) + column) * 4;
      const b = column === mask ? a - 4 * mask : a + 4;
      const red = tex[a] + t * (tex[b] - tex[a]);
      const green = tex[a+1] + t * (tex[b+1] - tex[a+1]);
      const blue = tex[a+2] + t * (tex[b+2] - tex[a+2]);
      const cloud = .0029 * (tex[a+3] + t * (tex[b+3] - tex[a+3]));
      const ocean = clamp((blue - red - 18) / 52, 0, 1);
      const gleam = ocean * glint[k] + cloud * 239 * light[k];
      const diffuse = (1 - cloud) * light[k], air = haze[k];
      out[k*4]   = red * diffuse * (1 - .58 * ocean) + gleam + .32 * air;
      out[k*4+1] = green * diffuse * (1 + .12 * ocean) + gleam + .73 * air + 2;
      out[k*4+2] = blue * diffuse * (1 + .13 * ocean) + gleam + air + 7;
    }
    ctx.putImageData(image, 0, 0);
  }
  // The next passes use apparent globe radius as their unit, with +y down.
  function arrow(ctx, t, x, y, endX, endY, color, flux, scale) {
    if (!flux || !Number.isFinite(flux)) return;
    const length = Math.hypot(endX - x, endY - y);
    const gain = Math.min(1, Math.sqrt(Math.abs(flux) / scale));
    const width = .004 + .006 * gain;
    const tip = Math.min(length * .38, width * 4.6);
    ctx.save();
    ctx.translate(flux > 0 ? x : endX, flux > 0 ? y : endY);
    ctx.rotate(Math.atan2(endY - y, endX - x) + (flux < 0 ? Math.PI : 0));
    ctx.fillStyle = color;
    ctx.globalAlpha = .25 + .5 * gain;
    ctx.fillRect(0, -width / 2, length - tip * .7, width);
    ctx.beginPath();
    ctx.moveTo(length, 0);
    ctx.lineTo(length - tip, tip * .45);
    ctx.lineTo(length - tip, -tip * .45);
    ctx.fill();
    ctx.globalAlpha = .65 + .35 * gain;
    ctx.beginPath();
    ctx.arc((length - tip) * ((t * (.4 + .35 * gain)) % 1), 0, width, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function layer(base, anomaly) {
    const amount = .88 * (1 - Math.exp(-1.7 * Math.abs(anomaly || 0)));
    const target = anomaly < 0 ? [23, 125, 255] : [255, 107, 33];
    const rgb = base.map((v, i) => Math.round(v + amount * (target[i] - v)));
    return 'rgb(' + rgb.join(',') + ')';
  }

  function cutaway(ctx, row, t, flows) {
    // Project the circular section n.p = .60 of the unit globe onto the
    // camera. Radial widths within the ellipse exaggerate the two boxes.
    const normal = Math.hypot(.76, .14, .64), c = .64 / normal;
    const s = Math.sqrt(1 - c * c), h = 5 - .6 * c, f = Math.sqrt(24);
    const left = f * (.6 * s - .8 * c) / (h - .8 * s);
    const right = f * (.6 * s + .8 * c) / (h + .8 * s);
    ctx.save();
    ctx.rotate(Math.atan2(.14, .76));
    ctx.translate((right + left) / 2, 0);
    ctx.scale((right - left) / 2, .8 * f / Math.sqrt(h * h - .64 * s * s));
    const ocean = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    const deep = layer([7, 46, 94], row.d), mixed = layer([8, 143, 181], row.s);
    ocean.addColorStop(0, deep);
    ocean.addColorStop(.77, deep);
    ocean.addColorStop(.78, '#81d6eb');
    ocean.addColorStop(.79, mixed);
    ocean.addColorStop(.983, mixed);
    ocean.addColorStop(1, '#9eeaff');
    ctx.fillStyle = ocean;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, TAU);
    ctx.fill();
    const shadow = ctx.createRadialGradient(0, .04, 0, 0, 0, 1);
    shadow.addColorStop(0, 'rgba(0,9,27,.68)');
    shadow.addColorStop(1, 'rgba(0,9,27,.05)');
    ctx.fillStyle = shadow;
    ctx.fill();
    ctx.lineWidth = .008;
    ctx.strokeStyle = 'rgba(144,223,248,.15)';
    for (let r = .16; r < .98; r += .075) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
    }
    if (flows) {
      for (let i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12);
        arrow(ctx, t, .987, 0, .796, 0, '#d9ffff', row.q, 1);
        arrow(ctx, t, .77, 0, .425, 0, '#d9ffff', row.j, .7);
      }
    }
    ctx.restore();
  }

  function orbit(ctx, front, row, t, flows) {
    ctx.save();
    ctx.rotate(-.31);
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.39, .45, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.lineWidth = .004;
    ctx.strokeStyle = front ? 'rgba(170,216,245,.31)' : 'rgba(170,216,245,.54)';
    ctx.stroke();
    ctx.restore();
    if (!front) return;

    if (row.intercept > 0) {
      ctx.save();
      ctx.translate(-.96, -.568);
      ctx.rotate(.535);
      const span = .062 + Math.min(.19, Math.sqrt(row.shade || 0) * .73);
      ctx.fillStyle = '#ffd892';
      ctx.strokeStyle = '#ffffcc';
      ctx.lineWidth = .003;
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(-.012, (i - .43) * span * .4, .024, span * .34);
        ctx.strokeRect(-.012, (i - .43) * span * .4, .024, span * .34);
      }
      ctx.restore();
    }
    if (row.bank > 0 || row.charge > 0 || row.back > 0) {
      const radius = .025 + .027 * Math.min(1, Math.log1p(row.bank || 0) / 6);
      ctx.beginPath();
      ctx.arc(.92, -.70, radius, 0, TAU);
      ctx.fillStyle = '#17334a';
      ctx.fill();
      ctx.strokeStyle = '#fdd183';
      ctx.lineWidth = .006;
      ctx.stroke();
      if (row.bank > 0) {
        ctx.fillStyle = '#fdd183';
        ctx.beginPath();
        ctx.arc(.92, -.70, radius * .62, 0, TAU);
        ctx.fill();
      }
    }
    if (!flows) return;
    for (let i = -1; i <= 1; i++) {
      const dx = -.51 * i * .125, dy = .86 * i * .125;
      arrow(ctx, t, -1.38 + dx, -.816 + dy, -.87 + dx, -.515 + dy, '#ffde9f', row.incoming, 345);
    }
    arrow(ctx, t, -.74, -.71, -.91, -1.07, '#fff0c6', row.reflected, 125);
    for (const angle of [-.21, .26, .73, 1.2, 1.67]) {
      const x = Math.cos(angle), y = Math.sin(angle);
      arrow(ctx, t, x * 1.01, y * 1.01, x * 1.27, y * 1.27, '#8de6ff', row.olr, 250);
    }
    arrow(ctx, t, -.96, -.57, -1.12, -.99, '#fff3d8', row.intercept, 3);
    if (row.charge > 0) {
      ctx.beginPath();
      ctx.moveTo(-.96, -.57);
      ctx.quadraticCurveTo(-.56, -1.65, .58, -.957);
      ctx.strokeStyle = 'rgba(251,200,118,.54)';
      ctx.lineWidth = .006;
      ctx.stroke();
      arrow(ctx, t, .58, -.957, .88, -.736, '#fbc876', row.charge, .5);
    }
    arrow(ctx, t, .92, -.64, .883, -.48, '#7cf1cb', row.back, .5);
    arrow(ctx, t, .395, .93, .51, 1.235, '#b6ddff', row.x, .2);
  }
  window.createFallback = function createFallback(canvas) {
    const ctx = canvas.getContext('2d', {alpha: true});
    const disc = document.createElement('canvas'), surface = disc.getContext('2d');
    const state = canvas.dataset;
    let name = 'orbit', row = {}, paused = false, spinning = true, flows = true;
    let zoom = 1, lon = 0, lat = 0, radius = 1, visible = true;
    const pointers = new Map();
    let tex, cache, lastLat, lastLon, dirty = true, pending = false;
    let clock = 0, lastFrame = 0;
    state.renderer = 'software';
    state.ready = 'false';

    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || !tex) return;
      const ratio = Math.min(1.75, window.devicePixelRatio || 1, Math.sqrt(2100000 / (w * h)));
      const width = Math.round(w * ratio), height = Math.round(h * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      radius = .5 * Math.min(w, h) * cameras[name][2] * zoom;
      const r = radius * ratio;
      // Cap pixel cost during spin. Latitude drags also rebuild the projection.
      const size = Math.min(pointers.size ? 408 : 704, Math.ceil(2 * r / 32) * 32);
      if (disc.width !== size || lastLat !== lat) {
        disc.width = disc.height = size;
        cache = project(surface, size, lat);
        lastLat = lat;
        lastLon = null;
      }
      if (lastLon !== lon) {
        shade(surface, cache, tex, lon);
        lastLon = lon;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.setTransform(r, 0, 0, r, width / 2, height / 2);
      const halo = ctx.createRadialGradient(0, 0, .992, 0, 0, 1.27);
      halo.addColorStop(0, 'rgba(126,218,255,.95)');
      halo.addColorStop(.04, 'rgba(58,159,255,.43)');
      halo.addColorStop(.17, 'rgba(25,120,243,.11)');
      halo.addColorStop(1, 'rgba(12,86,218,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-1.27, -1.27, 2.54, 2.54);
      const wide = name === 'orbit' || name === 'polar';
      if (wide) orbit(ctx, false, row, clock, flows);
      ctx.drawImage(disc, -1, -1, 2, 2);
      if (name === 'inside') cutaway(ctx, row, clock, flows);
      if (wide) orbit(ctx, true, row, clock, flows);
      if (state.ready !== 'true') state.ready = 'true';
    }

    function schedule() {
      if (pending || !tex || !visible || document.hidden) return;
      pending = true;
      requestAnimationFrame(frame);
    }
    function frame(now) {
      pending = false;
      if (!visible || document.hidden) return;
      const animate = !paused && (spinning || flows);
      const elapsed = Math.min(130, now - lastFrame);
      if (elapsed >= (pointers.size ? 32 : 55) || !lastFrame) {
        if (animate && lastFrame) {
          clock += elapsed / 1000;
          if (spinning && !pointers.size) lon += elapsed * .000017;
        }
        lastFrame = now;
        if (dirty || animate) draw();
        dirty = false;
      }
      if (dirty || animate) schedule();
    }
    function refresh() {
      dirty = true;
      state.view = name;
      state.paused = String(paused);
      state.spin = String(spinning);
      state.flows = String(flows);
      state.zoom = zoom.toFixed(3);
      schedule();
    }
    function home() {
      lon = cameras[name][0] * DEG;
      lat = cameras[name][1] * DEG;
      zoom = 1;
      refresh();
    }
    function magnify(factor) {
      if (!Number.isFinite(factor) || factor <= 0) return;
      zoom = clamp(zoom * factor, .65, 2.6);
      refresh();
    }
    function move(dx, dy) {
      lon -= dx / radius;
      lat = clamp(lat + dy / radius, -89 * DEG, 89 * DEG);
      refresh();
    }
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0 || pointers.size >= 2) return;
      pointers.set(e.pointerId, e);
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      const before = pointers.get(e.pointerId);
      if (!before) return;
      pointers.set(e.pointerId, e);
      if (pointers.size === 1) move(e.clientX - before.clientX, e.clientY - before.clientY);
      else {
        const other = Array.from(pointers.values()).find(point => point !== e);
        const distance = point => Math.max(2, Math.hypot(point.clientX - other.clientX, point.clientY - other.clientY));
        magnify(distance(e) / distance(before));
      }
    });
    function release(e) {
      if (pointers.delete(e.pointerId)) refresh();
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(event, release);
    }
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      magnify(Math.exp(clamp(-e.deltaY * (e.deltaMode ? .035 : .0013), -.35, .35)));
    }, {passive: false});
    canvas.addEventListener('keydown', e => {
      switch (e.key) {
        case 'ArrowLeft': move(-24, 0); break;
        case 'ArrowRight': move(24, 0); break;
        case 'ArrowDown': move(0, 24); break;
        case 'ArrowUp': move(0, -24); break;
        case '+': case '=': magnify(1.15); break;
        case '-': magnify(1 / 1.15); break;
        case 'Home': home(); break;
        default: return;
      }
      e.preventDefault();
    });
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
    home();
    textures().then(pixels => {
      tex = pixels;
      refresh();
    }).catch(error => {
      state.error = 'textures';
      console.error('Globe textures could not be decoded', error);
    });
    return {
      view(value) {
        if (!Object.prototype.hasOwnProperty.call(cameras, value)) return;
        name = value;
        home();
      },
      update(value) { row = value || {}; state.time = String(row.t ?? 0); dirty = true; schedule(); },
      pause(value) { paused = !!value; lastFrame = 0; refresh(); },
      spin(value) { spinning = !!value; refresh(); },
      flows(value) { flows = !!value; refresh(); },
      zoom: magnify,
      home
    };
  };
})();
