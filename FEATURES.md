# Verified feature inventory

Source of truth: the app code at `C:\attendance` , read on 2026-11-29 and re-checked the same evening against branch `feature/premium-ui`, commit `558e809`. Uncommitted work in progress (charts.js, tokens.css) is not counted.
Every entry was checked against the code, not the README. `server.js:NNN` points to the line where the route or logic starts.
The app's own test suite was run against an in-memory database: **396 passed, 0 failed, 1 skipped**.

**Status key**
- **Built**: works in the code today.
- **Partial**: some of it exists, with a gap that matters for marketing.
- **Not built**: no code for it.

**Roles**
- **Staff**: everyone.
- **Manager**: own department only, enforced by `inScope()` and `scopeOf()` at `server.js` ~130.
- **HR**: all staff, departments, shifts and reports.
- **Admin**: everything.

Sidebar visibility is set in `public/app.js` (the `tabs` list):
- Everyone sees Scan, Corrections and Profile.
- Managers, HR and admins also see Dashboard, Monthly, Staff and Roster.
- HR and admins also see Departments and Shifts.
- Only admins see Entrance QR, Audit log, Messages and Settings.

---

## 1. Sidebar modules

| Module | What it does | Roles | Evidence | Status |
|---|---|---|---|---|
| **Scan** | Staff scan the entrance QR code with their own phone to sign in, then scan again to sign out. The screen shows their last 14 days. | All | `POST /api/scan` server.js:480, `GET /api/my` :503, `public/app.js` (vMe) | Built |
| **Corrections** | Staff ask to fix a day from the last 31 days, giving a reason. Their manager, HR or an admin approves (which applies the times) or rejects with a note. | Request: all. Decide: manager (own dept), HR, admin. No one decides their own request except an admin. | `/api/corrections*` :781–826 | Built |
| **Profile** | Change your own PIN, add and confirm an email address, set your birthday (month and day), read or delete your private reflection answers, and set up two-step login (admin and HR). | All (two-step login: admin and HR) | `/api/pin` :470, `/api/me/email` :857, `/api/me/birthday` :935, `/api/reflections/mine` :931, `/api/2fa*` :443, `public/engage.js` | Built |
| **Dashboard** | Live view of any date: present, absent, on time, late, working now and total hours. It also has a department table, a feed of recent sign-ins and sign-outs, charts (hours by department, sign-ins by hour) and an edit button per row. It refreshes every 15 seconds. | Manager (own dept), HR, admin | `GET /api/attendance` :514, `PUT`/`DELETE /api/attendance` :526/:536, `public/charts.js`, `public/app.js` (vDash) | Built |
| **Monthly** | Report for a month or any date range up to 366 days, filtered by department and shift. It shows days present, hours, average per day, late days, overtime, missing sign-outs and attendance %. Downloads as CSV, Excel or PDF. | Manager (own dept), HR, admin | `GET /api/report` :573, `GET /api/report/:format` :584, `reports.js` | Built |
| **Staff** | Add people with name, phone, Staff ID, PIN, role, department, default shift, email and birthday. Edit them, reset a PIN, reset two-step login (admin only) and deactivate (history is kept). | View: manager (own dept), HR, admin. Change: HR and admin. Only an admin can create or change HR or admin accounts. Managers can set a person's default shift. | `/api/staff*` :621–674, `/api/staff/:id/shift` :735, `public/staff.js` | Built |
| **Roster** | Weekly plan of who works which shift. A week can be copied, or rotated so Morning and Afternoon swap. | Manager (own dept), HR, admin | `/api/roster*` :744–780 | Built |
| **Departments** | Create departments with optional start time, end time and grace minutes that override the company hours. | HR, admin | `/api/departments*` :675–707 | Built |
| **Shifts** | Named shifts with start, end and grace, used for lateness and overtime. A shift that is in use cannot be deleted. Starts with Morning 08:00–15:00 and Afternoon 11:00–19:00. | View: manager, HR, admin. Change: HR, admin. | `/api/shifts*` :708–734 | Built. Shifts that cross midnight are not supported (README roadmap). |
| **Entrance QR** | Shows the rotating QR code and a private link for an entrance screen (`/kiosk.html?key=…`) that needs no login. The admin can reset the link. | Admin. The display itself needs only the secret link. | `GET /api/qr` :507, `GET /api/kiosk` :508, `POST /api/kiosk/reset` :513, `public/kiosk.html`, `kiosk.js` | Built |
| **Audit log** | List of every admin, HR and manager change, newest first. Filter by action, person, date range and text. | Admin | `GET /api/audit` :885, `audit()` :71 | Built. No export. |
| **Messages** | Admins manage the **daily engagement message lists**: daily quote, reflection question, Monday, Friday, monthly theme and birthday wishes. Built-in messages can be hidden, and custom ones added, edited or deleted. **This is not staff-to-staff messaging or announcements.** | Admin | `/api/messages*` :952–982, `content/messages.json`, `engagement.js` | Built |
| **Settings** | Covers company working hours and grace, the location check (office position and radius) and the forgotten sign-out close time. It also holds email notification switches and times, daily message switches and how long reflections are kept, the company logo, the sign-in page photo, the public address and a test email. | Admin | `GET`/`PUT /api/settings` :989–1005, `/api/logo` :610, `/api/login-bg` :596, `/api/settings/test-email` :877 | Built |

