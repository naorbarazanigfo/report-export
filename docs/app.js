"use strict";
(() => {
  const { useState, useEffect, useRef } = React;
  const html = htm.bind(React.createElement);
  const KEY = "yearly-report-exporter";
  const LOADED = "yearly-report-groups-loaded"; // the day the group list was last read from Power BI
  const today = () => new Date().toDateString();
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
  const ZIP = "report-export-extension.zip";
  const toExtension = message => window.postMessage({ tag: TAG, from: "site", ...message }, location.origin);

  function Target({ folder, extension, choose, example }) {
    if (!Saver.supported) return html`<p className="note">שמירה אוטומטית לתיקייה עובדת רק בכרום או באדג' במחשב.</p>`;
    return html`
      <div className="row">
        <button className=${folder ? "" : "primary"} onClick=${choose}>${folder ? "החלפת תיקייה" : "בחירת תיקיית יעד"}</button>
        ${folder && html`<span>כל הדוחות יישמרו בתיקייה <strong><bdi>${folder.name}</bdi></strong></span>`}
      </div>
      <p className="note">שם הקובץ הוא שם הקבוצה והתאריך${example && html`, לדוגמה: <bdi>${example}</bdi>`}.</p>
      ${extension ? html`<p className="note">התוסף לכרום מחובר.</p>` : html`
        <p className="msg warn">התוסף לכרום לא מותקן, ובלעדיו אי אפשר לשמור אוטומטית לתיקייה. מתקינים פעם אחת בכל מחשב:</p>
        <p><a className="download" href=${ZIP} download>הורדת התוסף</a></p>
        <ol>
          <li>מורידים את התוסף ומחלצים את הקובץ לתיקייה קבועה (לחיצה ימנית, "חלץ הכל"). לא מוחקים אותה אחרי ההתקנה.</li>
          <li>פותחים בכרום את הכתובת <bdi>chrome://extensions</bdi> ומפעילים "מצב מפתח" (Developer mode).</li>
          <li>לוחצים על הכפתור לטעינת תוסף מתיקייה (Load unpacked) ובוחרים את התיקייה <bdi>report-export-extension</bdi> שבתוכה נמצא הקובץ <bdi>manifest.json</bdi>.</li>
          <li>מרעננים את הדף הזה.</li>
        </ol>`}`;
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
    const [extension, setExtension] = useState(false);
    const [canList, setCanList] = useState(false);   // this extension version can read the group list
    const awaiting = useRef(0);                      // timer while the group list is loading
    const [loading, setLoading] = useState(false);
    const [listMsg, setListMsg] = useState({ text: "", warn: false });
    const note = (text, warn = false) => setListMsg({ text, warn });
    const [done, setDone] = useState({});     // job key -> saved file name
    const pending = useRef(new Map());        // export key -> { done, base, ext, folder }

    useEffect(() => {
      if (!Saver.supported) return;
      Saver.recall().then(handle => handle && setFolder(handle)).catch(() => {});
    }, []);

    useEffect(() => {
      async function onMessage(e) {
        if (e.source !== window || e.data?.tag !== TAG || e.data.from !== "extension") return;
        const { type, id, reportUrl, data } = e.data;
        if (type === "ready") {
          setExtension(true);
          setCanList(Boolean(e.data.groups));
          if (e.data.groups && localStorage.getItem(LOADED) !== today()) requestGroups();
          return;
        }
        if (type === "opened") {
          if (!e.data.ok) say("התוסף לא הצליח לפתוח את הכרטיסיות. מרעננים את הדף ומנסים שוב.", true);
          return;
        }
        if (type === "groups") {
          const found = awaiting.current ? Report.cleanGroups(e.data.groups) : [];
          toExtension({ type: "answer", id, ok: found.length > 0 });
          if (!found.length) return;
          stopWaiting();
          localStorage.setItem(LOADED, today());
          setGroups(current => Report.merge(current, found));
          return setListMsg({ text: `נטענו ${found.length} קבוצות מ-Power BI.`, warn: false });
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

    function stopWaiting() { clearTimeout(awaiting.current); awaiting.current = 0; setLoading(false); }

    function loadGroups() {
      if (!extension) return note("כדי לטעון את הקבוצות צריך להתקין את התוסף, לפי השלבים תחת יעד השמירה.", true);
      if (!canList) return note("צריך לעדכן את התוסף: פותחים chrome://extensions, לוחצים על סמל הרענון בכרטיס שלו ומרעננים את הדף הזה.", true);
      requestGroups();
    }

    // Opens the report without values in the background, where the extension reads the group list
    function requestGroups() {
      if (awaiting.current) return;
      awaiting.current = setTimeout(() => {
        stopWaiting();
        note("הרשימה לא הגיעה. בודקים בכרטיסייה שנפתחה שאתם מחוברים ל-Power BI, ומנסים שוב.", true);
      }, 60000);
      setLoading(true);
      toExtension({ type: "open", id: crypto.randomUUID(), urls: [Report.REPORT], forList: true });
      note("טוען את רשימת הקבוצות מ-Power BI.");
    }

    async function choose() {
      let handle;
      try { handle = await Saver.pick(); } catch { return null; } // the user closed the picker
      setFolder(handle); say("");
      Saver.remember(handle).catch(() => {});
      return handle;
    }

    // The destination is settled before any report opens. Returns null when there is none.
    async function destination() {
      if (!folder) return choose();
      if (await Saver.allowed(folder) || await Saver.allow(folder)) return folder;
      return null;
    }

    useEffect(() => {
      try { localStorage.setItem(KEY, JSON.stringify({ groups, form })); }
      catch { say("הדפדפן לא מאפשר לשמור את הבחירות.", true); }
    }, [groups, form]);

    // A remembered group that is no longer listed must not be exported silently
    const active = { ...form, group: groups.some(g => g.id === form.group) ? form.group : "" };
    const jobs = Report.jobs(form, picked);
    const groupName = groups.find(g => g.id === active.group)?.name ?? "";
    const ext = Report.EXTENSIONS[form.fileType];
    const named = job => groupName ? Report.fileBase(groupName, job) : "";
    const toggle = end => { setPicked(p => p.includes(end) ? p.filter(x => x !== end) : [...p, end]); say(""); };

    async function run(list, plain = false) {
      const bad = Report.problem(active, list.map(j => j.to));
      if (bad) return say(bad, true);
      if (ext && !extension && !plain) return say("כדי לשמור אוטומטית לתיקייה צריך להתקין את התוסף, לפי השלבים תחת יעד השמירה.", true);
      const saving = Boolean(ext && extension);
      const target = saving ? await destination().catch(() => null) : null;
      if (saving && !target) return say("לא נבחרה תיקייה או שלא אושרה גישה אליה, ולכן לא נפתחו דוחות.", true);
      let blocked = 0;
      const urls = [];
      for (const job of list) {
        const url = Report.buildUrl(active, job);
        if (extension) urls.push(url);
        else {
          const w = window.open(url, "_blank");
          if (!w) { blocked++; continue; }
          w.opener = null;
        }
        if (saving) {
          pending.current.set(Report.keyOf(url), { done: job.key, base: Report.fileBase(groupName, job), ext, folder: target });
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
        <div className="row gap">
          <button className=${groups.length > 1 ? "" : "primary"} disabled=${loading} onClick=${loadGroups}>${groups.length > 1 ? "רענון הקבוצות מ-Power BI" : "טעינת הקבוצות מ-Power BI"}</button>
          <span className=${listMsg.warn ? "msg warn" : "msg"} role="status">${listMsg.text}</span>
        </div>
      </section>
      <section>
        <h2>יעד השמירה</h2>
        <${Target} folder=${folder} extension=${extension} choose=${choose} example=${named(jobs[0] ?? { to: Report.monthEnd(new Date().getFullYear(), new Date().getMonth() - 1), hide: "0" })} />
      </section>
      <section>
        <h2>חודשים לייצוא</h2>
        <${Months} year=${year} setYear=${setYear} picked=${picked} toggle=${toggle} clear=${() => { setPicked([]); say(""); }} />
        ${jobs.length > 0 && html`<div className="scroll"><table>
          <thead><tr><th>מתאריך</th><th>עד תאריך</th><th>יתרות חודש קודם</th><th>שמות</th><th>שם הקובץ</th><th></th></tr></thead>
          <tbody>${jobs.map(job => {
            const d = Report.dates(form, job.to);
            return html`<tr key=${job.key}><td>${show(d.from)}</td><td>${show(d.to)}</td><td>${show(d.prev)}</td><td>${job.hide === "1" ? "מוסתרים" : "מוצגים"}</td>
              <td><bdi>${done[job.key] ? "נשמר: " + done[job.key].replace(/\.\w+$/, "") : named(job)}</bdi></td>
              <td><button onClick=${() => run([job])}>ייצוא הדוח הזה</button></td></tr>`;
          })}</tbody></table></div>`}
        <div className="row gap"><button className="primary" onClick=${() => run(jobs)}>
          ${jobs.length > 1 ? `ייצוא ${jobs.length} דוחות במקביל` : "ייצוא"}</button>
          ${!extension && ext && html`<button onClick=${() => run(jobs, true)}>הורדה רגילה, בלי תוסף</button>`}</div>
        ${!extension && html`<p className="note">בלי התוסף כרום שואל על כל קובץ בנפרד, וצריך לאשר פעם אחת פתיחה של כמה דוחות יחד: לוחצים על ההורדה הרגילה, ואז על סמל החלון החסום בקצה שורת הכתובת, בוחרים לאשר תמיד חלונות קופצים מהאתר ולוחצים שוב.</p>`}
        <p className=${msg.warn ? "msg warn" : "msg"} data-main role="status">${msg.text}</p>
      </section>
      <section>
        <${ManageGroups} groups=${groups} setGroups=${setGroups} select=${set("group")} say=${say} startOpen=${startOpen} />
      </section>`;
  }

  ReactDOM.createRoot(document.getElementById("root")).render(html`<${App} />`);
})();
