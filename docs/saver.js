"use strict";
// Saves files into a folder the user picked, and remembers that folder in this browser.
const Saver = (() => {
  const supported = "showDirectoryPicker" in window;

  function store(mode, action) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("report-export", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("handles");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const request = action(open.result.transaction("handles", mode).objectStore("handles"));
        request.onsuccess = () => { resolve(request.result); open.result.close(); };
        request.onerror = () => { reject(request.error); open.result.close(); };
      };
    });
  }
  const remember = handle => store("readwrite", s => s.put(handle, "folder"));
  const recall = () => store("readonly", s => s.get("folder"));
  const forget = () => store("readwrite", s => s.delete("folder"));

  const allowed = async handle => await handle.queryPermission({ mode: "readwrite" }) === "granted";
  const allow = async handle => await handle.requestPermission({ mode: "readwrite" }) === "granted";
  const pick = () => window.showDirectoryPicker({ id: "reports", mode: "readwrite" });

  async function exists(folder, name) {
    try { await folder.getFileHandle(name); return true; }
    catch (error) {
      if (error.name === "NotFoundError") return false;
      if (error.name === "TypeMismatchError") return true; // a folder has this name
      throw error;
    }
  }

  // Never overwrites: "name 11-26.pdf", then "name 11-26 (2).pdf"
  async function write(folder, base, ext, blob) {
    let name = `${base}.${ext}`;
    for (let n = 2; await exists(folder, name); n++) name = `${base} (${n}).${ext}`;
    const file = await folder.getFileHandle(name, { create: true });
    try {
      const out = await file.createWritable();
      await out.write(blob);
      await out.close();
    } catch (error) {
      await folder.removeEntry(name).catch(() => {}); // do not leave an empty file behind
      throw error;
    }
    return name;
  }

  // One at a time, so two files cannot choose the same free name
  let queue = Promise.resolve();
  function save(...args) {
    const result = queue.then(() => write(...args));
    queue = result.catch(() => {});
    return result;
  }

  return { supported, remember, recall, forget, allowed, allow, pick, save };
})();
