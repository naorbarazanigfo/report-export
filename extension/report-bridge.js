"use strict";
// Passes a captured file from the report viewer to the extension's background script.
(() => {
  const TAG = "report-export";
  const MAX_BYTES = 45 * 1024 * 1024; // Chrome limits one message to 64 MiB, and base64 adds a third

  const toDataUrl = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

  async function deliver(blob) {
    if (blob.size > MAX_BYTES) return false;
    const siteTab = await chrome.runtime.sendMessage({ type: "offer" });
    if (!siteTab) return false;
    return chrome.runtime.sendMessage({ type: "file", siteTab, data: await toDataUrl(blob) });
  }

  window.addEventListener("message", async e => {
    if (e.source !== window || e.data?.tag !== TAG || !["file", "groups"].includes(e.data.type)) return;
    e.stopImmediatePropagation();
    if (e.data.type === "groups") {
      chrome.runtime.sendMessage({ type: "groups", groups: e.data.groups }).catch(() => {});
      return;
    }
    let saved = false;
    try { saved = Boolean(await deliver(e.data.blob)); } catch (error) { console.warn("report-export:", error); }
    window.postMessage({ tag: TAG, type: "done", id: e.data.id, saved }, location.origin);
  });
})();
