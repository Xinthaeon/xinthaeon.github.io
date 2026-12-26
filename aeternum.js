// The overview changes only the age of the same B1 batch used by the full lab.
(() => {
  const slider = document.getElementById('hold-years');
  if (!slider || !window.Lab) return;
  const zh = document.documentElement.lang.startsWith('zh');
  const show = (id, value) => document.getElementById(id).textContent = value;
  function update() {
    const age = Number(slider.value);
    const batch = Lab.batch({age});
    const pj = zj => (zj * 1e6).toFixed(2);
    show('ae-age', age);
    show('ae-left', pj(batch.annual.remaining));
    show('ae-work', pj(batch.work));
    show('ae-back', pj(batch.absorbed));
    slider.style.setProperty('--elapsed', 100 * age / slider.max + '%');
    slider.setAttribute('aria-valuetext', zh
      ? age + ' 年，月面可取功 ' + pj(batch.work) + ' PJ'
      : age + ' years, ' + pj(batch.work) + ' PJ of work available on the Moon');
  }
  slider.addEventListener('input', update);
  addEventListener('pageshow', update);
  update();
  document.getElementById('ae-control').hidden = false;
})();

// Only a deliberate launch loads the simulator and the full-size texture archive.
(() => {
  const dialog = document.getElementById('ae-dialog');
  const launch = document.getElementById('ae-full');
  const close = document.getElementById('ae-close');
  const zh = document.documentElement.lang.startsWith('zh');
  if (dialog && launch && dialog.showModal) {
    launch.hidden = false;
    launch.addEventListener('click', () => {
      if (dialog.open) return;
      const lab = document.createElement('iframe');
      lab.title = dialog.getAttribute('aria-label');
      lab.allowFullscreen = true;
      lab.src = (zh ? '../' : './') + 'aeternum-v2/index.html?lang=' + (zh ? 'zh' : 'en');
      dialog.append(lab);
      dialog.showModal();
      close.focus();
      // Native fullscreen needs activation. Retain the viewport-sized dialog when unavailable.
      if (document.fullscreenEnabled && document.documentElement.requestFullscreen)
        document.documentElement.requestFullscreen().catch(() => {});
    });
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.querySelector('iframe')?.remove();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      launch.focus({preventScroll:true});
    });
  }
  function reveal() {
    const topic = document.getElementById(location.hash.slice(1));
    if (topic?.matches('details.ae-topic')) topic.open = true;
  }
  reveal();
  addEventListener('hashchange', reveal);
})();
