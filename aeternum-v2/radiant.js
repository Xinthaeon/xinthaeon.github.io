/* B2 · conditional diffuse infrared experiment. See science/B2.md for boundaries.
   TW for every power, kelvin for temperatures, m² for areas, W/K for entropy rate. */
(function (root) {
  'use strict';
  const sigma = 5.670374419e-8;
  const disc = (1737.4 / (384400 - 6371)) ** 2;
  const stopped = Object.freeze({
    q:0, earth:0, captured:0, work:0, external:0, space:0, area:0, sourceArea:0,
    entropy:0, back:0, ideal:0, geo:0, valid:0, diverted:0, breakEven:0
  });

  function step({q=0, hot=300, receiver=275, sink=250, aperture=1, aux=0,
                 redirect=false, trans=0.8, refuse=false} = {}) {
    if (![q,hot,receiver,sink,aperture,aux,trans].every(Number.isFinite) ||
        q < 0 || aux < 0 || aperture < 0 || aperture > 1 || trans < 0 || trans > 1 ||
        sink <= 0 || receiver < sink || hot < receiver) return {...stopped};

    // q is source emission for a new channel, or existing outgoing radiation
    // already above the atmosphere for the unchanged-boundary control.
    const geo = disc * aperture;
    const outgoing = redirect ? q : q * trans;
    const incoming = outgoing * geo;
    const back = incoming * (receiver / hot) ** 4;
    const captured = incoming - back;
    const bypass = redirect ? 0 : outgoing * (1 - geo);
    const earth = redirect ? 0 : outgoing - back;
    const diverted = redirect ? captured : 0;
    const ideal = q * (1 - sink / hot); // V1 comparison only
    const breakEven = captured * (1 - sink / receiver);
    const work = refuse ? 0 : breakEven;
    const cold = captured - work; // any refused work is dissipated here
    const space = bypass + cold;
    const sourceArea = q * 1e12 / (sigma * hot ** 4);
    const area = cold * 1e12 / (sigma * sink ** 4);

    // Full black modes, cold and bypass radiation escape to empty space.
    // Redirect excludes the already operating terrestrial emitter.
    const lift = (hot - receiver) / (receiver * hot);
    const dump = (breakEven - work) / sink;
    const entropy = 1e12 * (redirect
      ? (4/3) * (incoming * lift + dump)
      : bypass / (3 * hot) + captured * lift + dump + cold / (3 * sink));
    // No measured support load. Keep the unused external allowance outside
    // the energy balance and report the break-even support power instead.
    const result = {q, earth, captured, work, external:0, space, area, sourceArea,
                    entropy, back, ideal, geo, valid:1, diverted, breakEven};
    return Object.values(result).every(Number.isFinite) ? result : {...stopped};
  }

  const api = Object.freeze({step});
  root.Radiant = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
