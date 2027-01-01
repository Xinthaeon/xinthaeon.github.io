/* Climate States — a teaching experiment coupled to the distributed Lab.
   The two effective ocean layers and controller belong to this exhibit.
   The original AETERNUM experiments remain available separately, unmodified.
   Time in years, power in TW, heat in ZJ, global fluxes in W m⁻².
   Energy inputs: IGCC v2026.06.02 via Lab.inv (CC BY 4.0, see inventory
   provenance). Temperatures: C3S/ECMWF, Global Climate Highlights 2024.
   Illustrative assumptions and limits are explained in both page languages. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const lab = node ? require('./aeternum-v2/model.js') : root.Lab;
  const { W, U, K, defaults } = lab;
  const T0 = 15.10 - 0.72; // approximate ERA5 1991–2020 mean
  const heat = year => lab.inv.years.find(d => d.year === year && d.source === 'inventory').h;
  const N0 = (heat(2020) - heat(1991)) / (29 * K); // total heat, not ocean heat
  const sun = 1361 / 4, deepCapacity = 100, aux = 0.05;
  const clip = (x, low, high) => Math.min(high, Math.max(low, x));
  const ice = x => 1 / (1 + Math.exp((x + 20) / 2.5));
  const ice0 = ice(0);

  // IPCC TAR WG I, Table 6.2, first CO₂ expression and CH₄ overlap.
  // Illustrative reference concentrations. Hold N₂O fixed (ppb).
  function overlap(m) {
    const mn = m * 320;
    return 0.47 * Math.log1p(2.01e-5 * mn ** 0.75 + 5.31e-15 * m * mn ** 1.52);
  }
  function forcing(co2, ch4) {
    return 5.35 * Math.log(co2 / 380) + 0.036 * (Math.sqrt(ch4) - Math.sqrt(1780))
      - (overlap(ch4) - overlap(1780));
  }

  // At fixed device temperatures A and B2 scale linearly. Calibrate the
  // fractions with the public V2 device functions. B2 is a new emission
  // channel, so the background outgoing flux is never redirected again.
  const solar = lab.device({ ...defaults, route: 'A', shade: 0.01 });
  const emitter = lab.device({ ...defaults, route: 'B2', q: U, years: 1, emitter: 1 });
  const storage = lab.assess({ ...defaults, kind: 'chem', energy: 1, age: 0,
    discharge: 2 / U, release: 1 });
  const netPerTW = emitter.earth - aux;
  const returnYield = storage.absorbed;
  if (!(netPerTW > 0 && emitter.q === 1 && returnYield >= 0 && returnYield <= 1 &&
        Math.abs(solar.intercept / W - sun * 0.01) < 1e-9 && Math.abs(W * U - K) < 1e-9)) {
    throw new Error('Unsupported AETERNUM transfer interface');
  }

  // These are initial conditions, not historic estimates or pinned outcomes.
  const states = [
    [-40, 200, 500, 30], [-6, 200, 600, 31], [0, 420, 1900, 30],
    [3.5, 640, 2000, 29.9], [10, 1500, 3000, 29]
  ];
  function preset(i = 3) {
    if (!Number.isInteger(i) || !states[i - 1]) throw new RangeError('Unknown climate state');
    const [start, co2, ch4, albedo] = states[i - 1];
    return { start, co2, ch4, albedo, shade: 0, exportTW: 0, capacity: 8, exchange: 0.7,
      lunar: 100, charge: defaults.chargeMax, release: 0, target: 14.4, band: 0.3, auto: false };
  }

  const limits = {
    start: [-65, 25], co2: [180, 2000], ch4: [350, 3500], albedo: [25, 40],
    shade: [0, 5], exportTW: [0, 2000], capacity: [4, 24], exchange: [0, 2],
    lunar: [0, 1000], charge: [0, defaults.chargeMax], release: [0, 100], target: [-50, 35], band: [0.1, 5]
  };
  function run(input, years = 10000, steps = 4) {
    const p = { ...preset(), ...input };
    for (const [key, [low, high]] of Object.entries(limits)) {
      if (!(Number.isFinite(p[key]) && p[key] >= low && p[key] <= high)) throw new RangeError(key);
    }
    if (typeof p.auto !== 'boolean' || !Number.isInteger(years) || years < 0 || years > 10000 ||
        !Number.isInteger(steps) || steps < 4 || steps > 48 || steps % 4) throw new RangeError('Climate run');

    // Refining the climate integration must never change the frequency of a
    // storage dispatch. Power returned from each draw is level over a quarter.
    const dt = 1 / steps, unit = U / 4, survive = Math.exp(-defaults.loss / 4);
    const F = forcing(p.co2, p.ch4);
    function integrate(active) {
      const rows = [];
      const shadeCap = active ? p.shade : 0, exportCap = active ? p.exportTW : 0;
      let x = p.start, y = x * 0.1, stock = 0, quiet = 0;
      let energy = 0, received = 0, returned = 0, rejected = 0;
      const initial = K * (p.capacity * x + deepCapacity * y);
      // Reuse stage records so a ten-millennium integration does not generate
      // hundreds of thousands of short-lived objects on mobile browsers.
      const k1 = {}, k2 = {}, k3 = {}, k4 = {};
      function stage(out, x, y, returnTW) {
        const temp = T0 + x;
        const a = p.albedo / 100 + 0.24 * (ice(x) - ice0) - 0.0008 * clip(x, -7, 7);
        const incoming = sun * (1 - a);
        const olr = sun * 0.7 - N0 + 1.4 * x - F; // non-ice response assumption
        const deepFlux = p.exchange * (x - y);

        // Both actuators share one demand. Albedo and gases are external
        // settings on both tracks. Feedback cannot force warming on demand.
        const demand = incoming - olr + returnTW / W - deepFlux + 2 * (temp - p.target);
        const maxCooling = incoming * shadeCap / 100 + exportCap / W;
        const load = p.auto ? (maxCooling ? clip(demand / maxCooling, 0, 1) : 0) : 1;
        const shade = load * shadeCap, exportTW = load * exportCap;
        const solarTW = shade * solar.intercept;
        const sourceTW = exportTW / netPerTW;
        const lunarTW = sourceTW * emitter.ocean;
        const receivedTW = shade * solar.sun + lunarTW;
        const sw = incoming * (1 - shade / 100);
        const eei = sw - olr + (returnTW - exportTW) / W;
        out.a = a;
        out.olr = olr;
        out.deepFlux = deepFlux;
        out.limited = demand < -1e-9 || demand > maxCooling + 1e-9;
        out.shade = shade;
        out.exportTW = exportTW;
        out.solarTW = solarTW;
        out.sourceTW = sourceTW;
        out.lunarTW = lunarTW;
        out.receivedTW = receivedTW;
        out.available = Math.min(receivedTW, p.charge) * defaults.chargeEff;
        out.sw = sw;
        out.eei = eei;
        out.rate = (eei - deepFlux) / p.capacity;
      }
      for (let i = 0; i <= years * 4; i++) {
        // Loss and draw use only previously stored energy. The newly charged
        // stock is first available in the following quarter. Transit time omitted.
        const held = stock * survive;
        const drawn = Math.min(held, p.release * unit);
        const returnTW = drawn * returnYield / unit;
        stage(k1, x, y, returnTW);
        const { a, olr, deepFlux, limited, shade, exportTW, solarTW, sourceTW,
          lunarTW, receivedTW, sw, eei, rate } = k1;
        const temp = T0 + x;
        const within = Math.abs(temp - p.target) <= p.band;
        const calm = !limited && within && Math.abs(eei) <= 0.05 && Math.abs(rate) <= 0.01;
        if (!calm) quiet = 0;
        if (i % 4 === 0) {
          const t = i / 4;
          const ohc = K * (p.capacity * x + deepCapacity * y);
          if (![temp, eei, ohc, stock].every(Number.isFinite)) throw new Error('Nonfinite climate result');
          let status = active ? 'manual' : 'baseline';
          if (active && p.auto) {
            status = limited ? 'limited' : quiet >= 40 ? 'stable' : 'tracking';
            // Detect sustained, accelerating departure, not just an initial
            // temperature outside the target. This is a trajectory warning.
            if (!within && t >= 2 && (temp - p.target) * rate > 0 &&
                (rows[t - 2].temp - p.target) * Math.sign(rate) > p.band &&
                (rows[t - 1].temp - rows[t - 2].temp) * rate > 0 &&
                (temp - rows[t - 1].temp) * rate > 0 &&
                rows[t - 1].rate * rate > 0 && rows[t - 2].rate * rate > 0 &&
                Math.abs(rate) > Math.abs(rows[t - 1].rate) + 0.01 &&
                Math.abs(rows[t - 1].rate) > Math.abs(rows[t - 2].rate) + 0.01) status = 'unstable';
          }
          // Like all displayed fluxes, chargeTW is sampled at the time on
          // the clock. The stock below uses the entire quarter's integral.
          const chargeTW = Math.min(k1.available, (p.lunar - (held - drawn)) / unit);
          rows.push({ t, temp, eei, ohc, albedo: a * 100, co2: p.co2, ch4: p.ch4, shade,
            exportTW, storage: stock, returnTW, solarTW, receivedTW, lunarTW, status,
            rate, sw, olr, deepFlux, forcing: F, sourceTW, auxTW: sourceTW * aux,
            airTW: emitter.air * sourceTW, drawTW: drawn / unit, chargeTW,
            energy, received, returned, rejected, closure: ohc - initial - energy,
            lunarClosure: received - stock - returned - rejected });
        }
        if (i === years * 4) break;
        if (calm) quiet++;
        // Classical RK4: re-evaluate solar forcing and feedback at each
        // stage. Integrate the flux and receiver ledgers at the same nodes.
        let arrivals = 0, available = 0;
        const h = dt / 2, j = h / deepCapacity;
        for (let n = 0; n < steps / 4; n++) {
          if (n) stage(k1, x, y, returnTW);
          stage(k2, x + h * k1.rate, y + j * k1.deepFlux, returnTW);
          stage(k3, x + h * k2.rate, y + j * k2.deepFlux, returnTW);
          stage(k4, x + dt * k3.rate, y + 2 * j * k3.deepFlux, returnTW);
          x += dt / 6 * (k1.rate + 2 * (k2.rate + k3.rate) + k4.rate);
          y += dt / (6 * deepCapacity) * (k1.deepFlux + 2 * (k2.deepFlux + k3.deepFlux) + k4.deepFlux);
          energy += K * dt / 6 * (k1.eei + 2 * (k2.eei + k3.eei) + k4.eei);
          arrivals += U * dt / 6 * (k1.receivedTW + 2 * (k2.receivedTW + k3.receivedTW) + k4.receivedTW);
          available += U * dt / 6 * (k1.available + 2 * (k2.available + k3.available) + k4.available);
        }
        const charged = Math.min(p.lunar - (held - drawn), available);
        received += arrivals;
        returned += returnTW * unit;
        rejected += stock - held + drawn * (1 - returnYield) + (arrivals - charged);
        stock = held - drawn + charged;
      }
      return rows;
    }
    return { control: integrate(true), baseline: integrate(false) };
  }

  const api = Object.freeze({ preset, run, forcing, T0, N0 });
  root.ClimateModel = api;
  if (node) module.exports = api;
})(globalThis);
