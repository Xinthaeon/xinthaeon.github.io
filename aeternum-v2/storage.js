/* AETERNUM V2. Single lunar batch. See science/STORAGE.md for boundaries. */
(function (root) {
  'use strict';
  const YEAR = 365.25 * 86400;
  const SIGMA = 5.670374419e-8;
  const EPSILON = 0.90;
  const CP = 900;       // J/(kg K), illustrative constant
  const ROCK_K = 900;
  const REACTION_K = 773;
  const GROSS_J_KG = 1.35e6 * 0.77;  // CaO and H2O combined
  const NET_HEAT = 0.60;             // steam provision from reaction heat

  // Integrated Carnot factor on cooling an isothermal mass to the sink.
  // x = (T - sink) / sink. Avoid catastrophic cancellation near equilibrium.
  function finiteBodyFactor(x) {
    if (x < 1e-4) return x * (0.5 - x * (1/3 - x * (0.25 - x/5)));
    return 1 - Math.log1p(x) / x;
  }

  function assess({kind='rock', energy=0, age=0, loss=0.002, sink=250,
                   eff=0.5, returnEff=0.24, discharge=10, release=1}={}) {
    if (kind !== 'rock' && kind !== 'chem') throw RangeError('Unknown storage medium');
    const rock = kind === 'rock';
    for (const [name, n] of Object.entries({energy, age, loss, sink, eff, returnEff,
                                         discharge, release})) {
      if (!Number.isFinite(n) || n < 0) throw RangeError('Invalid '+name);
    }
    if (sink <= 0 || (rock && sink >= ROCK_K)) throw RangeError('Incompatible sink temperature');
    if (eff > 1 || returnEff > 1) throw RangeError('Efficiency must be in [0,1]');

    const capacity = rock ? CP * (ROCK_K - sink) : GROSS_J_KG;
    const mass = energy * 1e21 / capacity;
    const survival = Math.exp(-loss * age);
    const remaining = energy * survival;
    const delta = (ROCK_K - sink) * survival;
    const temp = !remaining ? sink : (rock ? sink + delta : REACTION_K);
    const usableHeat = rock ? remaining : remaining * NET_HEAT;
    const quality = rock ? finiteBodyFactor(delta / sink) : Math.max(0, 1-sink/REACTION_K);
    const exergy = usableHeat * quality;
    const work = eff * exergy;

    // Withdraw a fraction of identical modules over the release window.
    // No leakage during that window. Return and lunar use are alternatives.
    const withdrawn = Math.min(remaining, discharge * (YEAR / 1e9) * release);
    const delivered = remaining ? work * (withdrawn / remaining) : 0;
    const absorbed = returnEff * delivered;
    const rejectedW = release ? (withdrawn-delivered) * 1e21 / (YEAR * release) : 0;
    const radiator = rejectedW / (EPSILON * SIGMA * sink**4);
    const areaUA = rock ? mass * CP * loss / YEAR : 0;
    const life = 0; // No validated positive hold time for this lunar configuration.
    const result = {remaining, work, absorbed, mass, temp, radiator, exergy, delivered,
                    usableHeat, areaUA, life, withinLife:age<=life, days:age*365.25};
    if (Object.values(result).some(n => typeof n === 'number' && !Number.isFinite(n))) {
      throw RangeError('Storage calculation exceeds floating-point range');
    }
    return result;
  }

  root.StorageLab = Object.freeze({assess});
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StorageLab;
})(globalThis);
