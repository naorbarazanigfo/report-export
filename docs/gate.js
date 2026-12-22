"use strict";
// Entry code, asked once per browser. It only keeps passers-by out: this file is public and runs in the
// visitor's browser. What protects the reports is the permission in Power BI.
const Gate = (() => {
  const KEY = "yearly-report-access";
  const ROUNDS = 1500000;
  const SALT = "f874005fdcc4089f6089df66f33d3d82";
  const HASH = "941abf4ac6a97691af818d4b01d3afb0f1066f1727d038170acdbb20e58afbab";

  const bytes = hex => Uint8Array.from(hex.match(/../g), h => parseInt(h, 16));

  async function hash(code) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(SALT), iterations: ROUNDS }, key, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
  }

  // Remembering the hash means that a new code is asked for again
  const passed = () => localStorage.getItem(KEY) === HASH;
  async function enter(code) {
    if (await hash(code.trim()) !== HASH) return false;
    localStorage.setItem(KEY, HASH);
    return true;
  }
  const leave = () => localStorage.removeItem(KEY);
  return { passed, enter, leave };
})();
