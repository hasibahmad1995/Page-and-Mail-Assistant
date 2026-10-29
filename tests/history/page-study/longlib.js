// Helpers for the long test pages: a seeded random source, so every page is generated the same way each time.
"use strict";

function mk(seed) {
  let s = seed >>> 0;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const some = (a, n) => shuffle(a).slice(0, n);
  return { r, pick, int, shuffle, some };
}

module.exports = { mk };
