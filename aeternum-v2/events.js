// One source per call, with a dedicated inlet, store and draw quota. Times in
// years, inventories in ZJ, continuous rates in ZJ/year, loss in inverse years.
(function (root) {
  'use strict';

  function valid(key, x, high = Number.MAX_VALUE) {
    if (!(typeof x === 'number' && x >= 0 && x <= high)) throw new RangeError(key);
    return x;
  }

  // For an interval with constant admission c and withdrawal d, integrate
  // dE/dt = u - loss*E with u = c-d. The second, analytic integral measures
  // leakage directly. Use its series near zero to retain very small losses.
  // Compensate cumulative additions at event boundaries. Read-only samples
  // inside an interval never change these corrections.
  function add(before, key, increment, error) {
    if (!error || !increment) return before[key]+increment;
    const y = increment-error[key], total = before[key]+y;
    error[key] = (total-before[key])-y;
    return total;
  }

  function at(seg, dt, loss, error) {
    const {before, rate, c, d, held} = seg;
    if (dt <= 0) return before;
    const e = before.stored, u = c-d, z = loss*dt;
    const f = -Math.expm1(-z);
    const phi = z === 0 ? 1 : f/z;
    const tail = z < .0001 ? z*(.5+z*(-1/6+z*(1/24-z/120))) : 1-phi;
    let stored = held ? e : Math.max(0,e*Math.exp(-z)+u*dt*phi);
    if (error) {
      if (!held && z < .1 && stored > e/2)
        stored = add(before,'stored',(u-loss*e)*dt*phi,error);
      else error.stored=0;
    }
    const leaked = held ? loss*e*dt : Math.max(0,e*f+u*dt*tail);
    return {
      arrived:add(before,'arrived',rate*dt,error),
      charged:add(before,'charged',c*dt,error),
      drawn:add(before,'drawn',d*dt,error),
      rejected:add(before,'rejected',(rate-c)*dt,error),
      stored, leak:add(before,'leak',leaked,error)
    };
  }

  function trace(config, times) {
    const {feeds=[], delay=0, returnDelay=0, capacity=Infinity, chargeMax=Infinity,
      chargeEff=1, loss=0, drawStart=0, drawEnd=Infinity, drawMax=0,
      returnEff=1, refuse=false} = config;
    for (const [key,x] of Object.entries({delay,returnDelay,loss,drawMax})) valid(key,x);
    for (const [key,x] of Object.entries({capacity,chargeMax,drawStart,drawEnd})) valid(key,x,Infinity);
    valid('chargeEff',chargeEff,1);
    valid('returnEff',returnEff,1);
    for (let i=0; i<times.length; ++i) {
      valid('t',times[i]);
      if (i && times[i]<times[i-1]) throw new RangeError('times must be sorted');
    }
    if (!times.length) return [];

    // Work on the launch clock s. The same source interval arrives at the
    // receiver at s+delay. The receiver's draw window is given in local time.
    // Solve once at physical discontinuities, never at sampling boundaries.
    const horizon = times[times.length-1];
    const open = Math.max(0,drawStart-delay), shut = Math.max(0,drawEnd-delay);
    const edges = [{time:0,delta:0,count:0},{time:horizon,delta:0,count:0}];
    for (const time of [open,shut])
      if (time > 0 && time < horizon) edges.push({time,delta:0,count:0});
    for (const {start,end,rate} of feeds) {
      valid('start',start); valid('end',end,Infinity); valid('rate',rate);
      if (end < start) throw new RangeError('feed interval');
      if (!rate || start >= horizon || start === end) continue;
      edges.push({time:start,delta:rate,count:1});
      if (end <= horizon) edges.push({time:end,delta:-rate,count:-1});
    }
    edges.sort((a,b)=>a.time-b.time);
    const segments = [];
    let state = {arrived:0,charged:0,drawn:0,rejected:0,stored:0,leak:0};
    const error = {...state};
    let sum=0, correction=0, active=0;
    for (let i=0; i<edges.length;) {
      const a = edges[i].time;
      do {
        // Compensated summation retains a small overlapping feed after a
        // large one stops. Clear the rate completely when no feed is active.
        const {delta,count} = edges[i++];
        active += count;
        const next = sum+delta;
        correction += Math.abs(sum)>=Math.abs(delta) ? (sum-next)+delta : (delta-next)+sum;
        sum=next;
        if (!active) sum=correction=0;
      } while (i<edges.length && edges[i].time === a);
      if (i === edges.length) break;
      const b = edges[i].time, rate = Math.max(0,sum+correction);
      const offered = refuse || !capacity ? 0 : Math.min(rate,chargeMax)*chargeEff;
      const request = a >= open && a < shut ? drawMax : 0;
      const e = state.stored, u = offered-request, slope = u-loss*e;
      // Monotone evolution allows at most one bound hit on [a,b). The
      // equilibrium E=u/loss is reached only asymptotically.
      let bound;
      if (u < 0) bound = 0;
      else if (capacity !== Infinity && u >= loss*capacity && slope >= 0) bound = capacity;
      let hit = Infinity;
      if (bound === e) hit=0;
      else if (bound !== undefined && slope !== 0 && u !== loss*bound) {
        const linearTime = (bound-e)/(u-loss*bound);
        const z = loss*linearTime;
        hit = z === 0 ? linearTime : Math.log1p(z)/loss;
      }
      // Keep the hit offset relative to a. A short, high-power draw at year
      // 100 can lose significant digits in (a+hit)-a.
      function append(offset,dt,c,d,held) {
        if (dt <= 0) return;
        const seg = {start:a,offset,before:state,rate,c,d,held};
        segments.push(seg);
        state=at(seg,dt,loss,error);
      }
      append(0,Math.min(hit,b-a),offered,request,false);
      if (hit <= b-a) {
        state.stored = bound;
        error.stored=0;
        // A full store admits replacement for withdrawal and leakage only.
        // An empty store cannot advance energy from a later instant.
        if (bound === 0) append(hit,b-a-hit,offered,offered,true);
        else append(hit,b-a-hit,Math.min(offered,request+loss*capacity),request,true);
      } else if (state.stored > capacity) state.stored=capacity; // roundoff at equilibrium
    }
    segments.push({start:horizon,offset:0,before:state});

    // Three monotone cursors evaluate launch, arrival and return. Cost is
    // O(F log F + T) for F feeds and T requested observations.
    function cursor() {
      let j=0;
      return function(s) {
        while (j+1<segments.length && s-segments[j+1].start>=segments[j+1].offset) ++j;
        const seg=segments[j];
        return at(seg,s-seg.start-seg.offset,loss);
      };
    }
    const launch=cursor(), receive=cursor(), deliver=cursor();
    return Array.from(times,t=>{
      const sent = launch(t).arrived;
      const {arrived,charged,drawn,stored,leak,rejected} = receive(t-delay);
      const reached = deliver(t-delay-returnDelay).drawn;
      return {t,sent,flight:Math.max(0,sent-arrived),arrived,
        stored:Math.min(capacity,stored),leak,rejected,drawn,
        returnFlight:Math.max(0,drawn-reached)*returnEff,absorbed:reached*returnEff,
        waste:drawn*(1-returnEff),charged};
    });
  }

  const api = Object.freeze({trace});
  root.Transit = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
