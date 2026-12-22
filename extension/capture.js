"use strict";
// Runs inside the report viewer. The viewer downloads by clicking a link to a blob it just made:
// hold that click, offer the file to the export site, and download as usual if nobody takes it.
(() => {
  const TAG = "report-export";
  const blobs = new Map();
  const waiting = new Map();
  const create = URL.createObjectURL;
  const revoke = URL.revokeObjectURL;
  const click = HTMLAnchorElement.prototype.click;

  URL.createObjectURL = function (object) {
    const url = create.call(URL, object);
    if (object instanceof Blob) blobs.set(url, object);
    return url;
  };
  URL.revokeObjectURL = function (url) {
    blobs.delete(url);
    return revoke.call(URL, url);
  };

  function downloadAsUsual(blob, name) {
    const a = document.createElement("a");
    a.href = create.call(URL, blob);
    a.download = name;
    click.call(a);
    setTimeout(() => revoke.call(URL, a.href), 60000);
  }

  HTMLAnchorElement.prototype.click = function () {
    const blob = this.download ? blobs.get(this.href) : null;
    if (!blob) return click.call(this);
    const id = crypto.randomUUID();
    const name = this.download;
    const finish = saved => {
      if (!waiting.delete(id)) return;
      clearTimeout(timer);
      if (!saved) downloadAsUsual(blob, name);
    };
    const timer = setTimeout(() => finish(false), 120000);
    waiting.set(id, finish);
    window.postMessage({ tag: TAG, type: "file", id, blob }, location.origin);
  };

  // The viewer parses the report's parameters from JSON. Pick the group list out of them.
  const parse = JSON.parse;
  JSON.parse = function (...args) {
    const result = parse.apply(this, args);
    try {
      const list = result?.parametersList;
      const values = Array.isArray(list) && list.find(p => p?.name === "groupName")?.validValues;
      if (values?.length) {
        const groups = values.map(v => ({ name: String(v.label ?? ""), id: String(v.value ?? "") }));
        window.postMessage({ tag: TAG, type: "groups", groups }, location.origin);
      }
    } catch { /* never break the viewer */ }
    return result;
  };

  window.addEventListener("message", e => {
    if (e.source !== window || e.data?.tag !== TAG || e.data.type !== "done") return;
    e.stopImmediatePropagation();
    waiting.get(e.data.id)?.(e.data.saved);
  });
})();
