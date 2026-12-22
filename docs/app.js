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

  function Select({ label, value, onChange, options, disabled }) {
    return html`<label>${label}
      <select value=${value} disabled=${disabled} onChange=${e => onChange(e.target.value)}>
        ${options.map(([v, text]) => html`<option key=${v} value=${v}>${text}</option>`)}
      </select></label>`;
  }

  // A text box that filters the groups by any part of the name
  function GroupPicker({ groups, value, onChange }) {
    const [text, setText] = useState(null); // null: not typing, the chosen name is shown
    const [at, setAt] = useState(0);
    const list = useRef(null);
    const chosen = groups.find(g => g.id === value)?.name ?? "";
    const open = text !== null;
    const names = new Map();
    for (const g of groups) names.set(g.name, (names.get(g.name) ?? 0) + 1);
    const words = (text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const found = open ? groups.filter(g => words.every(w => g.name.toLowerCase().includes(w))) : [];

    useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: "nearest" }); }, [at, open]);

    function pick(group) { onChange(group.id); setText(null); }
    function onKeyDown(e) {
      if (e.key === "Escape") return setText(null);
      if (e.key === "Enter" && open) { e.preventDefault(); if (found[at]) pick(found[at]); return; }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      if (!open) { setText(""); setAt(0); } else setAt(Math.max(0, Math.min(found.length - 1, at + step)));
    }

    return html`<div className="picker">
      <label>שם קבוצה
        <input role="combobox" aria-expanded=${open} aria-controls="group-list" aria-autocomplete="list" autoComplete="off"
          aria-activedescendant=${open && found[at] ? "group-" + found[at].id : undefined}
          placeholder=${open && chosen ? chosen : "מקלידים שם לקוח"} value=${text ?? chosen}
          onFocus=${() => { setText(""); setAt(0); }} onClick=${() => { if (!open) { setText(""); setAt(0); } }}
          onChange=${e => { setText(e.target.value); setAt(0); }}
          onBlur=${() => setText(null)} onKeyDown=${onKeyDown} /></label>
      ${open && html`<ul id="group-list" role="listbox" aria-label="קבוצות" ref=${list} onMouseDown=${e => e.preventDefault()}>
        ${found.map((g, i) => html`<li key=${g.id} id=${"group-" + g.id} role="option" aria-selected=${i === at}
          onClick=${() => pick(g)}><bdi>${g.name}</bdi>${names.get(g.name) > 1 && html` <small>${g.id}</small>`}</li>`)}
        ${!found.length && html`<li className="none">${groups.length ? "לא נמצאה קבוצה בשם הזה" : "הרשימה עוד לא נטענה מ-Power BI"}</li>`}
      </ul>`}
    </div>`;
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

  const TAG = "report-export";
  const ZIP = "report-export-extension.zip?v=" + EXTENSION_VERSION;
  const WAIT = 10 * 60 * 1000; // after this a report is listed as not saved
  const toExtension = message => window.postMessage({ tag: TAG, from: "site", ...message }, location.origin);

  // Chrome does not let a site link to its extensions page: the extension opens it, or the address is copied
  function ExtensionsPage({ canOpen }) {
    const [copied, setCopied] = useState("");
    async function copy() {
      try { await navigator.clipboard.writeText("chrome://extensions"); setCopied("הכתובת הועתקה. מדביקים אותה בשורת הכתובת של כרטיסייה חדשה."); }
      catch { setCopied("מקלידים את הכתובת בשורת הכתובת של כרטיסייה חדשה."); }
    }
    return html`<span className="page">
      ${canOpen ? html`<button onClick=${() => toExtension({ type: "manage" })}>פתיחת דף התוספים</button>`
        : html`<bdi>chrome://extensions</bdi> <button onClick=${copy}>העתקת הכתובת</button> ${copied}`}</span>`;
  }

  function Target({ folder, extension, outdated, canOpen, choose, example, fileName, setFileName, disabled }) {
    if (!Saver.supported) return html`<p className="note">שמירה אוטומטית לתיקייה עובדת רק בכרום או באדג' במחשב.</p>`;
    return html`
      <div className="row">
        <button className=${folder ? "" : "primary"} onClick=${choose}>${folder ? "החלפת תיקייה" : "בחירת תיקיית יעד"}</button>
        ${folder && html`<span>כל הדוחות יישמרו בתיקייה <strong><bdi>${folder.name}</bdi></strong></span>`}
      </div>
      <p className="hint">אחרי הבחירה כרום ישאל אם לאפשר לאתר לערוך קבצים בתיקייה. זה רק כדי לשמור בה את הדוחות, אז לוחצים <strong>"זה בסדר"</strong>.</p>
      <div className="row file-name">
        <label>שם קובץ<input value=${fileName ?? Report.FILE_NAME} disabled=${disabled} onChange=${e => setFileName(e.target.value)} onBlur=${() => { if (fileName !== undefined && !fileName.trim()) setFileName(undefined); }} /></label>
        ${fileName !== undefined && fileName !== Report.FILE_NAME && html`<button onClick=${() => setFileName(undefined)}>חזרה לברירת המחדל</button>`}
      </div>
      <p className="note">${disabled ? "אחרי שבוחרים קבוצה אפשר לערוך את שם הקובץ." : html`במקום <bdi>{שם}</bdi> ו-<bdi>{תאריך}</bdi> נכנסים שם הקבוצה והחודש. הקובץ יישמר בשם: <strong><bdi>${example}</bdi></strong>. דוח עם שמות מוסתרים נשמר תמיד עם קוד הקבוצה במקום השם.`}</p>
      ${canOpen && html`<p><${ExtensionsPage} canOpen=${true} /></p>`}
      <p className=${extension ? "note" : "msg warn"}>${extension ? "התוסף לכרום מחובר." : "התוסף לכרום לא מותקן, ובלעדיו אי אפשר לשמור אוטומטית לתיקייה."}</p>
      ${outdated && html`<p className="msg warn">יש גרסה חדשה של התוסף: <bdi>${EXTENSION_VERSION}</bdi>. מעדכנים לפי ההוראות למטה. <${ExtensionsPage} canOpen=${canOpen} /></p>`}
      <details key=${extension + "/" + outdated} open=${!extension || outdated}>
        <summary>איך מתקינים או מעדכנים את התוסף (גרסה אחרונה: <bdi>${EXTENSION_VERSION}</bdi>)</summary>
        <div>
          <a className="download" href=${ZIP} download="report-export-extension.zip">הורדת התוסף, גרסה <bdi>${EXTENSION_VERSION}</bdi></a>
          <p><strong>התקנה, פעם אחת בכל מחשב</strong></p>
          <ol>
            <li>לוחצים על הכפתור "הורדת התוסף".</li>
            <li>בתיקיית ההורדות לוחצים על הקובץ לחיצה ימנית, בוחרים "חלץ הכל" ומחלצים לתיקייה קבועה. לא מוחקים אותה אחרי ההתקנה.</li>
            <li>פותחים את דף התוספים של כרום: <${ExtensionsPage} canOpen=${canOpen} /></li>
            <li>מפעילים את המתג "מצב מפתח" (Developer mode) בפינה העליונה.</li>
            <li>גוררים אל הדף הזה את התיקייה הפנימית <bdi>report-export-extension</bdi>, זו שרואים בתוכה את הקובץ <bdi>manifest.json</bdi>. אפשר גם ללחוץ על "טעינת פריט Unpacked" ולבחור אותה.</li>
            <li>חוזרים לאתר ומרעננים. צריך להופיע כאן "התוסף לכרום מחובר".</li>
          </ol>
          <p className="note">מופיעה שגיאה שאין קובץ מניפסט? נבחרה תיקייה חיצונית מדי. נכנסים תיקייה אחת פנימה ובוחרים שוב.</p>
          <p><strong>עדכון, כשיוצאת גרסה חדשה</strong></p>
          <ol>
            <li>מורידים את התוסף בכפתור שלמעלה ומחלצים אותו לאותה תיקייה, במקום הקבצים הקודמים.</li>
            <li>בדף התוספים לוחצים על החץ העגול בכרטיס "Yearly Report" ובודקים שמופיעה גרסה <bdi>${EXTENSION_VERSION}</bdi>.</li>
            <li>חוזרים לאתר ומרעננים.</li>
          </ol>
        </div>
      </details>`;
  }

  function App({ leave }) {
    const [saved] = useState(readSaved);
    const [form, setForm] = useState({ ...Report.DEFAULTS, ...saved.form, formats: Report.DEFAULTS.formats });
    const [groups, setGroups] = useState(() => Report.cleanGroups(saved.groups));
    const [byGroup, setByGroup] = useState(() => ({ ...saved.byGroup })); // group id -> { mainTableType, fileName }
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
    const pending = useRef(new Map());        // export key -> { done, base, label, ext, folder }
    const [canOpen, setCanOpen] = useState(false);   // this extension version can open the extensions page
    const [busy, setBusy] = useState(false);
    const batch = useRef({ active: new Map(), total: 0, saved: 0, failed: [] }); // progress of the current export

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
          setCanOpen(Boolean(e.data.manage));
          if (e.data.groups && localStorage.getItem(LOADED) !== today()) requestGroups();
          return;
        }
        if (type === "opened") {
          if (e.data.ok) return;
          if (batch.current.active.has(id)) return settle(id, false);
          return say("התוסף לא הצליח לפתוח את הכרטיסיות. מרעננים את הדף ומנסים שוב.", true);
        }
        if (type === "groups") {
          const found = awaiting.current ? Report.cleanGroups(e.data.groups) : [];
          toExtension({ type: "answer", id, ok: found.length > 0 });
          if (!found.length) return;
          stopWaiting();
          localStorage.setItem(LOADED, today());
          setGroups(found);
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
          settle(key, true, job.label);
        } catch {
          toExtension({ type: "answer", id, ok: false });
          settle(key, false);
        }
      }
      window.addEventListener("message", onMessage);
      toExtension({ type: "hello" });
      return () => {
        window.removeEventListener("message", onMessage);
        batch.current.active.forEach(report => clearTimeout(report.timer));
      };
    }, []);

    // Opens all the reports at once. The extension closes each tab when its file was saved.
    function open(reports) {
      const b = batch.current;
      if (!b.active.size) Object.assign(b, { total: 0, saved: 0, failed: [] });
      for (const { key, url, label } of reports) {
        if (b.active.has(key)) clearTimeout(b.active.get(key).timer); // asked for again, probably because its tab is stuck
        else if (b.failed.includes(label)) b.failed = b.failed.filter(l => l !== label);
        else b.total++;
        b.active.set(key, { label, timer: setTimeout(() => settle(key, false), WAIT) });
        toExtension({ type: "open", id: key, urls: [url] });
      }
      report();
    }

    function settle(key, ok, label) {
      const b = batch.current;
      const waiting = b.active.get(key);
      if (waiting) {
        clearTimeout(waiting.timer);
        b.active.delete(key);
        if (ok) b.saved++; else b.failed.push(waiting.label);
      } else if (ok && b.failed.includes(label)) { // it was late, but it arrived
        b.failed = b.failed.filter(l => l !== label);
        b.saved++;
      } else return;
      report();
    }

    function report() {
      const { active, total, saved, failed } = batch.current;
      setBusy(active.size > 0);
      if (active.size) say(`נשמרו ${saved} מתוך ${total} דוחות. משאירים את הדף הזה פתוח עד הסוף.`);
      else if (failed.length) say(`נשמרו ${saved} מתוך ${total} דוחות. לא נשמרו בתיקייה: ${failed.join(", ")}. בודקים בכרטיסיות שנשארו פתוחות ובתיקיית ההורדות.`, true);
      else say(total === 1 ? "הדוח נשמר." : `כל ${total} הדוחות נשמרו.`);
    }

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
      try { localStorage.setItem(KEY, JSON.stringify({ groups, form, byGroup })); }
      catch { say("הדפדפן לא מאפשר לשמור את הבחירות.", true); }
    }, [groups, form, byGroup]);

    // A remembered group that is no longer listed must not be exported silently
    const group = groups.some(g => g.id === form.group) ? form.group : "";
    const own = byGroup[group] ?? {};
    const active = { ...form, group, mainTableType: own.mainTableType ?? "0" };
    const setOwn = key => value => { setByGroup(all => ({ ...all, [group]: { ...all[group], [key]: value } })); setDone({}); say(""); };
    const jobs = Report.jobs(form, picked);
    const chosen = groups.find(g => g.id === group);
    const exporting = jobs.some(j => j.format.id);
    const named = job => chosen ? Report.fileBase(chosen, job, own.fileName, picked.length > 1) : "";
    const toggle = end => { setPicked(p => p.includes(end) ? p.filter(x => x !== end) : [...p, end]); say(""); };

    async function run(list, plain = false) {
      const bad = Report.problem(active, list.map(j => j.to));
      if (bad) return say(bad, true);
      const files = list.some(j => j.format.id);
      if (files && !extension && !plain) return say("כדי לשמור אוטומטית לתיקייה צריך להתקין את התוסף, לפי השלבים תחת יעד השמירה.", true);
      const saving = files && extension;
      const target = saving ? await destination().catch(() => null) : null;
      if (saving && !target) return say("לא נבחרה תיקייה או שלא אושרה גישה אליה, ולכן לא נפתחו דוחות.", true);
      let blocked = 0;
      const urls = [], reports = [];
      for (const job of list) {
        const url = Report.buildUrl(active, job);
        if (extension && !job.format.id) urls.push(url);
        else if (!extension) {
          const w = window.open(url, "_blank");
          if (!w) { blocked++; continue; }
          w.opener = null;
        }
        if (saving && job.format.id) {
          const key = Report.keyOf(url), label = `${named(job)} (${job.format.label})`;
          reports.push({ key, url, label });
          pending.current.set(key, { done: `${group}/${job.key}`, base: named(job), label, ext: job.format.ext, folder: target });
          setDone(d => ({ ...d, [`${group}/${job.key}`]: "" }));
        }
      }
      if (urls.length) toExtension({ type: "open", id: crypto.randomUUID(), urls });
      if (reports.length) return open(reports);
      if (blocked) say(`הדפדפן חסם ${blocked} מתוך ${list.length} כרטיסיות. מאשרים חלונות קופצים בסמל שבשורת הכתובת, או פותחים כל דוח בכפתור שלו.`, true);
      else say(list.length === 1 ? "נפתחה כרטיסייה אחת." : `נפתחו ${list.length} כרטיסיות.${files ? " משאירים אותן פתוחות עד סוף ההורדה." : ""}`);
    }

    return html`
      <div className="row top"><h1>ייצוא Yearly Report</h1><button onClick=${leave}>התנתקות</button></div>
      <section>
        <h2>נתוני הדוח</h2>
        <div className="grid">
          <${GroupPicker} groups=${groups} value=${active.group} onChange=${set("group")} />
          <${Select} label="פורמט דוח" value=${form.reportFormat} onChange=${set("reportFormat")} options=${[["new", "חדש"], ["old", "ישן"]]} />
          <${Select} label="טבלה ראשית לפי" value=${active.mainTableType} disabled=${!group} onChange=${setOwn("mainTableType")} options=${[["0", "סחיר/לא סחיר"], ["1", "בנקים"], ["2", "שם חשבון"]]} />
          <${Select} label="YTD תיקים סגורים" value=${form.showClosedPortfolios} onChange=${set("showClosedPortfolios")} options=${YES_NO} />
          <fieldset><legend>הסתרת שמות</legend>
            <label className="check"><input type="checkbox" checked=${form.showNames} onChange=${e => set("showNames")(e.target.checked)} />עם שמות</label>
            <label className="check"><input type="checkbox" checked=${form.hideNames} onChange=${e => set("hideNames")(e.target.checked)} />שמות מוסתרים</label>
          </fieldset>
          <${Select} label="בדיקת נתונים" value=${form.qa} onChange=${set("qa")} options=${YES_NO} />
          <${Select} label="מתאריך" value=${form.fromMode} onChange=${set("fromMode")} options=${[["year", `31/12/${String(year - 1).slice(2)}`], ["month", "סוף החודש הקודם"], ["fixed", "תאריך אחר"]]} />
          ${form.fromMode === "fixed" && html`<label>תאריך אחר (סוף חודש)<input type="date" value=${form.fixedDate} onChange=${e => set("fixedDate")(e.target.value)} /></label>`}
          <fieldset><legend>סוג קובץ</legend>
            ${Report.FORMATS.map(({ id, label }) => html`<label key=${id} className="check"><input type="checkbox" checked=${form.formats.includes(id)}
              onChange=${e => set("formats")(e.target.checked ? [...form.formats, id] : form.formats.filter(f => f !== id))} />${label}</label>`)}
          </fieldset>
        </div>
        <div className="row gap">
          <button className=${groups.length ? "" : "primary"} disabled=${loading} onClick=${loadGroups}>${groups.length ? "רענון הקבוצות מ-Power BI" : "טעינת הקבוצות מ-Power BI"}</button>
          <span className=${listMsg.warn ? "msg warn" : "msg"} role="status">${listMsg.text}</span>
        </div>
      </section>
      <section>
        <h2>יעד השמירה</h2>
        <${Target} folder=${folder} extension=${extension} outdated=${extension && !canOpen} canOpen=${canOpen} choose=${choose} disabled=${!group} fileName=${own.fileName} setFileName=${setOwn("fileName")} example=${named(jobs[0] ?? { to: Report.monthEnd(new Date().getFullYear(), new Date().getMonth() - 1), hide: "0" })} />
      </section>
      <section>
        <h2>חודשים לייצוא</h2>
        <${Months} year=${year} setYear=${setYear} picked=${picked} toggle=${toggle} clear=${() => { setPicked([]); say(""); }} />
        ${jobs.length > 0 && html`<div className="scroll"><table>
          <thead><tr><th>מתאריך</th><th>עד תאריך</th><th>יתרות חודש קודם</th><th>שמות</th><th>סוג</th><th>שם הקובץ</th><th></th></tr></thead>
          <tbody>${jobs.map(job => {
            const d = Report.dates(form, job.to);
            const saved = done[`${group}/${job.key}`];
            return html`<tr key=${job.key}><td>${show(d.from)}</td><td>${show(d.to)}</td><td>${show(d.prev)}</td><td>${job.hide === "1" ? "מוסתרים" : "מוצגים"}</td><td>${job.format.label}</td>
              <td><bdi>${saved ? "נשמר: " + saved.replace(/\.\w+$/, "") : named(job)}</bdi></td>
              <td><button onClick=${() => run([job])}>ייצוא הדוח הזה</button></td></tr>`;
          })}</tbody></table></div>`}
        <div className="row gap"><button className="primary" disabled=${busy} onClick=${() => run(jobs)}>
          ${jobs.length > 1 ? `ייצוא ${jobs.length} דוחות במקביל` : "ייצוא"}</button>
          ${!extension && exporting && html`<button onClick=${() => run(jobs, true)}>הורדה רגילה, בלי תוסף</button>`}</div>
        ${!extension && html`<p className="note">בלי התוסף כרום שואל על כל קובץ בנפרד, וצריך לאשר פעם אחת פתיחה של כמה דוחות יחד: לוחצים על ההורדה הרגילה, ואז על סמל החלון החסום בקצה שורת הכתובת, בוחרים לאשר תמיד חלונות קופצים מהאתר ולוחצים שוב.</p>`}
        <p className=${msg.warn ? "msg warn" : "msg"} data-main role="status">${msg.text}</p>
      </section>`;
  }

  function Entrance() {
    const [inside, setInside] = useState(Gate.passed);
    const [code, setCode] = useState("");
    const [checking, setChecking] = useState(false);
    const [error, setError] = useState("");

    // Signing out in one tab signs out the others
    useEffect(() => {
      const onStorage = () => { if (!Gate.passed()) setInside(false); };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }, []);

    // Also removes the client names, the settings and the chosen folder from this browser.
    // The main table of each group stays: it is kept by group number, without a name.
    function leave() {
      Gate.leave();
      const byGroup = Object.fromEntries(Object.entries(readSaved().byGroup ?? {})
        .filter(([, own]) => own.mainTableType).map(([id, own]) => [id, { mainTableType: own.mainTableType }]));
      localStorage.setItem(KEY, JSON.stringify({ byGroup }));
      localStorage.removeItem(LOADED);
      if (Saver.supported) Saver.remember(null).catch(() => {});
      setCode(""); setChecking(false); setError(""); setInside(false);
    }

    if (inside) return html`<${App} leave=${leave} />`;

    async function submit(e) {
      e.preventDefault();
      setChecking(true); setError("");
      try {
        if (await Gate.enter(code)) return setInside(true);
        setError("הקוד שגוי."); setCode("");
      } catch { setError("לא ניתן לבדוק את הקוד. פותחים את האתר בכרום מעודכן."); }
      setChecking(false);
    }
    return html`
      <h1>ייצוא Yearly Report</h1>
      <section><form onSubmit=${submit}>
        <label>קוד כניסה<input className="code" type="password" inputMode="numeric" autoComplete="off" autoFocus value=${code} onChange=${e => setCode(e.target.value)} /></label>
        <div className="row gap"><button className="primary" disabled=${checking || !code.trim()}>כניסה</button>
          <span className="msg warn" role="status">${error}</span></div>
      </form></section>`;
  }

  ReactDOM.createRoot(document.getElementById("root")).render(html`<${Entrance} />`);
})();