## 2. Cross-cutting features

| Feature | What it does | Roles | Evidence | Status |
|---|---|---|---|---|
| **Sign-in rules** | **Login:** Staff ID or phone number plus a 4–6 digit PIN, stored as a salted scrypt hash. A session lasts 30 days in an HttpOnly, SameSite=Strict cookie. **Attendance:** one row per person per day (sign in, then sign out), at least 60 seconds apart. **Entrance code:** 6 digits, changes every 45 seconds and is valid for 45–90 seconds. **Forgotten sign-outs:** a day still open after the close time (default 23:59) is flagged "needs review" and must be fixed with a correction. The app never invents a sign-out time. | All | `/api/login` :410, `startSession` :394, `codeAt`/`codeOk` :91–92 (W=45000 :7), scan :480, `runAutoClose` :143 | Built |
| **Late and overtime** | **Late:** signed in after start time plus grace. **Overtime:** hours beyond the scheduled day length. Hours come from the shift, then the department, then the company. Each record keeps the shift it was taken under. | Shown to manager, HR, admin | `dec()` :80, `H()` :108 | Built |
| **Location check** | Optional. If an office position is set, a scan must come from within the radius (minimum 20 m, default 100 m), using the phone's reported location. **One office location only.** | All (scan) | scan :483–488, `dist()` :87, Settings | Built. Single site only. **Can be spoofed** (see limitations). |
| **Two-step login (TOTP)** | Required for admin and HR accounts (authenticator app). Gives 10 single-use recovery codes. An admin can reset it, and a command-line reset exists for a locked-out only admin. Not offered to managers or staff. | Admin, HR | :241–275, `/api/2fa*` :443–469, `--reset-2fa` :1007 | Built |
| **Rate limiting / lockout** | 5 failed PINs or two-step codes lock that account and that IP address for 15 minutes. The counters are kept in the database, so they survive a restart. PIN-reset requests are limited too (20 per hour per IP, 3 per 15 minutes per person; these limits are kept in memory). One-time codes are destroyed after 5 wrong tries. **There is no general API rate limit.** | — | `locked`/`fail` :93–102, `throttle` :202, `checkCode` :194 | Built (login and reset only) |
| **Security headers** | Strict Content-Security-Policy (scripts only from the server itself), nosniff, X-Frame-Options DENY, no-referrer, Permissions-Policy. HSTS when behind HTTPS. API responses are never cached. | — | :363–371 | Built |
| **Backups** | Consistent online SQLite backup that is integrity-checked before being kept. Can run nightly at a set time, keeping the newest N copies (default 14). Docker Compose includes a backup service. | Server operator | `scripts/backup.js`, `docker-compose.yml` | Built |
| **Docker** | Two-stage image running as an unprivileged user with a read-only filesystem, health check at `/healthz`, Compose file with a data volume and a commented-out Caddy HTTPS example. | Server operator | `Dockerfile`, `docker-compose.yml`, `/healthz` :377 | Built |
| **Themes** | Auto (follows the device), light or dark. Each person picks it; the choice is stored only in their browser. | All | `public/theme.js`, `public/tokens.css` | Built |
| **Exports** | Monthly or date-range report as CSV, Excel (.xlsx) or PDF. CSV cells are protected against spreadsheet formula injection. Excel and PDF carry the company logo, date range, department and when they were generated. Every Excel or PDF export is written to the audit log. | Manager (own dept), HR, admin | :573–594, `reports.js` (exceljs, pdfkit) | Built |
| **Daily messages** | After sign-in, staff see a daily quote, a Monday message, a Friday "good news only" week summary and a monthly theme. After sign-out they can answer a reflection question that only they can see, deleted after a set period (default 180 days). Each type can be switched off. Works offline, with no outside services. | All (manage: admin) | `/api/inspiration` :902, `/api/reflection*` :913–934, `engagement.js` | Built |
| **Birthdays** | Each person can set month and day only; the year is never stored. They get a birthday card. An optional banner tells their own department; it is off by default and each person can opt out. Birthdays are never shown on the entrance display or written to the audit log. | All (set own). HR and admin can see the list. | `/api/me/birthday` :935, `inspirationFor` :329 | Built |
| **Branding** | An admin uploads a company logo (PNG/JPEG, up to 512 KB, used on Excel and PDF reports) and a sign-in page photo. An admin also picks **two brand colours** (accent and base); every colour of the app, sign-in page and entrance display is derived from them, and shades are adjusted automatically so text stays readable. | Admin | `/api/logo`, `/api/login-bg`, `PUT /api/brand` and `GET /brand.css` (server.js ~611–621), `brand.js`, `test/brand.test.js` | **Partial**: there is no company-name setting in the app (it is read for the authenticator label and report header, but nothing writes it). Logo, photo and brand colours: Built. |
| **Health check** | `/healthz` returns `{"status":"ok"}` after a database check, for uptime monitors. | Public | :377 | Built |

