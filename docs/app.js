"use strict";
(() => {
  const { useState, useEffect } = React;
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

  function Months({ picked, toggle, clear }) {
    const now = new Date();
    const [year, setYear] = useState(now.getFullYear());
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

  function App() {
    const [saved] = useState(readSaved);
    const [form, setForm] = useState({ ...Report.DEFAULTS, ...saved.form });
    const [groups, setGroups] = useState(() => Report.cleanGroups(saved.groups));
    const [startOpen] = useState(!groups.length);
    const [picked, setPicked] = useState([]);
    const [msg, setMsg] = useState({ text: "", warn: false });
    const say = (text, warn = false) => setMsg({ text, warn });
    const set = key => value => { setForm(f => ({ ...f, [key]: value })); say(""); };

    useEffect(() => {
      try { localStorage.setItem(KEY, JSON.stringify({ groups, form })); }
      catch { say("הדפדפן לא מאפשר לשמור את הבחירות.", true); }
    }, [groups, form]);

    // A remembered group that is no longer listed must not be exported silently
    const active = { ...form, group: groups.some(g => g.id === form.group) ? form.group : "" };
    const months = [...picked].sort();
    const toggle = end => { setPicked(p => p.includes(end) ? p.filter(x => x !== end) : [...p, end]); say(""); };

    function run(list) {
      const bad = Report.problem(active, list);
      if (bad) return say(bad, true);
      let blocked = 0;
      for (const to of list) {
        const w = window.open(Report.buildUrl(active, to), "_blank");
        if (w) w.opener = null; else blocked++;
      }
      if (blocked) say(`הדפדפן חסם ${blocked} מתוך ${list.length} כרטיסיות. מאשרים חלונות קופצים בסמל שבשורת הכתובת, או פותחים כל חודש בכפתור שלו.`, true);
      else say(list.length === 1 ? "נפתחה כרטיסייה אחת." : `נפתחו ${list.length} כרטיסיות. משאירים אותן פתוחות עד סוף ההורדה.`);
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
          <${Select} label="הסתרת שמות" value=${form.hideGroupNames} onChange=${set("hideGroupNames")} options=${YES_NO} />
          <${Select} label="בדיקת נתונים" value=${form.qa} onChange=${set("qa")} options=${YES_NO} />
          <${Select} label="מתאריך" value=${form.fromMode} onChange=${set("fromMode")} options=${[["year", "סוף השנה הקודמת"], ["month", "סוף החודש הקודם"], ["fixed", "תאריך קבוע"]]} />
          ${form.fromMode === "fixed" && html`<label>תאריך קבוע (סוף חודש)<input type="date" value=${form.fixedDate} onChange=${e => set("fixedDate")(e.target.value)} /></label>`}
          <${Select} label="סוג קובץ" value=${form.fileType} onChange=${set("fileType")} options=${[["PDF", "PDF"], ["EXCELOPENXML", "Excel"], ["WORDOPENXML", "Word"], ["PPTX", "PowerPoint"], ["", "הצגה בלבד, בלי הורדה"]]} />
        </div>
      </section>
      <section>
        <h2>חודשים לייצוא</h2>
        <${Months} picked=${picked} toggle=${toggle} clear=${() => { setPicked([]); say(""); }} />
        ${months.length > 0 && html`<div className="scroll"><table>
          <thead><tr><th>מתאריך</th><th>עד תאריך</th><th>יתרות חודש קודם</th><th></th></tr></thead>
          <tbody>${months.map(to => {
            const d = Report.dates(form, to);
            return html`<tr key=${to}><td>${show(d.from)}</td><td>${show(d.to)}</td><td>${show(d.prev)}</td>
              <td><button onClick=${() => run([to])}>ייצוא החודש הזה</button></td></tr>`;
          })}</tbody></table></div>`}
        <div className="row gap"><button className="primary" onClick=${() => run(months)}>
          ${months.length > 1 ? `ייצוא ${months.length} חודשים במקביל` : "ייצוא"}</button></div>
        <p className=${msg.warn ? "msg warn" : "msg"} role="status">${msg.text}</p>
      </section>
      <section>
        <${ManageGroups} groups=${groups} setGroups=${setGroups} select=${set("group")} say=${say} startOpen=${startOpen} />
      </section>`;
  }

  ReactDOM.createRoot(document.getElementById("root")).render(html`<${App} />`);
})();
