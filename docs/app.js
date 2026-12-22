"use strict";
(() => {
  const { useState, useEffect, useRef } = React;
  const html = htm.bind(React.createElement);
  const KEY = "yearly-report-exporter";
  const MONTHS = ["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"];
  const YES_NO = [["1", "כן"], ["0", "לא"]];
  const show = iso => iso ? iso.split("-").reverse().join("/") : "חסר";

  function readSaved() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }

  function Select({ label, value, onChange, options }) {
    return html`<label>${label}
      <select value=${value} onChange=${e => onChange(e.target.value)}>
        ${options.map(([v, text]) => html`<option key=${v} value=${v}>${text}</option>`)}
      </select></label>`;
  }

  function Months({ year, setYear, picked, toggle, clear }) {
    const now = new Date();
    const last = Report.monthEnd(now.getFullYear(), now.getMonth());
    return html`
      <div className="row">
        <button onClick=${() => setYear(year - 1)}>שנה קודמת</button>
        <strong>${year}</strong>
        <button disabled=${year >= now.getFullYear()} onClick=${() => setYear(year + 1)}>שנה הבאה</button>
        <button onClick=${clear}>ניקוי בחירה</button>
      </div>
      <div className="months">
        ${MONTHS.map((name, i) => {
          const end = Report.monthEnd(year, i);
          return html`<button key=${end} disabled=${end > last} aria-pressed=${picked.includes(end)} onClick=${() => toggle(end)}>${name}</button>`;
        })}
      </div>`;
  }

  function ManageGroups({ groups, setGroups, select, say, startOpen }) {
    const [name, setName] = useState("");
    const [id, setId] = useState("");
    const [bulk, setBulk] = useState("");

    function addOne() {
      const parsed = Report.parseId(id);
      if (!name.trim() || !parsed) return say("צריך למלא שם, ומזהה מספרי או קישור מ-Power BI.", true);
      setGroups(Report.merge(groups, [{ name: name.trim(), id: parsed }]));
      select(parsed); setName(""); setId("");
      say("הקבוצה נוספה ונבחרה.");
    }
    function addMany() {
      const { found, total } = Report.parseLines(bulk);
      setGroups(Report.merge(groups, found));
      if (found.length === total) setBulk("");
      say(`נוספו ${found.length} מתוך ${total} שורות.`, found.length < total);
    }
    function saveFile() {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(groups, null, 2)], { type: "application/json" }));
      a.download = "groups.json"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    async function loadFile(e) {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      try {
        const found = Report.cleanGroups(JSON.parse(await file.text()));
        setGroups(Report.merge(groups, found));
        say(`נטענו ${found.length} קבוצות.`, !found.length);
      } catch { say("לא ניתן לקרוא את הקובץ. צריך קובץ שנשמר מהכלי הזה.", true); }
    }

    return html`<details open=${startOpen}>
      <summary>ניהול רשימת הקבוצות</summary>
      <div>
        <label className="gap">טעינת רשימה מקובץ<input type="file" accept=".json" onChange=${loadFile} /></label>
        <div className="grid">
          <label>שם הקבוצה<input value=${name} onChange=${e => setName(e.target.value)} /></label>
          <label>מזהה, או קישור מ-Power BI<input dir="ltr" value=${id} onChange=${e => setId(e.target.value)} /></label>
        </div>
        <p className="note">איך מוצאים מזהה: מציגים דוח של הקבוצה ב-Power BI, בוחרים קובץ ואז צור קישור, ומדביקים כאן את הקישור.</p>
        <div className="row gap"><button onClick=${addOne}>הוספה</button></div>
        <label>הוספת כמה קבוצות יחד: שם ומזהה בכל שורה, אפשר להדביק שתי עמודות מאקסל
          <textarea rows="4" value=${bulk} onChange=${e => setBulk(e.target.value)}></textarea></label>
        <div className="row gap">
          <button onClick=${addMany}>הוספת הרשימה</button>
          <button onClick=${saveFile}>שמירת הרשימה לקובץ</button>
        </div>
        ${groups.length > 0 && html`<details><summary>הסרת קבוצות</summary><div className="row">${groups.map(g => html`
          <button key=${g.id} onClick=${() => setGroups(groups.filter(x => x.id !== g.id))}>הסרת ${g.name}</button>`)}</div></details>`}
        <p className="note">הרשימה נשמרת רק בדפדפן הזה. הקובץ כולל שמות לקוחות, ולכן אין להעלות אותו לגיט או לאתר.</p>
      </div>
    </details>`;
  }

  const TAG = "report-export";
  const ZIP = "https://github.com/naorbarazanigfo/report-export/archive/refs/heads/main.zip";
  const toExtension = message => window.postMessage({ tag: TAG, from: "site", ...message }, location.origin);

  function SaveSettings({ form, set, folder, ready, extension, choose, approve, stop, example }) {
    if (!Saver.supported) return html`<p className="note">שמירה לתיקייה קבועה עובדת רק בכרום או באדג' במחשב.</p>`;
    return html`
      <div className="grid">
        <label>שם הקובץ (ריק: שם הקבוצה)<input value=${form.fileName} onChange=${e => set("fileName")(e.target.value)} /></label>
      </div>
      <p className="note">${example ? html`לדוגמה: <bdi>${example}</bdi>` : "לשם מתווספים החודש והשנה, למשל 11-26."}</p>
      <div className="row gap">
        <button onClick=${choose}>${folder ? "החלפת תיקייה" : "בחירת תיקייה"}</button>
        ${folder && html`<span>תיקייה: <strong><bdi>${folder.name}</bdi></strong></span>`}
        ${folder && !ready && html`<button className="primary" onClick=${approve}>אישור גישה לתיקייה</button>`}
        ${folder && html`<button onClick=${stop}>ביטול השמירה לתיקייה</button>`}
      </div>
      ${extension ? html`<p className="note">התוסף לכרום מחובר.</p>` : html`<details open=${Boolean(folder)}>
        <summary>תוסף לכרום, בהתקנה חד-פעמית: שמירה לתיקייה ופתיחת כמה דוחות בלי אישור</summary>
        <ol>
          <li><a href=${ZIP}>מורידים את הקובץ</a> ומחלצים אותו לתיקייה קבועה.</li>
          <li>פותחים בכרום את הכתובת <bdi>chrome://extensions</bdi> ומפעילים "מצב מפתח".</li>
          <li>לוחצים "טעינת פריט unpacked" ובוחרים את התיקייה <bdi>extension</bdi> מתוך מה שחולץ.</li>
          <li>מרעננים את הדף הזה.</li>
        </ol></details>`}`;
  }

  function App() {
    const [saved] = useState(readSaved);
    const [form, setForm] = useState({ ...Report.DEFAULTS, ...saved.form, fileType: Report.DEFAULTS.fileType });
    const [groups, setGroups] = useState(() => Report.cleanGroups(saved.groups));
    const [startOpen] = useState(!groups.length);
    const [year, setYear] = useState(() => new Date().getFullYear()); // shown in the month grid
    const [picked, setPicked] = useState([]);
    const [msg, setMsg] = useState({ text: "", warn: false });
    const say = (text, warn = false) => setMsg({ text, warn });
    const set = key => value => { setForm(f => ({ ...f, [key]: value })); say(""); };

    const [folder, setFolder] = useState(null);
    const [ready, setReady] = useState(false);
    const [extension, setExtension] = useState(false);
    const [canOpen, setCanOpen] = useState(false); // the extension opens the tabs, so nothing is blocked
    const [done, setDone] = useState({});     // job key -> saved file name
    const pending = useRef(new Map());        // export key -> { done, base, ext, folder }

    useEffect(() => {
      if (!Saver.supported) return;
      Saver.recall().then(async handle => {
        if (!handle) return;
        setFolder(handle);
        setReady(await Saver.allowed(handle));
      }).catch(() => {});
    }, []);

    useEffect(() => {
      async function onMessage(e) {
        if (e.source !== window || e.data?.tag !== TAG || e.data.from !== "extension") return;
        const { type, id, reportUrl, data } = e.data;
        if (type === "ready") { setExtension(true); setCanOpen(Boolean(e.data.canOpen)); return; }
        if (type === "opened") {
          if (!e.data.ok) say("התוסף לא הצליח לפתוח את הכרטיסיות. מרעננים את הדף ומנסים שוב.", true);
          return;
        }
        const key = Report.keyOf(reportUrl);
        const job = pending.current.get(key);
        if (type === "offer") return toExtension({ type: "answer", id, ok: Boolean(job) });
        if (type !== "file") return;
        if (!job) return toExtension({ type: "answer", id, ok: false });
        pending.current.delete(key);
        try {
          const blob = await (await fetch(data)).blob();
          const name = await Saver.save(job.folder, job.base, job.ext, blob);
          setDone(d => ({ ...d, [job.done]: name }));
          toExtension({ type: "answer", id, ok: true });
        } catch {
          say(`לא ניתן לשמור את ${job.base} בתיקייה. הקובץ ירד בהורדה רגילה.`, true);
          toExtension({ type: "answer", id, ok: false });
        }
      }
      window.addEventListener("message", onMessage);
      toExtension({ type: "hello" });
      return () => window.removeEventListener("message", onMessage);
    }, []);

    async function choose() {
      let handle;
      try { handle = await Saver.pick(); } catch { return; } // the user closed the picker
      setFolder(handle); setReady(true); say("");
      Saver.remember(handle).catch(() => {});
    }
    async function approve() {
      const ok = await Saver.allow(folder).catch(() => false);
      setReady(ok);
      say(ok ? "" : "אין גישה לתיקייה. אפשר לאשר שוב או לבחור תיקייה אחרת.", !ok);
    }
    function stop() { setFolder(null); setReady(false); say(""); Saver.forget().catch(() => {}); }

    useEffect(() => {
      try { localStorage.setItem(KEY, JSON.stringify({ groups, form })); }
      catch { say("הדפדפן לא מאפשר לשמור את הבחירות.", true); }
    }, [groups, form]);

    // A remembered group that is no longer listed must not be exported silently
    const active = { ...form, group: groups.some(g => g.id === form.group) ? form.group : "" };
    const jobs = Report.jobs(form, picked);
    const groupName = groups.find(g => g.id === active.group)?.name ?? "";
    const ext = Report.EXTENSIONS[form.fileType];
    const named = job => ext && (form.fileName.trim() || groupName) ? Report.fileBase(form, groupName, job) : "";
    const toggle = end => { setPicked(p => p.includes(end) ? p.filter(x => x !== end) : [...p, end]); say(""); };

    function run(list) {
      const bad = Report.problem(active, list.map(j => j.to));
      if (bad) return say(bad, true);
      const saving = Boolean(folder && ext);
      if (saving && !extension) return say("כדי לשמור לתיקייה צריך להתקין את התוסף. אפשר גם לבטל את השמירה לתיקייה ולהוריד כרגיל.", true);
      if (saving && !ready) return say("צריך לאשר גישה לתיקייה לפני הייצוא.", true);
      let blocked = 0;
      const urls = [];
      for (const job of list) {
        const url = Report.buildUrl(active, job);
        if (canOpen) urls.push(url);
        else {
          const w = window.open(url, "_blank");
          if (!w) { blocked++; continue; }
          w.opener = null;
        }
        if (saving) {
          pending.current.set(Report.keyOf(url), { done: job.key, base: Report.fileBase(active, groupName, job), ext, folder });
          setDone(d => ({ ...d, [job.key]: "" }));
        }
      }
      if (urls.length) toExtension({ type: "open", id: crypto.randomUUID(), urls });
      if (blocked) say(`הדפדפן חסם ${blocked} מתוך ${list.length} כרטיסיות. מאשרים חלונות קופצים בסמל שבשורת הכתובת, או פותחים כל דוח בכפתור שלו.`, true);
      else say(list.length === 1 ? "נפתחה כרטיסייה אחת." : `נפתחו ${list.length} כרטיסיות. ${saving ? "משאירים אותן ואת הדף הזה פתוחים עד שכל הקבצים נשמרים." : "משאירים אותן פתוחות עד סוף ההורדה."}`);
    }

    return html`
      <h1>ייצוא Yearly Report</h1>
      <section>
        <h2>נתוני הדוח</h2>
        <div className="grid">
          <${Select} label="שם קבוצה" value=${active.group} onChange=${set("group")} options=${[["", "בחירת קבוצה"], ...groups.map(g => [g.id, g.name])]} />
          <${Select} label="פורמט דוח" value=${form.reportFormat} onChange=${set("reportFormat")} options=${[["new", "חדש"], ["old", "ישן"]]} />
          <${Select} label="טבלה ראשית לפי" value=${form.mainTableType} onChange=${set("mainTableType")} options=${[["0", "סחיר/לא סחיר"], ["1", "בנקים"], ["2", "שם חשבון"]]} />
          <${Select} label="YTD תיקים סגורים" value=${form.showClosedPortfolios} onChange=${set("showClosedPortfolios")} options=${YES_NO} />
          <fieldset><legend>הסתרת שמות</legend>
            <label className="check"><input type="checkbox" checked=${form.showNames} onChange=${e => set("showNames")(e.target.checked)} />עם שמות</label>
            <label className="check"><input type="checkbox" checked=${form.hideNames} onChange=${e => set("hideNames")(e.target.checked)} />שמות מוסתרים</label>
          </fieldset>
          <${Select} label="בדיקת נתונים" value=${form.qa} onChange=${set("qa")} options=${YES_NO} />
          <${Select} label="מתאריך" value=${form.fromMode} onChange=${set("fromMode")} options=${[["year", `31/12/${String(year - 1).slice(2)}`], ["month", "סוף החודש הקודם"], ["fixed", "תאריך אחר"]]} />
          ${form.fromMode === "fixed" && html`<label>תאריך אחר (סוף חודש)<input type="date" value=${form.fixedDate} onChange=${e => set("fixedDate")(e.target.value)} /></label>`}
          <${Select} label="סוג קובץ" value=${form.fileType} onChange=${set("fileType")} options=${[["PDF", "PDF"], ["EXCELOPENXML", "Excel"], ["WORDOPENXML", "Word"], ["PPTX", "PowerPoint"], ["", "הצגה בלבד, בלי הורדה"]]} />
        </div>
      </section>
      <section>
        <h2>שמירה לתיקייה</h2>
        <${SaveSettings} form=${form} set=${set} folder=${folder} ready=${ready} extension=${extension}
          choose=${choose} approve=${approve} stop=${stop} example=${named(jobs[0] ?? { to: Report.monthEnd(new Date().getFullYear(), new Date().getMonth() - 1), hide: "0" })} />
      </section>
      <section>
        <h2>חודשים לייצוא</h2>
        <${Months} year=${year} setYear=${setYear} picked=${picked} toggle=${toggle} clear=${() => { setPicked([]); say(""); }} />
        ${jobs.length > 0 && html`<div className="scroll"><table>
          <thead><tr><th>מתאריך</th><th>עד תאריך</th><th>יתרות חודש קודם</th><th>שמות</th>${folder && html`<th>קובץ</th>`}<th></th></tr></thead>
          <tbody>${jobs.map(job => {
            const d = Report.dates(form, job.to);
            return html`<tr key=${job.key}><td>${show(d.from)}</td><td>${show(d.to)}</td><td>${show(d.prev)}</td><td>${job.hide === "1" ? "מוסתרים" : "מוצגים"}</td>
              ${folder && html`<td><bdi>${done[job.key] ? "נשמר: " + done[job.key].replace(/\.\w+$/, "") : named(job)}</bdi></td>`}
              <td><button onClick=${() => run([job])}>ייצוא הדוח הזה</button></td></tr>`;
          })}</tbody></table></div>`}
        <div className="row gap"><button className="primary" onClick=${() => run(jobs)}>
          ${jobs.length > 1 ? `ייצוא ${jobs.length} דוחות במקביל` : "ייצוא"}</button></div>
        ${!canOpen && html`<p className="note">לפתיחת כמה דוחות יחד בלי התוסף, פעם אחת בכל מחשב: לוחצים "ייצוא", ואז על סמל החלון החסום בקצה שורת הכתובת, בוחרים לאשר תמיד חלונות קופצים מהאתר ולוחצים "ייצוא" שוב. עם התוסף זה קורה לבד.</p>`}
        <p className=${msg.warn ? "msg warn" : "msg"} role="status">${msg.text}</p>
      </section>
      <section>
        <${ManageGroups} groups=${groups} setGroups=${setGroups} select=${set("group")} say=${say} startOpen=${startOpen} />
      </section>`;
  }

  ReactDOM.createRoot(document.getElementById("root")).render(html`<${App} />`);
})();