## 3. Explicit checks you asked for

| Item | Finding | Status |
|---|---|---|
| **Leave and holidays** | No tables, routes or screens. Reports assume Monday to Friday and do not exclude holidays or leave; each report says so (`REPORT_BASIS`, server.js:545). README lists it under Roadmap. | **Not built** |
| **Excel/PDF export** | `GET /api/report/xlsx` and `/api/report/pdf` (:584), built by `reports.js`. CSV is also available. | **Built** |
| **Email notifications** | Late alert to the department's managers, a forgotten sign-out reminder, a "needs review" notice and a daily summary to managers, HR and admin. Mail is queued with retries and only goes to confirmed addresses (:151–240). **Off unless the server operator sets up SMTP**, and each alert starts switched off. | **Built (optional, needs SMTP)** |
| **Self-service PIN reset** | "Forgot your PIN?" sends a 6-digit code to the person's confirmed email. The code lasts 15 minutes, works once and is rate-limited; a reset signs the person out everywhere (:827–856). **Only works when SMTP is set up and the person has a confirmed email**; otherwise an admin resets the PIN. | **Built (conditional)** |
| **Brand-colour setting** | Added in commit `cf250ca` (2026-11-29): Settings → Brand colours, accent and base, saved with `PUT /api/brand` (admin) and served as `/brand.css`. Contrast is enforced to WCAG 4.5:1 for text and 3:1 for other elements; status colours stay fixed. | **Built** |
| **Multi-language** | English only. No translation files; `<html lang="en">`. Dates follow the browser's locale format. | **Not built** |
| **API or integrations** | The app's JSON API exists only for its own screens and uses login cookies. There are no API keys or tokens, webhooks, SSO, payroll or HR system connectors, SMS, WhatsApp or push. The only ways to get data out are the CSV, Excel and PDF exports, plus `/healthz` for monitoring. | **Not built** |

## 4. Other things the current site claims, checked

