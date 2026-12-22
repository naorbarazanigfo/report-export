# הגשה לחנות כרום

הקובץ להעלאה: `store/chrome-web-store.zip`. אם הוא חסר, מריצים `py make_zip.py`.

## Store listing

- **Language:** Hebrew
- **Category:** Workflow & Planning (או הקטגוריה הקרובה ביותר לכלי עבודה)
- **Store icon:** `extension/icons/128.png`
- **Screenshot:** `store/screenshot.png`

**Description:**

> שומר דוחות Yearly Report מ-Power BI ישירות לתיקייה שבחרתם.
>
> באתר הייצוא בוחרים קבוצה, חודשים ותיקיית יעד. התוסף פותח את הדוחות במקביל ומעביר כל קובץ שנוצר לאתר, שם הוא נשמר בשם הקבוצה והתאריך, בלי חלון שמירה לכל קובץ.
>
> התוסף מיועד למי שיש לו הרשאה לדוח ב-Power BI. הוא פועל רק ב-Power BI ובאתר הייצוא, ולא שולח מידע לשום שרת. התוסף אינו מוצר של Microsoft.
>
> אתר הייצוא: https://naorbarazanigfo.github.io/report-export/

## Privacy

**Single purpose:**

> Saves Power BI report exports that the user requested on the companion export site to a folder the user chose.

**Host permission justification:**

> app.powerbi.com: opens the requested report tabs, closes them once their file is saved, and reads the address of a report tab, to match an exported file to the user's request. paginated-reports.powerbi.com (content script): receives the exported file from the report viewer. naorbarazanigfo.github.io/report-export: hands that file to the companion site, which saves it to the folder the user chose.

**Remote code:** No, I am not using remote code.

**Data usage:** לסמן `Website content`, כי התוסף מעביר את קובץ הדוח בתוך הדפדפן. לאשר את שלוש ההצהרות שמתחת: אין מכירה, אין שימוש למטרה אחרת ואין שימוש לאשראי.

**Privacy policy URL:** https://naorbarazanigfo.github.io/report-export/privacy.html

## Distribution

- **Visibility:** Unlisted. רק מי שיש לו קישור מוצא את התוסף.

## Test instructions (לבודקים של Google)

> The extension needs an account with access to one private Power BI report, so exporting cannot be tested without it. To see that it is connected, open https://naorbarazanigfo.github.io/report-export/ with the extension installed: the second section shows "התוסף לכרום מחובר" (extension connected). No data leaves the browser.
