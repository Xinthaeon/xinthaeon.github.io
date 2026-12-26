/* Shared time and value scales for the active run and its pinned comparison. */
(function () {
  'use strict';
  const charts = new WeakMap();
  const firstYear = 2025;
  const clamp = (x, max) => Math.max(0, Math.min(x, max));

  function ticks(run, compare, value) {
    let low = 0, high = 0;
    for (const series of [run, compare]) {
      if (!series) continue;
      for (const row of series.rows) {
        if (row.t > run.horizon) break;
        const v = value(row);
        low = Math.min(low, v);
        high = Math.max(high, v);
      }
    }
    // Avoid enlarging roundoff in a balanced run into a visible signal.
    const rough = (high - low || 1) / 3.6;
    const power = Math.floor(Math.log10(rough));
    const unit = 10 ** power;
    const multiple = [1, 2, 2.5, 5, 10].find(m => m * unit >= rough);
    const step = unit * multiple;
    const decimals = Math.max(0, (multiple === 2.5 ? 1 : 0) - power);
    const labels = [];
    for (let i = Math.floor(low / step); i <= Math.ceil(high / step); i++) {
      const v = i * step;
      labels.push({v, text: String(+v.toFixed(decimals)).replace('-', '−')});
    }
    if (labels.length === 1) labels.push({v: 1, text: '1'});
    return labels;
  }

  // Cache the static layer so playback only needs a moving cursor.
  function build(canvas, run, compare, metric, w, h) {
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const c = layer.getContext('2d');
    c.setTransform(layer.width / w, 0, 0, layer.height / h, 0, 0);
    c.font = '10px "Segoe UI", sans-serif';
    c.textBaseline = 'middle';
    const k = metric === 'shade' ? 100 : 1;
    const value = row => Math.abs(row[metric]) < 1e-10 ? 0 : row[metric] * k;
    const labels = ticks(run, compare, value);
    const left = Math.ceil(Math.max(22, ...labels.map(l => c.measureText(l.text).width))) + 8;
    const right = w - 16, top = 8, bottom = h - 22;
    const low = labels[0].v, high = labels[labels.length - 1].v;
    const x = t => left + (right - left) * t / run.horizon;
    const y = v => bottom - (bottom - top) * (v - low) / (high - low);
    c.textAlign = 'right';
    c.lineWidth = 1;
    for (const label of labels) {
      const py = y(label.v);
      c.fillStyle = label.v ? '#879da9' : '#b4cbd5';
      c.fillText(label.text, left - 8, py);
      c.strokeStyle = label.v ? 'rgba(172,212,230,.10)' : 'rgba(175,222,236,.37)';
      c.beginPath();
      c.moveTo(left, py);
      c.lineTo(right, py);
      c.stroke();
    }
    c.textAlign = 'center';
    c.fillStyle = '#91a7b4';
    const intervals = Math.max(1, Math.min(8, Math.floor((right - left) / 76)));
    for (let i = 0; i <= intervals; i++) {
      const year = Math.round(run.horizon * i / intervals);
      c.fillText(String(firstYear + year), x(year), h - 7);
    }

    function curve(series, pinned) {
      const rows = series.rows;
      c.beginPath();
      c.moveTo(x(rows[0].t), y(value(rows[0])));
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (row.t > run.horizon) break;
        c.lineTo(x(row.t), y(value(row)));
      }
      if (pinned) {
        c.setLineDash([4, 4]);
        c.lineWidth = 1.2;
        c.strokeStyle = 'rgba(227,199,151,.85)';
        c.stroke();
      } else {
        c.lineWidth = 1.65;
        c.strokeStyle = '#72e6f5';
        c.stroke();
        const gradient = c.createLinearGradient(0, top, 0, bottom);
        gradient.addColorStop(0, 'rgba(86,216,235,.18)');
        gradient.addColorStop(1, 'rgba(86,216,235,.015)');
        c.fillStyle = gradient;
        c.lineTo(right, bottom);
        c.lineTo(left, bottom);
        c.closePath();
        c.fill();
      }
    }
    c.lineJoin = 'round';
    curve(run, false);
    if (compare) curve(compare, true);
    return {layer, run, compare, metric, w, h, left, right, top, bottom, x, y, value};
  }

  window.drawChart = function (canvas, run, compare, metric, t, lang) {
    // Numeric labels and Gregorian years are shared across both languages.
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w < 90 || h < 50) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(w * dpr), height = Math.round(h * dpr);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    let chart = charts.get(canvas);
    if (!chart || chart.run !== run || chart.compare !== compare || chart.metric !== metric ||
        chart.w !== w || chart.h !== h || chart.layer.width !== width || chart.layer.height !== height) {
      chart = build(canvas, run, compare, metric, w, h);
      charts.set(canvas, chart);
    }
    const c = canvas.getContext('2d');
    c.setTransform(width / w, 0, 0, height / h, 0, 0);
    c.clearRect(0, 0, w, h);
    c.drawImage(chart.layer, 0, 0, w, h);
    t = clamp(t, run.horizon);
    const rows = run.rows;
    const index = (rows.length - 1) * t / run.horizon;
    const a = chart.value(rows[Math.floor(index)]), b = chart.value(rows[Math.ceil(index)]);
    const px = chart.x(t), py = chart.y(a + (b - a) * (index - Math.floor(index)));
    c.strokeStyle = 'rgba(244,252,255,.75)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(px, chart.top);
    c.lineTo(px, chart.bottom);
    c.stroke();
    c.beginPath();
    c.arc(px, py, 3.3, 0, Math.PI * 2);
    c.fillStyle = '#f5feff';
    c.fill();
    c.strokeStyle = '#159fae';
    c.lineWidth = 1.4;
    c.stroke();
  };

  window.chartTime = function (canvas, run, clientX) {
    const chart = charts.get(canvas);
    const box = canvas.getBoundingClientRect();
    if (!chart || !box.width) return 0;
    const px = (clientX - box.left) * chart.w / box.width;
    return clamp((px - chart.left) / (chart.right - chart.left), 1) * run.horizon;
  };
})();