| Claim on the site | Finding | Status |
|---|---|---|
| GPS **and selfie** verification / face recognition | Location check yes. No camera, selfie or face code (camera is blocked by Permissions-Policy). | Selfie/face: **Not built** |
| Kiosk / **PIN check-in** on a shared device | The "kiosk" is a QR display only. Staff sign in on their **own phone**; there is no shared-device PIN check-in. | **Not built** (QR display: Built) |
| **Offline mode** | No service worker or offline queue. A scan needs the server. | **Not built** |
| **Multi-location / unlimited locations** | One office position and radius in Settings. | **Not built** |
| **Break tracking**, shift **swaps between staff**, several sign-ins per day | One sign-in and one sign-out per day. "Swap" is only the roster's Morning/Afternoon rotation, done by a manager. | **Not built** |
| **Leave balances, approvals, team calendar** | See above. | **Not built** |
| **Timesheets / payroll export / payroll-ready** | Reports with hours, late days and overtime exist (CSV, Excel, PDF). No payroll calculation or payroll-format export. | **Partial**: "attendance reports you can use for payroll" is fair; "payroll export" is not. |
| **CSV staff import** | Staff are added one at a time. | **Not built** |
| Google Sheets, QuickBooks, Zoho, API and webhooks, Email & SMS | None of these integrations. Email notifications only. | **Not built** (email: Built, optional) |
| Push / SMS / WhatsApp alerts, announcements, manager digests | Email only (daily summary = manager digest). No announcements. | Email digest: Built. The rest: **Not built** |
| Encryption | Passwords (PINs) are hashed. The database file and backups are **not encrypted at rest**; HTTPS comes from a reverse proxy. | **Partial** |
| Consent screens | None in the app. | **Not built** |
| Role-based access | Four roles, enforced on the server. | Built |
| Audit logs (Enterprise only on the site) | Available to every admin. | Built |
| SSO, biometric integration, 99.9% SLA, private cloud | None. Self-hosted only; there is no hosted service with an SLA. | **Not built** |
| Free trial, pricing tiers, MoMo payments | Business terms, not app features. No licensing or billing code in the app. | Not in the app (business decision) |
| "Set up in 10 minutes", "No hardware needed" | Needs a server (or Docker host), HTTPS via a reverse proxy, and a screen at the entrance for the QR code. | Unverified. Hardware claim is **misleading** (an entrance screen or tablet is needed). |

## 5. Real limitations (to state honestly on the site)

1. **Location can be spoofed.** It comes from the phone. The rotating entrance code is the main safeguard.
2. **A live relay of the QR screen is possible.** Someone could stream the entrance screen to a colleague who is not there. A code lives at most about 90 seconds, which limits photos but not a live video.
3. **No built-in HTTPS.** The app must run behind a reverse proxy such as Caddy or Nginx. Phones will not share their location over plain HTTP.
4. **Self-hosted only.** There is no hosted or cloud service. The customer, or you on their behalf, runs the server, keeps the database and does the backups.
5. **Data at rest is not encrypted.** Anyone who can read the database file or a backup can read everything, including two-step login secrets and private reflection answers.
6. **One sign-in and one sign-out per person per day**, with no shifts across midnight, so it does not fit night shifts or split shifts yet.
7. **Reports count Monday to Friday** and do not exclude holidays or leave.
8. **One office location** per installation.
9. **Staff need their own smartphone** with a camera and browser. There is no shared-device or PIN-only check-in.
10. **Email features need an SMTP server.** Without one there are no alerts and no self-service PIN reset.
11. **English only.**
12. **No company-name setting** in the app yet (brand colours and logo can be set).

## 6. Notes for the next steps

- `C:\attendance\Doc\*.png` holds old screenshots with real names (the app's `.gitignore` says so). **They will not be used.**
- The real database `C:\attendance\attendance.db` and port 3000 will not be touched. The demo will use its own `DB_FILE` in a temp folder and another port.
- The site folder `D:\Staff attendance website` **is not a git repository yet**, so a branch cannot be created until one exists.
- No text, logo or data from the brand you excluded was found in the site files.
