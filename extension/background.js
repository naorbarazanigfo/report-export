"use strict";
// Finds the export site tab that is waiting for this report. The site decides by the report tab's address.
const SITE = "https://naorbarazanigfo.github.io/report-export/*";

async function ask(tabId, message) {
  try { return Boolean(await chrome.tabs.sendMessage(tabId, message)); }
  catch { return false; } // a site tab opened before the extension was installed
}

async function handle(message, reportUrl) {
  if (message.type === "file") return ask(message.siteTab, { type: "file", reportUrl, data: message.data });
  for (const tab of await chrome.tabs.query({ url: SITE })) {
    if (await ask(tab.id, { type: "offer", reportUrl })) return tab.id;
  }
  return 0;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const reportUrl = sender.tab?.url;
  if (!reportUrl?.startsWith("https://app.powerbi.com/")) return false;
  handle(message, reportUrl).then(respond, () => respond(false));
  return true;
});
