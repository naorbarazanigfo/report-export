"use strict";
// Everything that depends on the Power BI report: its address, parameter names and dates.
const Report = (() => {
  const URL_BASE = "https://app.powerbi.com/groups/me/rdlreports/554fe2af-e124-430b-a889-23c1c6d9676a";
  const DEFAULTS = {
    group: "", reportFormat: "new", showClosedPortfolios: "1",
    showNames: true, hideNames: false, qa: "0", fromMode: "year", fixedDate: "", formats: ["PDF"],
  };
  const pad = n => String(n).padStart(2, "0");

  // month is 0-based and may be -1 for December of the previous year
  function monthEnd(year, month) {
    const d = new Date(year, month + 1, 0);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  // The month ends before a given one, newest first
  function before(to, count) {
    const [y, m] = to.split("-").map(Number);
    return Array.from({ length: count }, (_, i) => monthEnd(y, m - 2 - i));
  }

  function fromDate(form, to) {
    return { year: monthEnd(to.slice(0, 4) - 1, 11), month: before(to, 1)[0], fixed: form.fixedDate }[form.fromMode];
  }

  // "" shows the report without exporting it
  const FORMATS = [
    { id: "PDF", label: "PDF", ext: "pdf" }, { id: "EXCELOPENXML", label: "Excel", ext: "xlsx" },
    { id: "WORDOPENXML", label: "Word", ext: "docx" }, { id: "PPTX", label: "PowerPoint", ext: "pptx" },
    { id: "", label: "הצגה בלבד", ext: "" },
  ];

  // One report per month, per version (names shown or hidden) and per file type.
  // All the reports of a month share its previous balances date: the one chosen in balances, or the month before.
  function jobs(form, months, balances) {
    const versions = [form.showNames && "0", form.hideNames && "1"].filter(Boolean);
    const formats = FORMATS.filter(f => form.formats.includes(f.id));
    return [...months].sort().flatMap(to => versions.flatMap(hide =>
      formats.map(format => ({ to, hide, format, prev: balances[to] ?? before(to, 1)[0], key: `${to}/${hide}/${format.id}` }))));
  }

  function buildUrl(form, { to, prev, hide, format }) {
    const params = [
      ["rp:groupName", form.group], ["rp:from_date", fromDate(form, to)], ["rp:to_date", to], ["rp:prevMonthDate", prev],
      ...["qa", "showClosedPortfolios", "reportFormat", "mainTableType"].map(k => ["rp:" + k, form[k]]),
      ["rp:hideGroupNames", hide],
    ];
    if (format.id) params.push(["rdl:format", format.id]);
    return URL_BASE + "?" + params.map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&");
  }

  const NAME = "{שם}", DATE = "{תאריך}";
  const FILE_NAME = `${NAME} ${DATE}`;

  // "name 11-26" for November 2026 by default, without characters Windows does not allow.
  // With several months the date is always added, so that every file tells its month.
  // A report with hidden names is always "1234 11-26 ללא שמות": the group's number, never a name or edited text.
  function fileBase(group, { to, hide }, template, several) {
    const [y, m] = to.split("-");
    if (hide === "1") return `${group.id} ${m}-${y.slice(2)} ללא שמות`;
    let text = (template ?? "").trim().replace(/\.(pdf|xlsx|docx|pptx)$/i, "") || FILE_NAME;
    if (several && !text.includes(DATE)) text += " " + DATE;
    const fill = t => t.replaceAll(NAME, () => group.name).replaceAll(DATE, `${m}-${y.slice(2)}`)
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").slice(0, 150).replace(/[. ]+$/, "").trim();
    return fill(text) || fill(FILE_NAME);
  }

  // Identifies an export by its report parameters. Power BI adds others of its own to the address.
  function keyOf(url) {
    const params = [...new URL(url).searchParams].filter(([k]) => k.startsWith("rp:") || k === "rdl:format");
    return JSON.stringify(params.sort(([a], [b]) => a < b ? -1 : 1));
  }

  function problem(form, months) {
    if (!form.group) return "צריך לבחור קבוצה.";
    if (!form.showNames && !form.hideNames) return "צריך לסמן לפחות גרסה אחת: עם שמות או שמות מוסתרים.";
    if (!form.formats.length) return "צריך לסמן לפחות סוג קובץ אחד.";
    if (!months.length) return "צריך לבחור לפחות חודש אחד.";
    if (form.fromMode === "fixed") {
      if (!form.fixedDate) return "צריך לבחור תאריך התחלה.";
      const [y, m] = form.fixedDate.split("-").map(Number);
      if (form.fixedDate !== monthEnd(y, m - 1)) return "הדוח מקבל רק תאריכים של סוף חודש. צריך לתקן את תאריך ההתחלה.";
      if (months.some(t => form.fixedDate >= t)) return "תאריך ההתחלה צריך להיות לפני כל החודשים שנבחרו.";
    }
    return "";
  }

  // Saved data and Power BI can hold anything: keep only rows with a name and a numeric id
  function cleanGroups(rows) {
    return (Array.isArray(rows) ? rows : [])
      .map(g => ({ name: String(g?.name ?? "").trim(), id: String(g?.id ?? "").trim() }))
      .filter(g => g.name && /^\d+$/.test(g.id))
      .sort((a, b) => a.name.localeCompare(b.name, "he"));
  }

  return { REPORT: URL_BASE, DEFAULTS, monthEnd, before, fromDate, jobs, buildUrl, FILE_NAME, fileBase, keyOf, FORMATS, problem, cleanGroups };
})();
