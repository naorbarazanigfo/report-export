"use strict";
// Opens report tabs for the export site, and finds the site tab that is waiting for a finished report.
// The site recognizes its own reports by the address of the report tab.
const SITE = "https://naorbarazanigfo.github.io/report-export/";
const REPORTS = "https://app.powerbi.com/groups/me/rdlreports/";

async function ask(tabId, message) {
  try { return Boolean(await chrome.tabs.sendMessage(tabId, message)); }
  catch { return false; } // a site tab opened before the extension was installed
}

async function handle(message, reportUrl) {
  if (message.type === "file") return ask(message.siteTab, { type: "file", reportUrl, data: message.data });
  for (const tab of await chrome.tabs.query({ url: SITE + "*" })) {
    if (await ask(tab.id, { type: "offer", reportUrl })) return tab.id;
  }
  return 0;
}

// Tabs opened by an extension are not subject to the popup blocker
async function openReports(urls, tab) {
  if (!Array.isArray(urls) || !urls.every(u => typeof u === "string" && u.startsWith(REPORTS))) return false;
  for (const url of urls) await chrome.tabs.create({ url, active: false, openerTabId: tab.id });
  return true;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.type === "open") {
    if (!sender.tab?.url?.startsWith(SITE)) return false;
    openReports(message.urls, sender.tab).then(respond, () => respond(false));
    return true;
  }
  const reportUrl = sender.tab?.url;
  if (!reportUrl?.startsWith("https://app.powerbi.com/")) return false;
  handle(message, reportUrl).then(respond, () => respond(false));
  return true;
});
