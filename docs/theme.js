"use strict";
// The color themes. Loaded before the page is drawn, so it opens in the chosen one. The colors are in style.css.
const Theme = (() => {
  const KEY = "yearly-report-theme";
  const LIST = [
    { id: "metal", label: "מטאל", colors: ["#000000", "#c9181f", "#d9dde2"] },
    { id: "light", label: "בהיר", colors: ["#f4f6f6", "#117865", "#22282b"] },
    { id: "trading", label: "Trading", colors: ["#131722", "#2962ff", "#26a69a"] },
    { id: "terminal", label: "טרמינל", colors: ["#050505", "#ff9f1c", "#4dd0ff"] },
    { id: "neon", label: "ניאון", colors: ["#160a2c", "#ff2e97", "#29e7ff"] },
    { id: "gold", label: "זהב", colors: ["#0f0e0b", "#d4af37", "#f3ead2"] },
  ];
  function current() {
    try { return LIST.find(t => t.id === localStorage.getItem(KEY))?.id ?? "metal"; } catch { return "metal"; }
  }
  function set(id) {
    document.documentElement.dataset.theme = id;
    try { localStorage.setItem(KEY, id); } catch { /* the choice lasts until the page is closed */ }
  }
  document.documentElement.dataset.theme = current();
  return { LIST, current, set };
})();
