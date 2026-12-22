"use strict";
// Opens report tabs for the export site, and finds the site tab that is waiting for a finished report.
// The site recognizes its own reports by the address of the report tab.
const SITE = "https://naorbarazanigfo.github.io/report-export/";
const REPORTS = "https://app.powerbi.com/groups/me/rdlreports/";

async function ask(tabId, message) {
  try { return Boolean(await chrome.tabs.sendMessage(tabId, message)); }
  catch { return false; } // a site tab opened before the extension was installed
}

const listTabs = new Set(); // tabs opened only to read the group list

async function handle(message, reportUrl, reportTab) {
  if (message.type === "groups") {
    let taken = false;
    for (const tab of await chrome.tabs.query({ url: SITE + "*" })) {
      if (await ask(tab.id, { type: "groups", groups: message.groups })) taken = true;
    }
    if (taken && listTabs.delete(reportTab)) await chrome.tabs.remove(reportTab);
    return taken;
  }
  if (message.type === "file") {
    // The site takes only files it asked for, so a tab whose file was saved is no longer needed
    const saved = await ask(message.siteTab, { type: "file", reportUrl, data: message.data });
    if (saved) await chrome.tabs.remove(reportTab).catch(() => {});
    return saved;
  }
  for (const tab of await chrome.tabs.query({ url: SITE + "*" })) {
    if (await ask(tab.id, { type: "offer", reportUrl })) return tab.id;
  }
  return 0;
}

// Tabs opened by an extension are not subject to the popup blocker
async function openReports(urls, tab, forList) {
  if (!Array.isArray(urls) || !urls.every(u => typeof u === "string" && u.startsWith(REPORTS))) return false;
  for (const url of urls) {
    const opened = await chrome.tabs.create({ url, active: false, openerTabId: tab.id });
    if (forList) listTabs.add(opened.id);
  }
  return true;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type === "open") {
    if (!sender.tab?.url?.startsWith(SITE)) return false;
    openReports(message.urls, sender.tab, message.forList === true).then(respond, () => respond(false));
    return true;
  }
  if (message.type === "manage") { // a site cannot link to this page, an extension can open it
    if (sender.tab?.url?.startsWith(SITE)) chrome.tabs.create({ url: "chrome://extensions/?id=" + chrome.runtime.id });
    return false;
  }
  const reportUrl = sender.tab?.url;
  if (!reportUrl?.startsWith("https://app.powerbi.com/")) return false;
  handle(message, reportUrl, sender.tab.id).then(respond, () => respond(false));
  return true;
});
