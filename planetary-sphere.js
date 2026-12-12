(() => {
  const svg = document.getElementById('planetary-sphere');
  if (!svg) return;
  const hero = svg.closest('.planetary-hero');
  if (!hero) return;
  const toggle = hero.querySelector('.planet-toggle');
  const subsystems = hero.querySelector('.planet-subsystems');
  const airSvg = document.getElementById('atmosphere-system');
  const oceanSvg = document.getElementById('ocean-system');
  const exchangeSvg = document.getElementById('energy-exchange');
  if (!toggle || !subsystems || !airSvg || !oceanSvg || !exchangeSvg) return;
  const ns = 'http://www.w3.org/2000/svg';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const radius = 210, cx = 300, cy = 300;
  const rad = Math.PI / 180, tilt = 0.28;
  const paths = [];
  const motion = document.querySelector(".scene-motion");
  const separate = document.querySelector(".scene-layers");
  let paused = false;
  const still = () => paused || reduced.matches;

  function element(name, attrs, parent = svg) {
    const node = document.createElementNS(ns, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.appendChild(node);
    return node;
  }
  const oceanColor = 'url(#earth-water)', landColor = 'url(#earth-continent)';
  // The latitude ticks intersect the limb of this tilted orthographic view.
  const latitudeScale = element('g', { class: 'planet-latitude-scale' });
  const latitudeMarks = [];
  for (let latitude = -70; latitude <= 70; latitude += 5) {
    const y = -Math.sin(latitude * rad) / Math.cos(tilt);
    const x = Math.sqrt(1 - y * y);
    const major = latitude % 30 === 0;
    const length = major ? 8 : (latitude % 10 === 0 ? 5 : 2.5);
    const tickRadius = radius + 5;
    element('line', { x1: cx + x * tickRadius, y1: cy + y * tickRadius,
      x2: cx + x * (tickRadius + length), y2: cy + y * (tickRadius + length),
      stroke: major ? '#506e86' : '#9ab0c1', 'stroke-width': major ? 1 : 0.8 }, latitudeScale);
    if (latitude === -30 || latitude === 0 || latitude === 30) {
      const node = element('text', { x: cx + x * (tickRadius + length + 4),
        y: cy + y * (tickRadius + length + 4) + 3, class: 'planet-latitude' }, latitudeScale);
      latitudeMarks.push({node, x: Number(node.getAttribute('x'))+14, y:Number(node.getAttribute('y'))});
      node.textContent = Math.abs(latitude) + '°' + (latitude < 0 ? 'S' : latitude > 0 ? 'N' : '');
    }
  }
  element('circle', { cx, cy, r: radius, fill: oceanColor });
  const coastLayer = element('g', {
    class: 'planet-coast', stroke: '#526d82', 'stroke-width': 0.65,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round'
  });
  const geometryLayer = element('g', { class: 'planet-geometry', fill: 'none' });
  element('circle', { cx, cy, r: radius, fill: 'url(#earth-limb-light)' }, geometryLayer);
  const lifeLayer = element('g', { class: 'planet-life' });
  function samples(fn, count = 100) {
    return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
  }
  function project(lon, lat, rotation) {
    const a = (lon + rotation) * rad, b = lat * rad;
    const x = Math.cos(b) * Math.sin(a), y = Math.sin(b), z = Math.cos(b) * Math.cos(a);
    return [cx + radius * x, cy - radius * (y * Math.cos(tilt) - z * Math.sin(tilt)),
      y * Math.sin(tilt) + z * Math.cos(tilt)];
  }
  function drawSurface(points, rotation) {
    let d = '', previousPoint = null;
    for (const [lon, lat] of points) {
      const point = project(lon, lat, rotation);
      const visible = point[2] > 0, wasVisible = previousPoint && previousPoint[2] > 0;
      if (previousPoint && visible !== Boolean(wasVisible)) {
        const t = previousPoint[2] / (previousPoint[2] - point[2]);
        const x = previousPoint[0] + (point[0] - previousPoint[0]) * t;
        const y = previousPoint[1] + (point[1] - previousPoint[1]) * t;
        d += `${visible ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      if (visible) d += `${previousPoint ? 'L' : 'M'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`;
      previousPoint = point;
    }
    return d;
  }
  // Original generalized coastline rings, in longitude/latitude degrees.
  // Rings follow the shore with land on the right, including around the South Pole.
  const shorelines = {
    "North America": `-168,66 -164,69 -157,71 -150,71 -141,69 -136,69 -130,70 -125,69 -120,70 -114,69 -110,68
      -108,70 -101,68 -97,68 -96,70 -94,69 -93,65 -90,65 -90,68 -86,68 -83,70 -82,68 -85,65
      -90,63 -94,61 -94,59 -92,57 -89,57 -87,56 -84,55 -82,55 -82,53 -81,52 -79,52 -79,55 -77,56
      -77,58 -78,60 -76,62 -73,62 -71,61 -70,58 -67,59 -64,61 -63,59 -62,57 -60,55 -57,54 -57,52
      -60,51 -64,50 -67,49 -69,48 -65,49 -64,48 -65,46 -64,45 -61,46 -60,46 -62,45 -65,44 -67,45
      -70,44 -71,43 -70,42 -72,41 -74,41 -74,39 -75,39 -75,38 -76,38 -76,37 -75,35 -77,34 -79,33
      -81,31 -81.5,29.5 -80.5,27 -80.5,25 -81.5,25.3 -82.8,27.8 -82.6,29 -84.5,30 -87,30.4 -89,30
      -89.2,29 -91,29.4 -94,29.6 -96,28.3 -97.4,26 -97.8,23 -96.5,20 -95,18.5 -92,18.5 -90.5,20
      -90.3,21.1 -87,21.6 -87.4,19.4 -88.2,18.5 -88.4,16 -86,16 -84,15.8 -83.2,15 -83.5,12
      -82.5,9.5 -81.4,8.8 -80,9.2 -79,9.5 -77.4,8.6 -77.8,8.1 -79,8.4 -80,7.5 -81,7.8 -82.4,8.3
      -83.6,8.4 -84.3,9.7 -85.7,10 -85.8,11 -87.6,13 -90.2,13.8 -92.3,14.6 -94,16.2 -96,15.7
      -99,16.6 -102,18 -104.6,19.3 -106,21.5 -108,24.3 -110.8,27.5 -113.1,29 -114.8,31.9
      -114.5,29.8 -112.8,27.2 -111,25 -110,23 -111.5,24.1 -113,26 -114,27.7 -115,28 -115.5,30
      -117,32.5 -119.8,34.4 -121,35 -122.5,37.5 -123.8,39 -124.4,40.4 -124.4,43 -124,46
      -124.7,48.4 -123,48.2 -124.7,50 -127.5,51.5 -129,53 -130.8,54.5 -132.8,55.8 -135,58.4
      -137,58.7 -140,60 -145,60 -148,61 -149,60 -151,59.3 -153,59 -152,60.6 -154.7,59.4
      -156.5,58.3 -159.5,56.8 -162,55.4 -164.5,54.6 -162.1,56.4 -159,58 -157,58.8 -159,59
      -161.5,58.8 -162,60.3 -165.5,60.4 -166,61.8 -164.5,63 -161.5,63.8 -164.5,64.7 -166,64.5
      -168,65.6`,
    "South America": `-77.4,8.6 -76.8,8.2 -76.2,9.3 -75.5,10.7 -73.6,11.4 -71.7,12.4 -71.2,11.4 -71.6,10 -71,9.3
      -70.9,11.1 -69.7,11.6 -67.2,10.5 -64.5,10.5 -62.3,10.9 -62.6,9.9 -60.5,8.6 -58.4,7.3
      -56,5.8 -53,5.4 -51.2,4.2 -50.1,1.7 -51.3,0.1 -49.3,-0.3 -48.5,-1.3 -46.2,-0.9 -44.4,-2.4
      -42,-2.8 -40,-2.8 -38.5,-3.8 -36.5,-5 -35.2,-5.5 -34.8,-7.8 -35.4,-9 -37.5,-11.5
      -38.9,-13.2 -39.2,-16.5 -39.8,-18.5 -40.2,-20 -41.1,-21.8 -41,-22.2 -43.2,-23 -44.5,-23.4
      -45.5,-23.6 -47.4,-24.6 -48.6,-26 -48.5,-28.3 -49.8,-29.8 -50.6,-31.3 -52.5,-33.1
      -53.4,-33.8 -54.6,-34.9 -56.2,-34.9 -58.4,-34.2 -57,-35.2 -56.7,-36.3 -57.5,-38 -59,-38.8
      -62.1,-39 -62,-41 -64.7,-41.1 -65,-42.5 -64,-42.7 -65,-43.5 -65.6,-45 -67.6,-46 -66.7,-47.7
      -65.8,-48 -67.7,-49.8 -69.1,-51.4 -68.5,-52.5 -67,-54.8 -69.8,-55 -71.5,-54.5 -73,-53.4
      -74.7,-52.8 -74.4,-50.4 -75.6,-48.6 -74.1,-46.6 -74.8,-45.1 -72.9,-43 -73.5,-41.8
      -73.7,-39.9 -73.2,-38.4 -73.7,-37.3 -72.1,-34.2 -71.5,-33 -71.4,-30 -70.6,-27 -70.5,-24
      -70.2,-21 -70.4,-18.3 -72.5,-16.6 -75.4,-15 -76.3,-13.8 -77.4,-11.4 -78.5,-9.1 -80.1,-6.8
      -81.1,-6 -81.2,-4.3 -80,-3.3 -79.7,-2.6 -81,-2.2 -80.6,-1 -80,0.7 -78.9,1.7 -78.5,2.6
      -77.3,4 -77.4,5.5 -77.5,7.1`,
    "Africa": `-5.5,35.9 -3,35.2 0,35.8 3,36.8 6.5,37 9.6,37.2 11,37 10.3,35.8 11.1,35.1 10.1,33.8
      11.5,33.2 13,32.8 15.6,31.4 17.2,30.8 19.7,30.4 20.1,32.2 22,32.9 24,32.1 26,31.5 28.6,30.9
      30.4,31.4 32,31.3 32.5,30 33.7,27.8 35,25.3 36.9,22.7 37.3,20.3 38.8,18 39.6,15.5 41.7,13.7
      43.4,12.6 43,11.4 44.5,10.5 46,10.9 48.5,11.1 51.2,12 51.1,10.4 50.2,8.5 49.1,6.6 47.2,4.5
      45.3,2.2 43.3,0.2 41.3,-1.6 40,-3.5 39.3,-6.5 39.5,-8.1 40.5,-10.5 40.6,-13.4 40.4,-15.3
      39,-16.8 37.1,-17.8 35.5,-18.8 34.7,-19.7 35.3,-22.2 35.4,-23.7 34.8,-24.9 32.9,-25.8
      32.9,-27.8 31.3,-29.8 29.3,-31.7 27.2,-33.5 25.6,-34 23.3,-34.1 20,-34.8 18.5,-34.4
      17.9,-32.5 16.5,-29.1 15,-27 14.4,-24 14.5,-22.5 13,-20 12,-18.3 11.7,-16 12.6,-13.2
      13.6,-12.2 13.8,-10.3 13,-8.7 12.9,-6 11.4,-4 9.5,-2.4 8.8,-0.6 9.6,1.1 9.8,3.4 9.1,4.1
      8.2,4.5 7.1,4.3 6,4.3 5.2,5.3 4.5,6.3 2.8,6.4 0,5.6 -2.1,4.8 -4.8,5.1 -7.6,4.4 -9.7,5.7
      -11.6,7.1 -13.4,8.4 -13.8,9.8 -15.8,11.6 -16.8,13.5 -17.5,14.7 -16.4,16.1 -16.1,18 -16.5,20
      -17,21 -16.4,22.3 -15.8,23.7 -14.6,25.2 -13.4,26.6 -12.9,27.9 -11,28.6 -10,30.1 -9.8,31.4
      -9.3,32.6 -7.6,33.7 -6.3,35.2`,
    "Eurasia": `-5.5,36 -8.9,37 -9.5,38.7 -9.1,40 -8.7,42.2 -9.2,43 -7.9,43.7 -4,43.4 -1.6,43.4 -1.2,45.5
      -1.1,46.4 -2,47.1 -4.7,48 -4.7,48.6 -2,48.7 -1.9,49.7 0.2,49.4 1.6,50.1 1.7,50.9 3.3,51.4
      4.3,52.1 5.1,53.4 7.5,53.5 8.6,54 8.1,55.4 9.5,57.1 10.5,57.7 10.7,56.3 9.9,55 10.9,54.2
      13.2,54.4 14.7,53.9 18.3,54.8 19.8,54.5 20.9,55.3 21,56.8 22.5,57.7 24.4,57.1 24.4,58.4
      23.5,59.2 27.9,59.8 30,60 28.4,60.5 25,60.1 22.4,60.4 21.4,61.7 21,63.5 23.6,64.9 25.5,65.7
      24,65.8 22,65.5 21.1,64.7 20.3,63.8 18.3,63.1 17.1,61.8 17.6,60.5 18.9,59.6 17,58.6
      16.6,57.2 15.7,56.1 14.1,55.4 12.5,56.1 11.2,58.6 10.6,59.3 9.8,59 7.5,58 5.5,58.7 5,60.3
      5.4,61.7 7,62.6 9.5,63.6 11.2,64.2 12.3,65.5 13.8,66.6 15.5,67.7 14.9,68.3 17,68.5
      18.1,69.4 20.5,70.1 22.2,70.8 25.8,71.1 28,70.6 30,70.1 31.6,69.7 33.3,69.3 36.4,69
      39.8,68.2 41.2,67 39,66.4 35,66.6 33.3,66.6 34.8,65 37,64.2 38,64.8 40.4,64.6 41.4,65.5
      43.8,66.3 44.3,68.2 46,67.7 47.8,67.9 50.3,68.5 53.5,68.7 56,68.6 59,68.3 61,69.8 65,69.3
      68.2,69 67,71 68.3,73 70.4,73.4 72,72.4 72.8,69 73.5,67.5 74.7,69 74.4,71.8 76,72.2
      78.5,71.2 80.5,72.5 83.5,71.6 80.7,73.3 85,74.3 90.8,75.4 96.5,76 100.8,76.5 104,77.7
      108,76.4 112.7,75.7 113.5,73.9 110,73.3 108.5,72.5 113,72.3 119.5,73.1 123,73.1 126.2,73.7
      129.5,72.8 132,71.7 136.2,71.6 139.5,72.2 141,72.7 145,72.5 150,71.7 153.8,70.9 159.4,70.8
      161.7,69.5 167,69 170.5,69.4 175,69.8 -178.8,68.8 -174.5,67.3 -170,66.3 -169.8,65.6
      -172.5,64.5 -175.8,64.7 -178.8,66 177.2,64.8 179.3,63.3 174,61.7 171.3,60.2 169.3,60.5
      165,59.8 162.2,57.8 163.2,56.8 162.1,55.2 160,53.1 157,51 156,52.4 155.6,55.3 156.7,57.3
      158,59 160,60.6 163.8,62.6 160,61.4 155.5,59.3 151.5,59.5 148.5,59.4 144.7,59.4 141.6,58.7
      138.2,56.3 135.2,54.6 136,53.8 139.1,54.2 141.3,53.2 140.2,50.8 140.5,49.2 139.3,47 137,45
      134.7,43.4 131.9,43 130.8,42.5 129.6,41.8 129.3,40.6 127.5,39.5 129.4,37.7 129.4,36
      128.3,34.8 126.4,34.4 126.6,36.3 126,37.6 125,38.9 125.3,39.7 124.1,39.8 122.2,39.3
      121.2,38.7 121.6,40.1 120.5,40.5 119.1,39.1 117.8,39.1 118,38 119.3,37.1 120.2,37.8
      122.6,37.4 122.3,36.8 120.2,35.9 119.3,35 120.7,32.5 121.8,31.4 121.6,30.9 120.2,30.3
      121.8,29.9 121.5,28.4 120.4,27.3 119.3,26.1 118.5,24.9 117.1,23.6 114.6,22.6 113.6,22.2
      112.6,21.8 110.5,21.3 110.3,20.1 109.8,20.3 109.7,21.5 108.1,21.6 106.7,20.8 105.9,19.4
      106.5,17.7 108.3,16.1 109.4,13 109.1,11.4 107.1,10.4 105,8.6 104.8,10.2 103,10.8 101.1,12.7
      100.1,13.5 99.7,11.4 99.3,10 100.3,8.6 101.5,6.8 103.4,5.1 103.9,2.1 103.5,1.4 102,2.6
      100.4,4.2 99.7,6.5 98.3,8.3 98.5,10.8 98.8,12.8 97.8,14.5 97.6,16.6 96.5,16.4 95,15.9
      94.2,16.2 94.3,18.7 93.5,20 92,21.3 91.1,22.6 89.9,21.7 88,21.6 86.8,20.2 85,19.5 83.5,17.8
      81.4,16.3 80.2,15.8 80.3,13.1 79.8,11.1 79.9,10.3 79,9.2 77.6,8.1 76.5,9.2 75.2,12.1 74,15
      73,17.4 72.8,19.3 72.8,21.5 72,22.2 71.4,21 70.1,21 68.9,22.4 70.1,22.8 68.5,23.6 67,24
      66.2,25.4 63,25.3 60.6,25.3 58.3,25.6 57.1,26.7 56.2,27.1 54,26.6 52.2,27.5 50.8,28.2
      49,30.3 47.8,30 48.7,28.3 49.9,26.7 50.5,25.3 51.4,26 51.5,24.5 53.8,24 55.3,25.2 56.3,26.3
      56.5,24.7 58.6,23.6 59.8,22.4 58.4,20.4 57.7,19 55.4,17.9 54,17.1 51.5,15.7 48.2,14.1
      45.2,12.8 43.4,12.7 42.5,15.2 41.4,17.1 40,19.9 38.8,21.8 37.6,24.4 35.4,27.9 34.8,29.5
      34.4,28.1 33.7,27.7 32.4,29.9 32.2,31.1 34.2,31.3 35.5,33.1 35.9,34.4 35.9,36 34.4,36.7
      32.5,36.1 30.5,36.3 29.1,36.6 27.5,36.8 26.3,38.3 26.7,39.5 26.2,40.1 27.4,40.4 29,41 28,41
      26,40.7 24.5,40.9 23.3,40 22.8,40.5 22.4,39.8 24,38 23.2,37.8 22.9,36.4 21.7,36.7 21.2,38.2
      20.3,39.4 19.5,40.6 19.4,41.7 18.4,42.5 16,43.6 14.5,45.2 13.8,44.8 13.6,45.5 12.4,45.5
      12.3,44.6 13.7,43.5 15.1,41.9 16,41.6 18.5,40 18.3,39.8 16.9,40.5 16.6,39 15.7,38 15.6,39.4
      14.8,40.3 13.1,41.2 11.5,42.4 10.3,43.8 9,44.4 7.5,43.7 6,43.1 4.8,43.4 3.1,42.5 2.9,41.8
      0.8,40.7 -0.3,39.6 -0.7,38.6 -1.6,37.6 -3.8,36.7`,
    "Greenland": `-73,76 -69,77 -71,79 -66,80 -63,81.2 -59,82 -50,82.6 -43,83.4 -34,83.1 -27,83.4 -20,82.1
      -16,81.8 -18,80 -20.5,79.5 -18,78 -21.2,76.8 -20.2,75.2 -22.3,74 -22,72 -25.3,71 -22.2,70.3
      -25,68.4 -30.6,68 -33,66.4 -37.4,65.6 -41.2,63 -43.8,60.1 -46,60.5 -48,61.5 -50.5,63.7
      -52.6,66.5 -53.3,67.5 -50.8,69.1 -54.5,70 -53.5,71.5 -55.5,72.3 -56,74 -58.5,75.5 -64,76.1
      -66.5,75.9`,
    "Australia": `113.2,-22.3 114.1,-21.8 114.1,-22.5 115,-21.4 116.7,-20.6 119,-20 121,-19.6 122.2,-18.1
      122.8,-16.6 123.8,-17.1 124,-16.2 125,-14.6 126.8,-14 128.5,-14.9 129.8,-15.4 130.5,-13.7
      130.8,-12.4 132.4,-12.3 133,-11.7 135.2,-12.2 136.7,-12.1 136,-14 135.4,-14.8 137,-15.8
      139.7,-17.8 140.8,-17.5 141.5,-15.5 141.7,-13.1 142.5,-10.7 143.5,-13.2 144,-14.4
      144.7,-14.5 145.4,-16.3 146.1,-18.4 148.7,-20.3 149.2,-21.3 150.8,-22.6 151,-23.7
      152.9,-25.2 153.6,-28.4 153,-30.4 152.4,-32.1 151.2,-33.8 150.6,-35.2 150,-37.4 148,-37.9
      146.5,-38.9 145,-38.3 143.5,-38.8 141.7,-38.4 140.2,-37.5 139.5,-36.5 138.4,-35.6 138,-34.6
      137.5,-35.2 137.5,-33.1 136.4,-34 135.8,-34.8 135,-34.5 133.8,-32.5 132.2,-32 129.4,-31.6
      127,-32.1 124.5,-32.7 123.6,-33.8 121,-33.9 118,-35.1 116,-34.8 115,-34.1 115.6,-32.2
      114.9,-30.1 113.9,-28.4 113.1,-26 113.8,-25.8 114,-25.6 113.4,-24.6`,
    "Antarctica": `-180,-78 -169,-77 -159,-77 -156,-77.8 -149,-76 -144,-75.9 -139,-75 -133,-74.6 -127,-73.5
      -122,-73.8 -117,-74.4 -112,-74.8 -108,-75.2 -103,-74.5 -101,-73.1 -96,-73.5 -91,-72.6
      -84,-73.2 -80,-73 -75,-72.6 -74,-70 -71,-68.9 -68,-66.3 -63,-64.1 -58,-63.2 -56.7,-63.5
      -60,-65.2 -62.5,-66.8 -63.8,-69 -61,-70.6 -61.4,-72.1 -59.4,-74 -57,-75.3 -52,-77.4
      -48,-77.8 -44,-78.1 -38,-77.8 -33,-76.4 -29,-75.8 -27,-74.4 -24,-73.6 -21,-73 -17,-72.7
      -13,-71.6 -10,-71 -6,-70.8 -1,-70.3 5,-70.2 12,-70.3 19,-70 25,-70.2 32,-69.5 39,-69.2
      45,-67.7 51,-67 56,-66.5 59,-67.4 63,-67.5 68,-67.8 69,-69.7 71,-70 74,-69.5 77,-69.2
      78,-68 83,-67.2 88,-66.7 92,-66.1 97,-66.6 102,-65.9 107,-66.4 112,-66 116,-66.6 121,-66.8
      127,-66.2 132,-66.3 137,-66.1 142,-66.8 148,-68.4 153,-68.3 160,-70.1 165,-70.5 169,-71.5
      170,-72.1 167,-73.2 164,-74.6 163,-76 164,-77.5 169,-78 174,-78.2`,
    "Great Britain": `-4.2,51.2 -3,51.5 -4.1,51.6 -5.3,51.9 -4.4,52.1 -4,52.6 -4.8,52.8 -4.4,53.4 -2.9,53.4
      -3.1,54.1 -3.5,54.9 -5,54.7 -4.4,55.2 -4.9,55.9 -5.6,55.4 -5.2,56.4 -6.1,56.8 -5.5,56.9
      -5.9,57.4 -5.2,57.8 -5.1,58.6 -3.2,58.6 -3.8,57.6 -1.9,57.6 -2.1,56.5 -3,56 -2,55.8
      -1.5,55.1 -0.7,54.5 0.3,53.6 0.1,52.9 1,52.9 1.6,52.5 0.6,51.5 1.4,51.3 0.9,50.9 -1.5,50.7
      -2.9,50.5 -3.5,50.6 -4,50.2 -5.7,50.1`,
    "Ireland": `-9.9,52.7 -9.4,53.2 -10.1,53.6 -10,54.2 -8.2,54.6 -8.3,55.1 -7.5,55.4 -7.1,55.2 -5.9,55.2
      -5.4,54.4 -6.2,53.6 -6.1,53 -6.4,52.2 -8.4,51.7 -9.3,51.5 -10.4,51.6`,
    "Iceland": `-24.2,65.6 -23.7,66.2 -22.3,66.5 -21.5,65.6 -20.4,66.1 -18.9,66.2 -18,66 -16.4,66.5
      -14.5,66.2 -13.5,65.5 -14.5,64.4 -16.5,63.9 -18.8,63.4 -20.5,63.6 -21.9,63.8 -22.7,64
      -21.9,64.4 -24,64.8 -22.7,65.1`,
    "Madagascar": `49.2,-12 50.1,-13.4 49.8,-15.8 49.2,-16.6 48.9,-19.1 47.9,-22.6 47.3,-24.6 45.2,-25.6
      43.8,-24.7 43.4,-22.6 44.2,-20 44,-18.5 44.5,-16.6 46,-15.6 47.4,-15.1 48.3,-13.7`,
    "Cuba": `-84.9,21.9 -83.7,22.8 -82,23.2 -80.6,23.1 -79.2,22.5 -77.6,21.8 -75.5,20.9 -74.2,20.2
      -75.5,19.9 -77.6,19.9 -77.5,20.4 -79.7,21.5 -81,22 -82.8,22.3`,
    "Hispaniola": `-72.7,19 -73.4,19.8 -71.8,19.9 -70.1,19.6 -68.8,19.1 -68.3,18.5 -70.5,18.2 -71.7,17.8
      -72.9,18.2 -74.4,18.5`,
    "Sicily": `12.4,38 13.4,38.2 15.6,38.3 15.1,37.5 15.2,36.7 13.9,37.1`,
    "Sardinia": `8.2,40.7 8.7,40.9 9.6,41.2 9.8,39.2 8.5,38.9`,
    "Corsica": `8.6,42.6 9.4,43 9.5,42.1 9.2,41.4 8.7,41.5`,
    "Newfoundland": `-59.4,47.6 -58.4,48.5 -58,49.8 -55.4,51.6 -56.3,49.7 -54.5,49.6 -53.6,48.6 -52.7,47.8
      -53.1,46.7 -54.1,47.4 -55.7,46.9 -56,47.7 -57.5,47.6`,
    "Baffin Island": `-89,73.1 -85,73.6 -81,73.9 -80,72.9 -77,73 -73,71.8 -71,71.3 -70.2,70.4 -67.3,69 -65.4,68
      -63,67.5 -62,66.7 -64.7,65.7 -63.5,64.5 -65,63.2 -68,64 -66.9,62.7 -65.1,62.1 -67.7,62
      -70,63 -74,64.4 -77.5,65 -77.8,66.5 -74,66.7 -73.3,68.1 -75,69.7 -78.9,70.6 -81.3,70.1
      -85,70.1 -87.5,70 -89.5,71.6`,
    "Ellesmere": `-90,81.5 -85,82.5 -74.5,83.1 -64,82.9 -61.5,82.3 -67,80.9 -69.8,79.6 -73.4,78.7 -75,76.7
      -78.8,76.4 -82,76.7 -82.6,77.7 -86,78.3 -83.9,79.5 -86,79.8`,
    "Victoria Island": `-116,71 -114,71.8 -118.8,72.6 -117,73.3 -114,73.4 -110,72.9 -107.8,73.2 -105.3,72 -104,70.5
      -107.6,69.2 -112,68.5 -115,69.3`,
    "Japan": `132.6,35.5 134.7,35.6 135.8,35.6 137.2,36.6 137,37.4 138.9,38 139.9,39 140,40.7 140.8,41.5
      141.4,40.8 142.1,39.5 141.7,38.4 141,37.6 140.9,35.6 140.1,35 139.6,35.5 139,34.6
      138.1,34.7 136.8,34.4 135.8,33.5 135.3,34.8 133.2,34.3 131.8,34.1 130,34.1`,
    "Hokkaido": `140.4,43.1 141.5,43.3 141.5,45.1 142,45.6 144.2,44 145.2,44.4 145.7,43.3 144.4,43 143.3,42
      141.7,42.6 141.2,41.9 140,41.6`,
    "Sakhalin": `141.8,54.3 142.6,54.4 143.4,53.2 143.2,51.3 144.3,49 143.6,46.2 142.7,46.8 142.2,45.9
      141.9,47.9 142.2,50.4`,
    "Taiwan": `121.5,25.3 122,24.9 121.5,23.3 120.7,21.9 120.2,22.6 120.1,23.5`,
    "Sri Lanka": `79.9,9.7 80.7,9.3 81.8,7.4 81.4,6.2 80.4,6 79.8,6.9`,
    "Sumatra": `95.2,5.7 96.8,5.3 98.6,3.8 99.7,2.7 101.5,1.5 103.3,0.5 103.7,-0.8 105.7,-2.5 105.8,-5.8
      104.7,-5.9 103,-4.6 101.6,-2.9 100.2,-0.6 99,1.6 97.4,2.4 96.5,4`,
    "Java": `105.2,-6.4 106.7,-6 108.2,-6.3 109,-6.8 110.4,-6.8 111.2,-6.4 112.8,-6.9 114.5,-7.8
      114.4,-8.7 112.7,-8.4 110.2,-8.2 108.5,-7.8 106.4,-7.4`,
    "Borneo": `108.8,1.2 110.9,1.7 112.7,2.8 113.9,4.2 115.2,4.9 116.8,6.9 117.8,6.7 117.8,5.7 119.1,5.4
      118.3,4.2 117.6,4.1 118,2.4 119.1,1.1 117.6,0.5 117.4,-1.2 116.2,-3.7 114.7,-4.2 113.2,-3.1
      111.7,-3.6 110.5,-2.9 109.1,-1.9`,
    "Sulawesi": `119.4,-5.6 119.5,-3.5 119,-2.9 119.8,-0.9 120,0.8 121,1.3 123.2,0.4 125,1.7 124.5,0.5
      123,-0.9 121.4,-0.9 121,-1.4 122.3,-1.8 123.7,-0.7 123.3,-2.1 122.3,-2.7 123.1,-4.5
      122.6,-5.5 121.6,-4.1 120.8,-2.8 120.4,-5.4`,
    "New Guinea": `130.9,-0.9 132,-0.4 134.2,-0.7 134.3,-2.8 135.6,-3.3 136.8,-1.7 138.2,-1.6 140,-2.4
      142.1,-2.8 144,-3.4 145.7,-4.7 146.4,-5.7 148,-5.8 147.6,-6.9 147.1,-7.6 148.3,-8.1
      149.7,-9.6 150.9,-10.2 150.4,-10.7 148.2,-10.1 146.7,-9.5 145.2,-7.9 144,-7.6 143.3,-8.2
      142.1,-9.1 140.7,-8.5 138.9,-8.3 137.8,-6.8 136.3,-5.3 134.8,-4.2 133,-4.1 132,-2.9
      133.8,-2.6 132.4,-2.2`,
    "New Zealand North Island": `172.7,-34.5 173.4,-34.9 174.6,-36.4 175.5,-37.2 175.6,-36.7 176.2,-37.6 177.7,-37.7
      178.5,-37.5 178.3,-38.7 177,-39.1 176.9,-39.8 175.4,-41.6 174.6,-41.3 175.2,-40.3
      174.4,-39.7 173.8,-39.3 174.6,-38.8 174.7,-37.8`,
    "New Zealand South Island": `166.5,-46.2 167.1,-45 168.5,-44.1 169.3,-43.4 170.8,-42.7 171.5,-41.6 172.1,-40.6
      173.2,-41.2 174.3,-41 174.1,-41.8 173.4,-42.5 172.9,-43.5 171.3,-44.3 170.8,-45.7
      169.1,-46.6 167.9,-46.4`,
    "Luzon": `119.9,18.5 122,18.5 122.5,17.1 121.8,16 121.6,14.7 122.6,14.2 124,13 123.3,12.8 121.6,13.8
      120.6,13.9 120.8,14.6 120,15.5`,
    "Mindanao": `121.9,7.1 122.3,8.1 123.4,8.6 124,8.2 124.7,8.9 125.5,9.8 126.3,9.3 126.5,7 125.6,6
      125.2,6.9 124.3,6 124,7.5 123.3,7.8 122.1,6.8`,
    "Caspian Sea": `48.2,46.6 50,47 52.1,46.6 51.5,45.4 50.1,44.6 51.2,44.4 51.4,43.2 52.8,42.8 52.7,41.8
      53.1,40.7 52.8,40 53.8,38.4 53.6,36.9 51,36.7 49.4,37.4 48.8,38.5 49.2,39.1 50.3,40.2
      49.6,40.6 48.3,42 47.5,43 47,44.6`,
    "Black Sea": `27.4,41.4 28,42.5 27.8,43.2 28.6,43.7 29.7,45.1 30.6,46.3 32.1,46.6 33.5,46.1 32.5,45.5
      33.4,45.1 33.5,44.5 34.1,44.4 35.5,45.1 36.5,45.3 35,45.9 34.9,46.4 36.5,46.7 38,47.1
      39.2,47.2 38,46.1 37.7,45.5 36.6,45.1 38.1,44.5 39.8,43.5 40.9,43 41.7,42.5 41.5,41.5
      40.1,41 38,40.9 36.3,41.3 35.2,42 33.5,42 32.3,41.7 31.2,41.1 29.2,41.2`,
    "Lake Superior": `-92.1,46.7 -90,47.7 -88.3,48.2 -87.3,48.8 -85,47.9 -84.7,46.5 -85.9,46.7 -87.3,46.5
      -88.5,47.2 -90.3,46.6`,
    "Lake Michigan": `-87.9,45.8 -86.6,45.9 -85.1,45.6 -86.2,44.7 -86.4,43.4 -86.2,42.1 -87.1,41.6 -87.6,42.2
      -87.9,43.4 -87.4,44.8`,
    "Lake Huron": `-84.6,46.1 -83,46.2 -80,45.8 -79.8,44.9 -81.2,44.7 -81.7,45.2 -82.2,43.4 -82.8,44
      -83.8,43.7 -83.2,44.6 -83.7,45.5`,
    "Tasmania": `144.7,-40.7 146,-41.1 148.3,-40.8 148.3,-42.1 147.7,-43.1 146.7,-43.6 145.5,-42.9`,
    "Banks Island": `-125.9,72 -123.3,74.2 -119.5,74.5 -116,74.1 -117.8,72.4 -120.4,71.5 -123.2,71`,
    "Devon Island": `-92,74.6 -90,75.6 -86.5,75.6 -84,75.9 -79.5,75.7 -79.7,74.9 -83.5,74.5 -87.7,74.4`,
    "Crete": `23.5,35.5 24.6,35.4 25.4,35.3 26.3,35.3 26.2,35 24.8,34.9 23.5,35.2`,
    "Cyprus": `32.3,35.1 33.5,35.4 34.6,35.7 34,35 33.1,34.6 32.3,34.7`,
  };
  const inlandWater = new Set(['Caspian Sea', 'Black Sea', 'Lake Superior', 'Lake Michigan', 'Lake Huron']);
  const landforms = Object.entries(shorelines).map(([name, ring]) => {
    const vertices = ring.trim().split(/\s+/).map(pair => pair.split(',').map(Number));
    const points = [];
    for (let i = 0; i < vertices.length; i++) {
      const [lon, lat] = vertices[i];
      const [nextLon, nextLat] = vertices[(i + 1) % vertices.length];
      const dLon = (nextLon - lon + 540) % 360 - 180;
      const dLat = nextLat - lat;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dLon), Math.abs(dLat)) / 2));
      for (let j = 0; j < steps; j++) points.push([lon + dLon * j / steps, lat + dLat * j / steps]);
    }
    const water = inlandWater.has(name);
    const node = element('path', {
      'data-feature': name, fill: water ? oceanColor : landColor,
      'stroke-width': water ? 0.38 : 0.66, 'vector-effect': 'non-scaling-stroke'
    }, coastLayer);
    return { points, node };
  });

  const pointText = point => point[0].toFixed(2) + ',' + point[1].toFixed(2);
  function limbPoint(a, b) {
    const t = a[2] / (a[2] - b[2]);
    const x = a[0] + t * (b[0] - a[0]) - cx, y = a[1] + t * (b[1] - a[1]) - cy;
    const scale = radius / Math.hypot(x, y);
    return [cx + x * scale, cy + y * scale];
  }
  const limbAngle = p => Math.atan2(p[1] - cy, p[0] - cx);
  const clockwise = (a, b) => (b - a + 2 * Math.PI) % (2 * Math.PI);

  function visibleLand(points, rotation) {
    const view = points.map(([lon, lat]) => project(lon, lat, rotation));
    const behind = view.findIndex(p => p[2] <= 0);
    if (behind < 0) return 'M' + view.map(pointText).join('L') + 'Z';

    // Keep just the near-side coastline runs. Stitch their ends along the true
    // spherical limb, so a skimming continent never closes with a straight chord.
    const runs = [];
    let a = view[behind], run;
    for (let n = 1; n <= view.length; n++) {
      const b = view[(behind + n) % view.length];
      if (b[2] > 0) {
        if (a[2] <= 0) {
          run = [limbPoint(a, b)];
          runs.push(run);
        }
        run.push(b);
      } else if (a[2] > 0) {
        run.push(limbPoint(a, b));
      }
      a = b;
    }
    const entries = runs.map(run => limbAngle(run[0]));
    const used = new Set();
    let shape = '';
    for (let i = 0; i < runs.length; i++) {
      if (used.has(i)) continue;
      let index = i;
      shape += 'M' + pointText(runs[i][0]);
      while (!used.has(index)) {
        used.add(index);
        const slice = runs[index];
        shape += 'L' + slice.slice(1).map(pointText).join('L');
        const exit = limbAngle(slice[slice.length - 1]);
        let next = i, span = Infinity;
        for (let j = 0; j < runs.length; j++) {
          const distance = clockwise(exit, entries[j]);
          if (distance < span) { next = j; span = distance; }
        }
        shape += 'A' + radius + ',' + radius + ' 0 ' + (span > Math.PI ? '1' : '0')
          + ' 1 ' + pointText(runs[next][0]);
        index = next;
      }
      shape += 'Z';
    }
    return shape;
  }

  // The graticule lies on the visible surface; its equator has a distinct weight.
  function gridLine(points, equator = false) {
    const node = element('path', {
      stroke: equator ? '#3d607b' : '#526f88', 'stroke-opacity': equator ? 0.64 : 0.39,
      'stroke-width': equator ? 0.85 : 0.62, 'vector-effect': 'non-scaling-stroke'
    }, geometryLayer);
    paths.push({ node, points });
  }
  for (let lon = 0; lon < 360; lon += 30)
    gridLine(samples(t => [lon, -90 + 180 * t]));
  for (let lat = -60; lat <= 60; lat += 30)
    gridLine(samples(t => [-180 + 360 * t, lat], 180), lat === 0);
  element('circle', { cx, cy, r: radius, fill: 'none', stroke: 'url(#earth-rim)',
    'stroke-width': 1.2, 'vector-effect': 'non-scaling-stroke' }, geometryLayer);
  // Tracks and satellites share the same tilted orbital plane and depth.
  const defs = element('defs', {});
  const halo = element('radialGradient', {id:'craft-halo'}, defs);
  element('stop', {offset:0, 'stop-color':'#c7deff','stop-opacity':.51},halo);
  element('stop', {offset:1, 'stop-color':'#bce4ff','stop-opacity':0},halo);
  const orbitMask = element('mask', { id: 'planet-orbit-clearance', maskUnits: 'userSpaceOnUse',
    x: 0, y: 0, width: 600, height: 600 }, defs);
  element('rect', { width: 600, height: 600, fill: '#fff' }, orbitMask);
  element('circle', { cx, cy, r: radius + 0.5, fill: '#000' }, orbitMask);
  const orbitalLayer = element('g', { class: 'planet-orbital-activity' }, lifeLayer);
  const shipLayer = element('g', { class: 'planet-ships' }, lifeLayer);
  function orbitPoint(angle, orbit) {
    const x = orbit.radius * Math.cos(angle);
    const y = orbit.radius * Math.sin(angle) * Math.cos(orbit.inclination);
    return [cx + x * Math.cos(orbit.roll) - y * Math.sin(orbit.roll),
      cy - x * Math.sin(orbit.roll) - y * Math.cos(orbit.roll),
      orbit.radius * Math.sin(angle) * Math.sin(orbit.inclination)];
  }
  const satellites = [
    { radius: 280, inclination: 68 * rad, roll: -21 * rad, period: 70, phase: 3.05 },
    { radius: 263, inclination: 59 * rad, roll: 42 * rad, period: 93, phase: -0.02 }
  ].map((orbit, index) => {
    // Beyond the limb a fine dashed track remains visible; the Earth occults
    // the far portion projected onto its disc.
    for (const back of [true, false]) {
      const points = samples(t => orbitPoint((back ? Math.PI : 0) + t * Math.PI, orbit), 120);
      const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
      const attrs = { d, fill: 'none', stroke: back ? '#d9ebff' : '#f0f7ff',
        'stroke-width': back ? .85 : .86, 'stroke-dasharray': back ? '1.6 4.2' : 'none',
        'stroke-opacity': back ? 0.65 : 0.69, 'stroke-linecap': 'round',
        'vector-effect': 'non-scaling-stroke' };
      if (back) attrs.mask = 'url(#planet-orbit-clearance)';
      else element('path', { ...attrs, stroke: '#7ecaff', 'stroke-width': 3, 'stroke-opacity': 0.15 }, orbitalLayer);
      element('path', attrs, orbitalLayer);
    }
    const carrier = element('g', {}, orbitalLayer);
    const node = element('g', { 'data-satellite': index + 1, stroke: '#cbe3fe',
      'stroke-width': 0.55, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, carrier);
    element('path', { d: 'M-2 0H2M0-1.6V-3.4', fill: 'none' }, node);
    element('circle', {cx: 0, cy: 0, r: 6, fill: 'url(#craft-halo)',stroke:'none'}, node);
    const wing = index === 0 ? 8.4 : 6.4;
    for (const side of [-1, 1]) {
      const panel = element('g', { transform: `scale(${side} 1)` }, node);
      element('path', { d: `M2.4 -2.05H${wing}v4.1H2.4Z`, fill: '#1e4a86' }, panel);
      const cell = (wing - 2.4) / 3;
      element('path', { d: `M${2.4 + cell} -1.8v3.6m${cell} -3.6v3.6M2.4 0H${wing}`,
        stroke: '#c5d9e8', 'stroke-width': 0.33 }, panel);
    }
    element('path', { d: index === 0
      ? 'M-1.45-1.8H1.45V1.8H-1.45ZM-1.5-3.6Q0-2.1 1.5-3.6'
      : 'M-1.5-1.3 0-2.1 1.5-1.3 1.5 1.7 0 2.3 -1.5 1.7ZM-1-3.1H1',
    fill: '#ffba7f' }, node);
    element('path', { d: 'M-.8 1.6 .9 1.6 .9 2.65 -.8 2.65Z', fill: '#9d7845', 'stroke-width': .36 }, node);
    return { ...orbit, carrier, node };
  });
  // Short closed routes stay in ocean basins; ship outlines are projected too.
  const shipOutlines = [
    [[6, 0], [3, -2.2], [-5, -2.2], [-6, -1.1], [-6, 1.1], [-5, 2.2], [3, 2.2], [6, 0]],
    [[3, 0], [1.6, -1.2], [-4.5, -1.2], [-4.5, 1.2], [1.6, 1.2], [3, 0]],
    [[-3.8, -1], [-1.5, -1], [-1.5, 1], [-3.8, 1], [-3.8, -1]]
  ];
  const boats = [[-34, 27], [75, -28]].map(([lon, lat], i) => ({ lon, lat,
    period: 96 + i * 16, phase: i * 2,
    wake: element('path', { fill: 'none', stroke: '#d9eaff', 'stroke-width': '0.65' }, shipLayer),
    node: element('path', { fill: 'none', stroke: '#f5f9ff', 'stroke-width': '0.86',
      'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, shipLayer) }));
  function shipPosition(seconds, boat) {
    const angle = seconds * 2 * Math.PI / boat.period + boat.phase;
    return [boat.lon + 4 * Math.cos(angle), boat.lat + 2 * Math.sin(angle)];
  }
  // Original conceptual fluid atlas; these are visual periods, not model data.
  const sectionInk = '#b3e6ff';
  const leaderInk = '#c6e5f8';
  const flowInk = { air: '#f1f9ff', ocean: '#c0f3ff' };
  const exchangeInk = { momentum: '#f1f7ff', heat: '#ffab63', moisture: '#65eaff' };
  function path(d, attrs, parent) {
    return element('path', { d, fill: 'none', stroke: sectionInk, 'stroke-width': 1,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs }, parent);
  }
  const chineseLabels = {
    'Atmosphere': '大气',
    'Ocean': '海洋',
    'Surface': '表层',
    'Thermocline': '温跃层',
    'Deep ocean': '深海',
    'Upper layer': '高层大气',
    'Middle layer': '中层大气',
    'Lower layer': '低层大气',
    'Wind stress': '风应力',
    'Heat': '热量',
    'Moisture': '水分'
  };
  const useChineseLabels = document.documentElement.lang === 'zh-CN';
  airSvg.setAttribute('aria-label', useChineseLabels ? '高层、中层与低层大气的气流' : 'Flows in the upper, middle and lower atmosphere');
  exchangeSvg.setAttribute('aria-label', useChineseLabels ? '海气界面的风应力、热量与水分交换' : 'Wind stress, heat and moisture exchange at the sea surface');
  oceanSvg.setAttribute('aria-label', useChineseLabels ? '海洋表层、温跃层与深海的流动' : 'Ocean flow at the surface, in the thermocline and at depth');
  function label(text, x, y, parent, className = 'fluid-layer-label') {
    const node = element('text', { x, y, class: className }, parent);
    node.textContent = useChineseLabels ? (chineseLabels[text] ?? text) : text;
    return node;
  }
  const airOutline = element('g', { class: 'fluid-outline' }, airSvg);
  const airDetail = element('g', { class: 'fluid-detail' }, airSvg);
  const oceanOutline = element('g', { class: 'fluid-outline' }, oceanSvg);
  const oceanDetail = element('g', { class: 'fluid-detail' }, oceanSvg);
  const oceanDefs = element('defs', {}, oceanSvg);
  const oceanClip = element('clipPath', { id: 'atlas-ocean-volume',
    clipPathUnits: 'userSpaceOnUse' }, oceanDefs);
  const oceanInterior = element('g', { class: 'ocean-interior',
    'clip-path': 'url(#atlas-ocean-volume)' }, oceanDetail);
  const exchangeLayer = element('g', { class: 'atlas-exchange' }, exchangeSvg);
  const atlasRoutes = [];
  const channels = {};

  function curve3(controls, t) {
    const u = 1 - t;
    return [0, 1, 2].map(i => u ** 3 * controls[0][i] + 3 * u * u * t * controls[1][i]
      + 3 * u * t * t * controls[2][i] + t ** 3 * controls[3][i]);
  }
  function trace(points) {
    return points.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2)).join('');
  }
  function measureRoute(item, seconds = 0) {
    item.points = item.shape(seconds);
    item.lengths = [0];
    for (let i = 1; i < item.points.length; i++) {
      const a = item.points[i - 1], b = item.points[i];
      item.lengths.push(item.lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    item.length = item.lengths[item.lengths.length - 1];
    item.base.setAttribute('d', trace(item.points));
  }
  function pointAt(item, distance) {
    const d = Math.max(0, Math.min(item.length, distance));
    let lo = 1, hi = item.lengths.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (item.lengths[mid] < d) lo = mid + 1; else hi = mid;
    }
    const a = item.points[lo - 1], b = item.points[lo];
    const f = (d - item.lengths[lo - 1]) / (item.lengths[lo] - item.lengths[lo - 1] || 1);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  function flow(id, shape, parent, system, layer, period, seed, options = {}) {
    const group = element('g', { class: 'atlas-flow', 'data-flow': id,
      'data-system': system, 'data-layer': layer, 'data-period': period }, parent);
    const ink = system === 'exchange' ? exchangeInk[options.channel] : flowInk[system];
    const base = path('', { stroke: ink, 'stroke-opacity': options.opacity ?? 0.55,
      'stroke-width': options.width ?? 1.05, ...options.attrs }, group);
    const trail = path('', { class: 'flow-trail', stroke: ink,
      'stroke-width': options.trailWidth ?? 1.4, 'stroke-opacity': 0.88 }, group);
    const dot = element('circle', { class: 'flow-node', r: options.radius ?? 1.15,
      fill: ink }, group);
    const vector = path('', { class: 'flow-direction', stroke: ink,
      'stroke-width': 1.15 }, group);
    const item = { group, base, trail, dot, vector, shape, system, layer, period, seed,
      brightness: options.brightness ?? 0.93, evolve: options.evolve, version: -1,
      channel: options.channel, response: options.response, closed: options.closed };
    measureRoute(item);
    atlasRoutes.push(item);
    return item;
  }
  const sample = (fn, count = 90) => samples(fn, count);
  const oceanPoint = ([x, z, depth]) => [216 + x + 0.25 * z, 56 + 0.55 * z + depth];
  const airPoint = ([x, z, height]) => [216 + x + 0.35 * z, 183 - height - 0.25 * z];
  function guide(text, y, leader, parent) {
    const caption = label(text, 8, y, parent);
    const start = 8 + caption.getComputedTextLength() + 6;
    path(`M ${start} ${y - 3} ${leader}`, { stroke: leaderInk, 'stroke-width': 0.75 }, parent);
  }

  // OCEAN: an elliptical surface above a curved cutaway, never a wireframe globe.
  const oceanRim = sample(t => {
    const a = t * 2 * Math.PI;
    return oceanPoint([115 * Math.cos(a), 42 * Math.sin(a), 0]);
  }, 128);
  const oceanEnvelope = [
    ...sample(t => {
      const a = Math.PI + t * Math.PI;
      return oceanPoint([115 * Math.cos(a), 42 * Math.sin(a), 0]);
    }),
    ...sample(t => {
      const a = t * Math.PI;
      return oceanPoint([115 * Math.cos(a), 18 * Math.sin(a), 122 * Math.sin(a)]);
    })
  ];
  element('path', { d: trace(oceanEnvelope) + 'Z', fill: '#fff' }, oceanClip);
  path(trace(oceanEnvelope) + 'Z', { fill: 'url(#ocean-column)', stroke: sectionInk,
    'stroke-width': 1.4 }, oceanOutline);
  path(trace(oceanRim) + 'Z', { fill: 'url(#ocean-surface)', 'stroke-width': 1.15 }, oceanOutline);
  // Two curved section lines suggest depth without obscuring the currents.
  [34, 78].forEach((depth, i) => {
    const section = depth / 131.9;
    const r = 115 * Math.sqrt(1 - section ** 2);
    const points = sample(t => {
      const a = t * Math.PI;
      return oceanPoint([4.5 * section + r * Math.cos(a), 30 * Math.sin(a),
        depth + (3 + i) * Math.sin(a) * Math.sin(a * 2 + i * 0.6)]);
    });
    path(trace(points), { stroke: '#69869c', 'stroke-width': 0.85 }, oceanInterior);
  });
  label('Ocean', 8, 18, oceanDetail, 'atlas-system-name');
  guide('Surface', 49, 'H 88 L 108 51', oceanDetail);
  guide('Thermocline', 113, 'H 104 L 132 100', oceanDetail);
  guide('Deep ocean', 172, 'H 121 L 163 157', oceanDetail);

  const surfaceA = t => [-104 + 208 * t,
    -14 + 7 * Math.sin(t * Math.PI * 2) + 12 * Math.exp(-Math.pow((t - 0.31) / 0.14, 2))
      - 9 * Math.exp(-Math.pow((t - 0.72) / 0.12, 2)), 0];
  const surfaceB = t => [105 - 210 * t,
    10 + 12 * Math.sin(t * Math.PI) * Math.sin(t * Math.PI * 2 + 0.8)
      - 10 * Math.exp(-Math.pow((t - 0.38) / 0.16, 2)), 0];
  const surfaceC = t => [-94 + 190 * t,
    17 + 13 * Math.sin(t * Math.PI) - 3 * Math.sin(t * Math.PI * 2), 0];
  [surfaceA, surfaceB, surfaceC].forEach((fn, i) => flow('surface-current-' + i,
    () => sample(t => oceanPoint(fn(t))), oceanInterior, 'ocean', 'surface',
    [20, 24, 27][i], [0.18, 0.61, 0.38][i],
    { opacity: 0.72 - i * 0.1, response: i === 0 }));
  // Unequal, open spiral recirculations embedded in the surface jets.
  [[-30, 5, 24, 29, 1], [58, 4, 18, 37, -1]].forEach(([x, z, radius, period, direction], i) =>
    flow('surface-eddy-' + i, seconds => sample(t => {
      const evolution = seconds * 2 * Math.PI / period;
      const a = direction * (t * Math.PI * 3.3 + 0.22 * Math.sin(evolution));
      const r = (4 + radius * t) * (1 + 0.07 * Math.sin(evolution + t * 3));
      return oceanPoint([x + r * Math.cos(a), z + 0.68 * r * Math.sin(a)
        + 2 * Math.sin(a * 2), 0]);
    }, 112), oceanInterior, 'ocean', 'eddy', period, 0.22 + i * 0.31,
    { opacity: 0.53, width: 0.85, trailWidth: 1.1, radius: 1.05, evolve: true }));
  [36, 57, 77].forEach((depth, i) => flow('intermediate-current-' + i,
    () => sample(t => {
      const u = i % 2 ? 1 - t : t;
      const extent = [98, 91, 78][i];
      return oceanPoint([-extent + 2 * extent * u, 5 + 12 * Math.sin(u * Math.PI * 2 + i),
        depth + 5 * Math.sin(u * Math.PI * 2 + i * 0.5)]);
    }), oceanInterior, 'ocean', 'intermediate', [38, 44, 49][i], 0.15 + i * 0.27,
    { opacity: 0.54 - i * 0.05, trailWidth: 1.15, radius: 1.05 }));
  [0, 1].forEach(i => flow('deep-return-' + i, () => sample(t => {
    const u = i ? t : 1 - t;
    const extent = i ? 48 : 62;
    return oceanPoint([-extent + 2 * extent * u, -2 + 6 * Math.sin(u * Math.PI),
      98 + i * 14 + 4 * Math.sin(u * Math.PI * 2 + i)]);
  }), oceanInterior, 'ocean', 'deep', [56, 67][i], 0.31 + i * 0.36,
  { opacity: 0.46, trailWidth: 1.05, radius: 0.95, brightness: 0.8 }));

  // ATMOSPHERE: a vaulted volume, with overturning and altitude-dependent flow.
  const airArch = z => sample(t => {
    const a = t * Math.PI;
    return airPoint([119 * Math.cos(a), z, 148 * Math.sin(a)]);
  });
  const airBase = half => sample(t => {
    const a = (half + t) * Math.PI;
    return airPoint([119 * Math.cos(a), 30 * Math.sin(a), 0]);
  });
  path(trace(airArch(18)), { stroke: '#86969B', 'stroke-width': 0.85,
    'stroke-dasharray': '2.5 3.5' }, airOutline);
  path(trace([...airArch(0), ...airBase(1)]) + 'Z',
    { fill: 'url(#air-column)', 'stroke-width': 1.3 }, airOutline);
  path(trace(airBase(0)), { stroke: '#71899d', 'stroke-width': 0.85 }, airOutline);
  label('Atmosphere', 8, 18, airDetail, 'atlas-system-name');
  guide('Upper layer', 52, 'H 137 L 186 40', airDetail);
  guide('Middle layer', 101, 'H 124 L 155 92', airDetail);
  guide('Lower layer', 199, 'H 122 L 158 173', airDetail);
  const airLowerA = t => curve3([[-108, -12, 18], [-30, -35, 35],
    [70, -6, 9], [110, 10, 21]], t);
  const airLowerB = t => curve3([[109, 18, 35], [55, 38, 13],
    [-48, 6, 39], [-108, -8, 27]], t);
  [airLowerA, airLowerB].forEach((fn, i) => flow('lower-wind-' + i,
    () => sample(t => airPoint(fn(t))), airDetail, 'air', 'lower',
    [27, 33][i], 0.14 + i * 0.43, { opacity: 0.63, radius: 1.15 }));
  [[-28, 58, 48, 39, 1], [50, 42, 39, 48, -1]].forEach(([x, rx, h, period, direction], i) =>
    flow('overturning-cell-' + i, () => sample(t => {
      const a = direction * t * 2 * Math.PI;
      return airPoint([x + rx * Math.cos(a) + 5 * Math.sin(a * 2),
        11 + 19 * Math.sin(a + i), 76 + h * Math.sin(a) * (0.85 + 0.15 * Math.cos(a))]);
    }, 120), airDetail, 'air', 'middle', period, 0.34 + i * 0.27,
    { opacity: 0.65, trailWidth: 1.35, closed: true }));
  flow('upper-branch', () => sample(t => airPoint(curve3([
    [72, 18, 104], [35, 36, 139], [-22, -10, 140], [-72, -13, 107]], t))),
    airDetail, 'air', 'upper', 57, 0.46, { opacity: 0.54, trailWidth: 1.2, brightness: 0.82 });
  flow('rising-moist-air', () => sample(t => airPoint(curve3([
    [-77, -8, 18], [-62, 15, 47], [-76, 21, 87], [-35, 11, 113]], t))),
    airDetail, 'air', 'vertical-moisture', 25, 0.64,
    { opacity: 0.53, attrs: { 'stroke-dasharray': '1.5 4' }, radius: 1.0 });
  flow('descending-air', () => sample(t => airPoint(curve3([
    [53, 20, 111], [95, -1, 96], [68, -15, 57], [93, -9, 26]], t))),
    airDetail, 'air', 'vertical', 43, 0.24, { opacity: 0.52, radius: 1.0 });

  // Faint section contours suggest depth. Only the labelled paths above and
  // below carry arrowheads; no speed or flux is inferred from line spacing.
  function sectionTexture(parent, air) {
    let seed = air ? 214 : 821;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const ring = (level, t) => {
      const a = 2*Math.PI*t;
      const width = (air ? 118 : 113) * Math.sqrt(1-level*level);
      const x = width*Math.cos(a);
      const r = width*Math.sin(a);
      return [216+x, air ? 182-146*level + .061*r : 57+128*level + .18*r];
    };
    let strands = '', specks = '';
    for (let i=0; i<48; i++) {
      const level = (i+.2)/48;
      const line = sample(t => {
        const [x,y] = ring(level,t);
        const wave = Math.sin(14*t + level*4) + .36*Math.cos(31*t-3*level);
        return [x, y + wave*Math.sin(level*Math.PI)*3];
      },72);
      strands += trace(line);
      for (let j=0; j<20; j++) {
        const [x,y] = ring((i+random())/48,random());
        specks += 'M'+x.toFixed(1)+' '+y.toFixed(1)+'h.25';
      }
    }
    path(strands, {stroke:air?'#a4e4ff':'#53ceff','stroke-opacity':.29,'stroke-width':.48}, parent);
    path(specks, {stroke:'#e8fbff','stroke-width':.86,'stroke-opacity':.53},parent);
    const base = ring.bind(null,0);
    path(trace(sample(base,128)), {stroke:air?'#ffe7c8':'#9af3ff','stroke-width':1.4},parent);
  }
  sectionTexture(airOutline,true);
  sectionTexture(oceanOutline,false);


  // AIR–SEA: shared ports on internal flows, not disconnected SVG boundaries.
  // Air ends at stack y210; Ocean starts at y350. Only the exchange SVG overflows.
  const airPort = fn => t => { const [x, y] = airPoint(fn(t)); return [x, y - 210]; };
  const oceanPort = fn => t => { const [x, y] = oceanPoint(fn(t)); return [x, y + 140]; };
  const exchangeShape = controls => () => sample(t => {
    const u = 1 - t;
    return [0, 1].map(i => u ** 3 * controls[0][i] + 3 * u * u * t * controls[1][i]
      + 3 * u * t * t * controls[2][i] + t ** 3 * controls[3][i]);
  });
  function channel(name, begin, finish) {
    const group = element('g', { class: 'exchange-channel', 'data-channel': name }, exchangeLayer);
    channels[name] = { group, begin, finish };
    return group;
  }
  const heatDashes = '5 4', moistureDots = '0.5 4';
  function exchangeKey(text, y, parent, dash = 'none') {
    path(`M8 ${y - 4}h18`, { stroke: exchangeInk[parent.dataset.channel], 'stroke-width': 1.9,
      'stroke-dasharray': dash }, parent);
    label(text, 33, y, parent, 'atlas-exchange-label');
  }
  const momentum = channel('momentum', 0, 0.38);
  const heat = channel('heat', 0.2, 0.73);
  const moisture = channel('moisture', 0.5, 1);
  const windStart = airPort(airLowerA)(0.16), windEnd = oceanPort(surfaceA)(0.23);
  flow('wind-stress', exchangeShape([windStart, [109, 25], [167, 128], windEnd]),
    momentum, 'exchange', 'momentum', 26, 0.12,
    { channel: 'momentum', opacity: 0.82, width: 1.45, trailWidth: 1.7, radius: 1.35 });
  exchangeKey('Wind stress', 46, momentum);
  // Transfer of horizontal momentum into the ocean, not vertical force or stress work.
  const heatDownStart = airPort(airLowerA)(0.58), heatDownEnd = oceanPort(surfaceB)(0.38);
  const heatUpStart = oceanPort(surfaceB)(0.58), heatUpEnd = airPort(airLowerB)(0.46);
  flow('heat-to-ocean', exchangeShape([heatDownStart, [253, 27], [239, 111], heatDownEnd]),
    heat, 'exchange', 'heat', 41, 0.28,
    { channel: 'heat', opacity: 0.69, width: 1.35, attrs: { 'stroke-dasharray': heatDashes }, brightness: 0.80 });
  flow('heat-to-air', exchangeShape([heatUpStart, [187, 111], [217, 24], heatUpEnd]),
    heat, 'exchange', 'heat', 53, 0.66,
    { channel: 'heat', opacity: 0.79, width: 1.35, attrs: { 'stroke-dasharray': heatDashes } });
  exchangeKey('Heat', 72, heat, heatDashes);
  const evaporationStart = oceanPort(surfaceC)(0.85), evaporationEnd = airPort(airLowerB)(0.13);
  const rainStart = airPort(airLowerA)(0.94), rainEnd = oceanPort(surfaceB)(0.04);
  flow('evaporation', exchangeShape([evaporationStart, [264, 109], [267, 15], evaporationEnd]),
    moisture, 'exchange', 'moisture', 24, 0.3,
    { channel: 'moisture', opacity: 0.79, width: 1.45, attrs: { 'stroke-dasharray': moistureDots }, radius: 1.1 });
  flow('precipitation', exchangeShape([rainStart, [341, 20], [342, 111], rainEnd]),
    moisture, 'exchange', 'moisture', 34, 0.7,
    { channel: 'moisture', opacity: 0.69, width: 1.45, attrs: { 'stroke-dasharray': moistureDots }, radius: 1.1,
      brightness: 0.79 });
  exchangeKey('Moisture', 98, moisture, moistureDots);
  // Evaporation links moisture and latent heat. Rain is freshwater return, not a
  // symmetric downward latent-heat branch; two heat paths do not imply net zero.
  function channelProgress(name) {
    const { begin, finish } = channels[name];
    const t = Math.max(0, Math.min(1, (progress.exchange - begin) / (finish - begin)));
    return t * t * (3 - 2 * t);
  }
  function renderSystems(force = false) {
    for (const name of Object.keys(channels)) {
      channels[name].group.style.opacity = channelProgress(name).toFixed(4);
    }
    for (const item of atlasRoutes) {
      if (!force && progress[item.system] === 0) continue;
      const seconds = flowClocks[item.system];
      const version = Math.floor(seconds * 5);
      if (item.evolve && (force || version !== item.version)) {
        measureRoute(item, seconds);
        item.version = version;
      }
      const t = (seconds / item.period + item.seed) % 1;
      const distance = t * item.length;
      const head = pointAt(item, distance);
      // Clamp at the inlet; never join the outlet and inlet across open space.
      const tailStart = item.closed ? distance - item.length * 0.16
        : Math.max(0, distance - item.length * 0.16);
      item.trail.setAttribute('d', trace(samples(u => {
        const d = tailStart + (distance - tailStart) * u;
        return pointAt(item, item.closed ? (d + item.length) % item.length : d);
      }, 18)));
      const fade = item.closed ? 1 : Math.min(1, t / 0.08, (1 - t) / 0.08);
      let brightness = item.brightness * Math.max(0, fade);
      if (item.response) {
        const arrival = (flowClocks.exchange / 26 + 0.12) % 1;
        brightness += 0.14 * channelProgress('momentum') * Math.max(0, fade)
          * Math.exp(-Math.pow((arrival - 0.92) / 0.11, 2));
      }
      item.dot.setAttribute('cx', head[0].toFixed(2));
      item.dot.setAttribute('cy', head[1].toFixed(2));
      item.dot.setAttribute('opacity', brightness.toFixed(3));
      item.trail.setAttribute('opacity', Math.max(0, fade).toFixed(3));
      const behind = pointAt(item, Math.max(0, distance - 1));
      const angle = Math.atan2(head[1] - behind[1], head[0] - behind[0]);
      const size = item.system === 'exchange' ? 5.3 : 3.8;
      const left = [head[0] - size * Math.cos(angle - 0.48), head[1] - size * Math.sin(angle - 0.48)];
      const right = [head[0] - size * Math.cos(angle + 0.48), head[1] - size * Math.sin(angle + 0.48)];
      item.vector.setAttribute('d', trace([left, head, right]));
      item.vector.setAttribute('opacity', (brightness * 0.85).toFixed(3));
    }
  }

  // One reversible playhead controls both directions, without queued stage callbacks.
  const timeline = { earthEnd: 800, airEnd: 1800, oceanEnd: 2800, end: 3600 };
  const layout = hero.closest('main.content') || hero;
  const progress = { earth: 0, air: 0, ocean: 0, exchange: 0 };
  const flowClocks = { air: 0, ocean: 0, exchange: 0 };
  let playhead = 0, targetOpen = false, hoverTimer = null;
  let state = 'RESTING', hovering = false, suppressHover = false, originsDirty = true;
  function phase(time, start, end) {
    const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
    return t * t * (3 - 2 * t);
  }
  function syncProgress() {
    progress.earth = phase(playhead, 0, timeline.earthEnd);
    progress.air = phase(playhead, timeline.earthEnd, timeline.airEnd);
    progress.ocean = phase(playhead, timeline.airEnd - 330, timeline.oceanEnd);
    progress.exchange = phase(playhead, timeline.oceanEnd - 180, timeline.end);
    layout.style.setProperty('--earth-progress', progress.earth.toFixed(5));
    for (const name of ['air', 'ocean', 'exchange']) {
      hero.style.setProperty(`--${name}-progress`, progress[name].toFixed(5));
    }
    hero.style.setProperty('--exchange-label-progress', phase(playhead, 3200, timeline.end).toFixed(5));
    const next = !targetOpen ? (playhead === 0 ? 'RESTING' : 'RESTORE')
      : playhead < timeline.earthEnd ? 'APPROACH'
      : playhead < timeline.airEnd ? 'ATMOSPHERE_SEPARATION'
      : playhead < timeline.oceanEnd ? 'OCEAN_SEPARATION'
      : playhead < timeline.end ? 'SYSTEM_CONNECTION' : 'INTERACTION';
    state = next;
    hero.dataset.state = next;
    toggle.setAttribute('aria-expanded', String(targetOpen));
    separate.setAttribute('aria-expanded', String(targetOpen));
    subsystems.setAttribute('aria-hidden', String(progress.air + progress.ocean + progress.exchange === 0));
  }
  function measureOrigins() {
    // Measure the shrunken Earth and the untransformed stack, never the traveling
    // children. Their destinations follow from the unchanged viewBoxes.
    const earth = toggle.getBoundingClientRect();
    const stack = subsystems.getBoundingClientRect();
    if (!earth.width || !stack.width) return;
    const earthX = earth.left + earth.width / 2, earthY = earth.top + earth.height / 2;
    const centerX = stack.left + stack.width / 2;
    hero.style.setProperty('--air-origin-x', `${(earthX + earth.width * 0.12 - centerX).toFixed(2)}px`);
    hero.style.setProperty('--air-origin-y', `${(earthY - earth.width * 0.14 - stack.top - stack.width * 105 / 360).toFixed(2)}px`);
    hero.style.setProperty('--ocean-origin-x', `${(earthX + earth.width * 0.08 - centerX).toFixed(2)}px`);
    hero.style.setProperty('--ocean-origin-y', `${(earthY + earth.width * 0.12 - stack.top - stack.width * 455 / 360).toFixed(2)}px`);
    originsDirty = false;
  }
  function requestDirection(open) {
    targetOpen = open;
    if (still()) playhead = open ? timeline.end : 0;
    syncProgress();
    if (progress.earth === 1 && originsDirty) measureOrigins();
    if (still()) { render(elapsed / 1000); renderSystems(true); }
    else update();
  }
  function open() { requestDirection(true); }
  let pinned = false;
  function close() { pinned = false; clearTimeout(hoverTimer); requestDirection(false); }
  hero.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    hovering = true;
    clearTimeout(hoverTimer);
    if (!still() && !suppressHover) hoverTimer = setTimeout(open, 140);
  });
  hero.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    hovering = false;
    suppressHover = false;
    clearTimeout(hoverTimer);
    if (!pinned) hoverTimer = setTimeout(close, 200);
  });
  function changeView() {
    clearTimeout(hoverTimer);
    if (targetOpen) { suppressHover = hovering; close(); }
    else { pinned = true; open(); }
  }
  toggle.addEventListener('click', changeView);
  separate.addEventListener('click', changeView);
  motion.addEventListener('click', () => {
    paused = !paused;
    motion.setAttribute('aria-pressed', String(paused));
    hero.classList.toggle('is-paused', paused);
    update();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && targetOpen
        && (hovering || pinned || hero.contains(document.activeElement))) {
      event.preventDefault();
      suppressHover = hovering;
      close();
    }
  });
  hero.addEventListener('focusout', event => {
    if (!hero.contains(event.relatedTarget) && !hovering && !pinned) close();
  });
  syncProgress();

  // Orthographic ray/sphere intersection, with the same tilt and meridian as
  // project(). NASA Blue Marble composites are illustrative, never live weather.
  // The vector globe remains functional if WebGL or the maps are unavailable.
  function createGlobe() {
    const canvas = toggle.querySelector('canvas');
    const root = new URL('.', document.currentScript.src);
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false,
      depth: false, preserveDrawingBuffer: false, premultipliedAlpha: false });
    if (!gl) return null;
    let program, orientation, drift, ready = false, longitude = 0, time = 0;
    const vertex = `
      attribute vec2 point;
      varying vec2 pos;
      void main() { pos=point; gl_Position=vec4(point,0.,1.); }`;
    const fragment = `
      precision highp float;
      varying vec2 pos;
      uniform sampler2D surface, clouds, lights;
      uniform float angle, shift;
      const float pi = 3.14159265;
      const float tilt = ${tilt};
      void main(){
        vec2 p = pos * 1.125;
        float d = length(p);
        vec3 n = vec3(p, sqrt(max(0., 1.-d*d)));
        vec3 sun = normalize(vec3(-.79,.62,.44));
        float light = dot(n, sun);
        float arc = clamp(.44+.7*light, .08, 1.);
        vec3 blue = vec3(.16,.52,1.);
        vec3 edge = mix(blue,vec3(.71,.92,1.),arc*arc);
        if (d>1.) {
          float h = (d-1.)*100.;
          float glow = (.72*exp(-h*1.04)+.27*exp(-h*.28)) * (.28+.72*arc);
          gl_FragColor = vec4(mix(edge,blue,smoothstep(0.,1.7,h)),glow);
          return;
        }
        float lat = asin(clamp(n.y*cos(tilt) + n.z*sin(tilt), -1., 1.));
        float lon = atan(n.x, n.z*cos(tilt) - n.y*sin(tilt)) - angle;
        vec2 uv = vec2(.5 + lon/(2.*pi),.5-lat/pi);
        vec3 land = texture2D(surface,uv).rgb;
        float water = 1. - smoothstep(.04,.16,land.g*.7+land.r*.3);
        vec3 ground = mix(land*.82+vec3(.018,.061,.106), vec3(.017,.13,.31)+.26*land, water);
        vec2 cp = uv-vec2(shift,0.);
        float c = texture2D(clouds,cp).r;
        float relief = c - texture2D(clouds,cp+vec2(.00065,.0013)).r;
        float shadow = texture2D(clouds,cp-vec2(.0018,.0024)).r;
        float day = smoothstep(-.25,.79,light);
        float sunlit = smoothstep(-.17,.32,light);
        float spec = pow(max(0.,dot(n,normalize(sun+vec3(0.,0.,1.)))),44.);
        ground += vec3(.41,.49,.52)*water*spec;
        ground *= 1.-.48*shadow;
        vec3 weather = vec3(.93,.98,1.)*(.92+.55*relief);
        vec3 color = mix(ground,weather,clamp(c*1.18,0.,.97));
        color *= .065+.44*sunlit+.58*day;
        color += vec3(.006,.035,.094)+vec3(.015,.066,.125)*day;
        float night = max(0.,texture2D(lights,uv).r-.105);
        color += vec3(1.55,.86,.29)*night*(1.-sunlit)*(1.-c*.8);
        float rim = 1.-n.z;
        color += (vec3(.02,.17,.44)+vec3(.08,.25,.4)*arc)*pow(rim,2.);
        color = mix(color,edge,clamp(pow(rim,7.)*(.41+.95*arc),0.,1.));
        gl_FragColor = vec4(color,1.);
      }`;
    function shader(type, code) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    function renderGlobe(rotation, seconds) {
      longitude = rotation; time = seconds;
      if (!ready) return;
      gl.uniform1f(orientation, (rotation % 360) * rad);
      gl.uniform1f(drift, seconds / 720);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    function resize() {
      const size = Math.min(1120, Math.round(canvas.clientWidth * Math.min(2, Math.max(1.35, devicePixelRatio))));
      if (size < 1 || canvas.width === size) return;
      canvas.width = canvas.height = size;
      gl.viewport(0,0,size,size);
      renderGlobe(longitude,time);
    }
    async function setup() {
      const names = ['surface','clouds','lights'];
      const maps = await Promise.all(names.map(async name => {
        const img = new Image();
        img.src = new URL('earth-'+name+'.webp', root);
        await img.decode();
        return img;
      }));
      program = gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const point = gl.getAttribLocation(program,'point');
      gl.enableVertexAttribArray(point);
      gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
      maps.forEach((map,i) => {
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,map);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1i(gl.getUniformLocation(program,names[i]),i);
      });
      orientation = gl.getUniformLocation(program,'angle');
      drift = gl.getUniformLocation(program,'shift');
      resize();
      ready = true;
      renderGlobe(longitude,time);
      toggle.classList.add('textured');
    }
    function start() { setup().catch(() => toggle.classList.remove('textured')); }
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault(); ready = false; toggle.classList.remove('textured');
    });
    canvas.addEventListener('webglcontextrestored', start);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    start();
    return renderGlobe;
  }
  const projection = createGlobe();
  let lastCoast = -Infinity;

  function render(seconds) {
    const rotation = -121 + seconds * 360 / 134;
    projection?.(rotation,seconds);
    // Refresh the standby vector map at low cadence while the GPU is active.
    if (!toggle.classList.contains('textured') || seconds-lastCoast >= .8) {
      for (const feature of landforms) {
        feature.node.setAttribute('d', visibleLand(feature.points, rotation));
      }
      lastCoast = seconds;
    }
    for (const item of paths) {
      item.node.setAttribute('d', drawSurface(item.points, rotation));
    }
    const positions = [];
    satellites.forEach(satellite => {
      const angle = seconds * 2 * Math.PI / satellite.period + satellite.phase;
      const [x, y, z] = orbitPoint(angle, satellite);
      positions.push([x,y]);
      const [nextX, nextY] = orbitPoint(angle + 0.005, satellite);
      const heading = Math.atan2(nextY - y, nextX - x) / rad;
      // Apply the mask outside the translated glyph, in the SVG's coordinates.
      if (z < 0) satellite.carrier.setAttribute('mask', 'url(#planet-orbit-clearance)');
      else satellite.carrier.removeAttribute('mask');
      satellite.node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${heading.toFixed(2)}) scale(2.1)`);
    });
    for (const mark of latitudeMarks) {
      const dist = Math.min(...positions.map(([x,y]) => Math.hypot(x-mark.x, y-mark.y)));
      mark.node.style.opacity = phase(dist,35,52);
    }
    boats.forEach(boat => {
      const [lon, lat] = shipPosition(seconds, boat);
      const [nextLon, nextLat] = shipPosition(seconds + 0.05, boat);
      const cosLat = Math.cos(lat * rad);
      const heading = Math.atan2(nextLat - lat, (nextLon - lon) * cosLat);
      const localPoint = ([x, y]) => [
        lon + (x * Math.cos(heading) - y * Math.sin(heading)) / (radius * rad * cosLat),
        lat + (x * Math.sin(heading) + y * Math.cos(heading)) / (radius * rad)
      ];
      const depth = project(lon, lat, rotation)[2];
      const fade = Math.max(0, Math.min(1, depth / 0.12));
      // Project hull, deck and cabin separately to retain foreshortening at the limb.
      boat.node.setAttribute('d', shipOutlines.map(outline => drawSurface(outline.map(localPoint), rotation)).join(''));
      boat.node.setAttribute('stroke-opacity', (fade * 0.78).toFixed(2));
      const wake = samples(t => localPoint([-12 + 5.2 * t, 0.2 * Math.sin(t * Math.PI)]), 12);
      boat.wake.setAttribute('d', drawSurface(wake, rotation));
      boat.wake.setAttribute('stroke-opacity', (fade * 0.2).toFixed(2));
    });
    if (state !== 'RESTING') renderSystems();
  }
  let frame = 0, last = 0, elapsed = 0, previous = null, inView = true;
  function tick(now) {
    if (!inView || document.hidden || still()) { frame = 0; previous = null; return; }
    const delta = previous === null ? 0 : Math.min(now - previous, 100);
    elapsed += delta;
    previous = now;
    const next = Math.max(0, Math.min(timeline.end, playhead + (targetOpen ? delta : -delta)));
    if (next !== playhead) {
      const wasShrunken = progress.earth === 1;
      playhead = next;
      syncProgress();
      if (!wasShrunken && progress.earth === 1) originsDirty = true;
    }
    if (originsDirty && progress.earth === 1) measureOrigins();
    for (const name of ['air', 'ocean', 'exchange']) flowClocks[name] += delta * progress[name] / 1000;
    if (now - last >= 46) { render(elapsed / 1000); last = now; }
    frame = requestAnimationFrame(tick);
  }
  function update() {
    if (still() || document.hidden || !inView) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      previous = null;
      if (still()) {
        clearTimeout(hoverTimer);
        playhead = targetOpen ? timeline.end : 0;
        syncProgress();
        if (progress.earth === 1 && originsDirty) measureOrigins();
        render(elapsed / 1000);
        renderSystems(true);
      }
    } else if (!frame) {
      previous = null;
      frame = requestAnimationFrame(tick);
    }
  }
  function invalidateOrigins() { originsDirty = true; }
  window.addEventListener('resize', invalidateOrigins);
  if ('ResizeObserver' in window) new ResizeObserver(invalidateOrigins).observe(subsystems);
  render(0);
  renderSystems(true);
  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { inView = entries[0].isIntersecting; update(); }).observe(hero);
  }
  update();
})();
