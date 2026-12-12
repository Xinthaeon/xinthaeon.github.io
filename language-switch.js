// Both translations use the same section IDs. The static links already point
// to the correct page; this enhancement also carries the reading position.
(() => {
  const links = document.querySelectorAll(".language-nav a[hreflang]");
  function copyHash() {
    for (const link of links) {
      link.hash = window.location.hash;
    }
    // A timeline or language link can land on a collapsed mission record.
    const record = document.getElementById(window.location.hash.slice(1));
    if (record?.matches(".mission-record")) record.querySelector("details").open = true;
  }

  function readingSection() {
    const headerBottom = document.querySelector(".site-header").getBoundingClientRect().bottom;
    const readingLine = headerBottom + 36;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const atPageEnd = window.scrollY >= maxScroll - 2;
    const requested = document.getElementById(window.location.hash.slice(1));
    if (requested) {
      // A short page may not scroll its linked title all the way to the header.
      const bounds = requested.getBoundingClientRect();
      if (requested.matches("h1") && bounds.bottom > headerBottom && bounds.top < window.innerHeight) {
        return requested.id;
      }
      // Two columns can share a top edge. Near the page end, several anchors
      // may also share the last possible scroll position. Honor a direct link.
      const margin = parseFloat(getComputedStyle(requested).scrollMarginTop) || 0;
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const start = window.scrollY + bounds.top - margin - padding;
      const landing = Math.min(maxScroll, Math.max(0, start));
      if (Math.abs(landing - window.scrollY) <= 2) return requested.id;
    }
    let current = "";
    let currentTop = -Infinity;
    for (const region of document.querySelectorAll("main section[id], main .pfea-case[id]")) {
      const bounds = region.getBoundingClientRect();
      const pastHeading = bounds.top <= readingLine && (region.matches("section") || bounds.bottom > headerBottom);
      const visibleAtEnd = atPageEnd && bounds.top > readingLine && bounds.top < window.innerHeight;
      // Side-by-side sections share a row: use the first in reading order.
      if ((pastHeading || visibleAtEnd) && bounds.top > currentTop + 1) {
        current = region.id;
        currentTop = bounds.top;
      }
    }
    return current;
  }

  for (const link of links) {
    // Check only on activation, including keyboard and middle-button clicks.
    const carrySection = () => { link.hash = readingSection(); };
    link.addEventListener("pointerdown", carrySection);
    link.addEventListener("click", carrySection);
  }
  copyHash();
  window.addEventListener("hashchange", copyHash);
  window.addEventListener("pageshow", copyHash);
})();

// Keep the masthead legible as the light article moves underneath it.
(() => {
  const header = document.querySelector('.site-header');
  const follow = () => header.classList.toggle('over-page', scrollY > 18);
  follow();
  addEventListener('scroll', follow, { passive: true });
  addEventListener('pageshow', follow);
})();
