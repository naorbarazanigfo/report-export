"use strict";
// Everything that depends on the Power BI report: its address, parameter names and dates.
const Report = (() => {
  const URL_BASE = "https://app.powerbi.com/groups/me/rdlreports/554fe2af-e124-430b-a889-23c1c6d9676a";
  const DEFAULTS = {
    group: "", reportFormat: "new", mainTableType: "0", showClosedPortfolios: "1",
    showNames: true, hideNames: false, qa: "0", fromMode: "year", fixedDate: "", fileType: "PDF", fileName: "",
  };
  const pad = n => String(n).padStart(2, "0");

  // month is 0-based and may be -1 for December of the previous year
  function monthEnd(year, month) {
    const d = new Date(year, month + 1, 0);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function dates(form, to) {
    const [y, m] = to.split("-").map(Number);
    const prev = monthEnd(y, m - 2);
    const from = { year: monthEnd(y - 1, 11), month: prev, fixed: form.fixedDate }[form.fromMode];
    return { from, to, prev };
  }

  // One report per month and per version: names shown, names hidden, or both
  function jobs(form, months) {
    const versions = [form.showNames && "0", form.hideNames && "1"].filter(Boolean);
    return [...months].sort().flatMap(to => versions.map(hide => ({ to, hide, key: `${to}/${hide}` })));
  }

  function buildUrl(form, { to, hide }) {
    const d = dates(form, to);
    const params = [
      ["rp:groupName", form.group], ["rp:from_date", d.from], ["rp:to_date", d.to], ["rp:prevMonthDate", d.prev],
      ...["qa", "showClosedPortfolios", "reportFormat", "mainTableType"].map(k => ["rp:" + k, form[k]]),
      ["rp:hideGroupNames", hide],
    ];
    if (form.fileType) params.push(["rdl:format", form.fileType]);
    return URL_BASE + "?" + params.map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
  }

  const EXTENSIONS = { PDF: "pdf", EXCELOPENXML: "xlsx", WORDOPENXML: "docx", PPTX: "pptx" };

  // "name 11-26" for November 2026, without characters Windows does not allow
  function fileBase(form, groupName, { to, hide }) {
    const [y, m] = to.split("-");
    const name = (form.fileName.trim() || groupName).replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").trim();
    return `${name} ${m}-${y.slice(2)}${hide === "1" ? " ללא שמות" : ""}`;
  }

  // Identifies an export by its report parameters. Power BI adds others of its own to the address.
  function keyOf(url) {
    const params = [...new URL(url).searchParams].filter(([k]) => k.startsWith("rp:") || k === "rdl:format");
    return JSON.stringify(params.sort(([a], [b]) => a < b ? -1 : 1));
  }

  function problem(form, months) {
    if (!form.group) return "צריך לבחור קבוצה. אם היא לא ברשימה, מוסיפים אותה למטה.";
    if (!form.showNames && !form.hideNames) return "צריך לסמן לפחות גרסה אחת: עם שמות או שמות מוסתרים.";
    if (!months.length) return "צריך לבחור לפחות חודש אחד.";
    if (form.fromMode === "fixed") {
      if (!form.fixedDate) return "צריך לבחור תאריך התחלה.";
      const [y, m] = form.fixedDate.split("-").map(Number);
      if (form.fixedDate !== monthEnd(y, m - 1)) return "הדוח מקבל רק תאריכים של סוף חודש. צריך לתקן את תאריך ההתחלה.";
      if (months.some(t => form.fixedDate >= t)) return "תאריך ההתחלה צריך להיות לפני כל החודשים שנבחרו.";
    }
    return "";
  }

  // Accepts a bare numeric id or a Power BI link that contains rp:groupName
  function parseId(text) {
    const t = String(text ?? "").trim();
    if (/^\d+$/.test(t)) return t;
    try {
      const v = new URL(t).searchParams.get("rp:groupName");
      return /^\d+$/.test(v) ? v : "";
    } catch { return ""; }
  }

  // One group per line: name, then id (tab, comma or spaces between them)
  function parseLines(text) {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    const found = lines.map(l => l.match(/^(.*\S)[\s,;]+(\d+)\s*$/)).filter(Boolean)
      .map(m => ({ name: m[1].replace(/[,;]+$/, "").trim(), id: m[2] })).filter(g => g.name);
    return { found, total: lines.length };
  }

  // Saved data and files can hold anything: keep only rows with a name and a numeric id
  function cleanGroups(rows) {
    return (Array.isArray(rows) ? rows : [])
      .map(g => ({ name: String(g?.name ?? "").trim(), id: parseId(g?.id) })).filter(g => g.name && g.id);
  }

  // Later lists win when the same id appears twice
  function merge(...lists) {
    const byId = new Map(lists.flat().map(g => [g.id, g]));
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "he"));
  }

  return { DEFAULTS, monthEnd, dates, jobs, buildUrl, fileBase, keyOf, EXTENSIONS, problem, parseId, parseLines, cleanGroups, merge };
})();
