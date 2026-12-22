"use strict";
// Connects the export site to the extension.
(() => {
  const TAG = "report-export";
  const waiting = new Map();
  const post = message => window.postMessage({ tag: TAG, from: "extension", ...message }, location.origin);

  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    const id = crypto.randomUUID();
    const finish = answer => { if (waiting.delete(id)) respond(answer); };
    waiting.set(id, finish);
    // An offer is answered at once; saving to a network drive can take longer
    setTimeout(() => finish(false), message.type === "file" ? 90000 : 3000);
    post({ ...message, id });
    return true;
  });

  async function open({ id, urls, forList }) {
    let ok = false;
    try { ok = Boolean(await chrome.runtime.sendMessage({ type: "open", urls, forList })); } catch { /* the extension was reloaded */ }
    post({ type: "opened", id, ok });
  }

  window.addEventListener("message", e => {
    if (e.source !== window || e.data?.tag !== TAG || e.data.from !== "site") return;
    if (e.data.type === "hello") post({ type: "ready", groups: true, closes: true, manage: true });
    if (e.data.type === "open") open(e.data);
    if (e.data.type === "manage") chrome.runtime.sendMessage({ type: "manage" }).catch(() => {});
    if (e.data.type === "answer") waiting.get(e.data.id)?.(Boolean(e.data.ok));
  });
})();
