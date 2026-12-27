# Auth, roles and data (client-only prototype)

MakanPintar has no backend. Accounts, stalls, menus and orders live in the browser's
`localStorage`; the sign-in session lives in `sessionStorage`. **This is not real security.**
Anyone with DevTools can read or change the data. It is fine for a demo or coursework, not
for real users.

## Pages per role

| Page | Who | What |
| --- | --- | --- |
| `index.html` | Signed-in students (signed-out visitors see onboarding and the auth screens only) | Explore, Swap, My Order, Profile, Campus Stalls, onboarding, auth screens |
| `vendor.html` | Vendors | Orders · Menu · Stall · Profile (plus a Dashboard link in the nav) |
| `vendor-dashboard.html` | Vendors | Campus calendar and the stall's own numbers |
| `admin.html` | Admins | Dashboard · Stats (Data / Posting) · Manage · Feedback · Profile |
| `signin.html`, `signup.html`, `forgot-password.html`, `reset-password.html` | Everyone | Standalone auth pages |

After signing in, each role is sent to its own page. Opening another role's page redirects
you to your own (for example a vendor opening `admin.html` or `index.html` lands on
`vendor.html`).

## Onboarding and the sign-in gate

Nobody uses the app signed out. Every signed-out visitor first sees the onboarding screen
(`index.html#welcome`): three swipeable slides (cheap verified meals, Smart Swap, order passes)
followed by **Create account** and **Sign in**. There is no guest browsing, no locked tabs
and no read-only meal preview.

- In `index.html` a signed-out visitor can only open `welcome`, `signin`, `signup` and
  `forgot-password` (`js/core/gate.js`). Any other address, such as `index.html#orders`, opens
  onboarding and remembers the page; after sign-in the student lands there.
- `vendor.html`, `vendor-dashboard.html` and `admin.html` send signed-out visitors to
  onboarding. Logging out of any role also ends on onboarding.
- After sign-in each role goes to its own home, as before.
- Unchanged: the standalone `signin.html`, `signup.html`, `forgot-password.html` and
  `reset-password.html` still open when typed directly, and a suspended account is sent to
  `signin.html`, which explains the suspension.

Tests: `tests/gate-test.js`.

## Flows

| Flow | What happens |
| --- | --- |
| Sign up | Name, email, role (**Student or Vendor only**), password of at least 8 characters. Duplicate emails are rejected. The user is signed in right away. New vendors land on the Stall tab to register a stall. |
| Sign in | The email must belong to an account. The password is checked against the stored hash. **The chosen role must match the account** ("This is a Vendor account..."). **Suspended accounts are blocked** ("Account suspended"). |
| Change password | Signed-in only. Needs the current password and a new one of at least 8 characters. "Back to Profile" returns to the role's own profile tab. |
| Forgot password | **Simulated. No email is sent.** A 6-digit code is shown on screen. 5 wrong codes discard it. |
| Log out | Ends the session in this tab and clears `mp_diet` and `mp_notif`. Orders are kept, because they belong to the student and come back on the next sign-in. |

## How errors are shown

Sign in, sign up, change password and forgot password report every problem through the
alert dialog in `js/core/alert-dialog.js` (`window.MakanDialog`), not an inline banner.
Each message gets a title, an icon and an action button; some add a second button that
leads somewhere useful ("Create an account", "Reset password", "Sign in instead"). The
offending field is marked `aria-invalid` and refocused when the dialog closes. Pages that
use these forms must load `js/core/alert-dialog.js` before `js/pages/auth.js`; without it
the message falls back to a toast. Other forms (profile, vendor, admin) still use the
inline `.auth-error` banner.

## One login per tab

The session (`mp_user`) is in `sessionStorage`, so each browser tab has its own login. You
can run a student tab and a vendor tab side by side. Shared data changes (a new order, a
status change, an approval, a suspension) reach the other tabs through the browser's
`storage` event and update them live. A brand-new tab starts signed out.

A session only counts if its email belongs to a stored account that is **not suspended**.
Name and role are always read from the stored account, so editing the session in the
console does not change your role.

## Demo accounts

Created automatically on first load. The sign-in page has one-tap "Demo accounts" buttons.

| Role | Email | Password |
| --- | --- | --- |
| Student | `amir.hakim@student.upnm.edu.my` | `campus123` |
| Vendor | `vendor@makanpintar.my` | `vendor1234` |
| Admin | `admin@makanpintar.my` | `admin1234` |

The demo vendor owns an approved, open stall, **Warung Siti** (Kolej Dahlia Cafe, Stall 06),
with three items. Admin accounts can only be created this way; nobody can sign up as admin.

## Demo data

A fresh browser gets a believable campus so every screen has something to show. The accounts
are made in `js/core/auth-store.js`; everything else in `js/core/demo-data.js`. It runs once
per browser, never deletes anything and skips ids that already exist. To see it again, clear
the site data for the page.

| What | Contents |
| --- | --- |
| Extra accounts | Password `demo1234` for all. Vendors: `ani.vendor@`, `rahman.vendor@`, `chong.vendor@`, `limah.vendor@makanpintar.my`. Students: `nurul.izzah@`, `daniel.tan@`, `farah.nabila@`, `haziq.iskandar@`, `priya.nair@`, `zul.hamid@student.upnm.edu.my` (**suspended**). |
| Stalls | Warung Siti (6 items), Dapur Kak Ani and Gerai Rahman Burger (approved), Chong's Noodle House (**pending**), Kuih Mak Limah (**rejected**, with a reason). |
| Orders | 30 days per approved stall, mostly Collected with some Rejected and Cancelled. Today there is one live order in each step at Warung Siti (the demo student has two of them), and two at each other stall. |
| Calendar | Four past entries (break, holiday, exam week, sports day) plus the four upcoming ones. |
| Feedback | Five from students and three from vendors, open and resolved. |

Order counts follow the calendar: the daily count is a base number times a factor. Weekday 1,
weekend 0.4, Holiday 0.15, Break 0.2, Exam 1.3, Event 1.2 (the strongest entry on the day wins).
The numbers come from a seeded generator, so the history is the same in every browser.
Tests: `tests/demo-data-test.js`.

## Vendor stalls

- A vendor registers one stall (name, cafeteria, stall number, directions). It starts **Pending**.
- An admin **approves** it, or **rejects** it with a reason the vendor sees.
- A rejected vendor edits the details and resubmits; the stall goes back to Pending.
- Only **approved** stalls whose vendor is active are shown to students (Explore, Campus
  Stalls, order page). Smart Swap still uses the listed mock data only.
- Orders and Menu tabs stay locked until the stall is approved.
- Approved vendors manage menu items (name, price > RM0, prep time, description, optional
  https photo link) and switch the stall **Open / Closed**. Students cannot order from a
  closed stall. Vendor items have no add-ons.

## Orders

Orders are shared in `mp_orders`. Each has `studentEmail`, `stallId`, `source`, `status`,
`history`, and `reason`. A student only sees their own orders.

**Vendor stalls** (`source: 'vendor'`):

```
pending ──accept──> accepted ──> preparing ──> ready ──> collected
   │                    │             │
   ├─reject + reason    └─cancel + reason (vendor)
   └─cancel (student, only while pending)
```

Any other change is refused by `js/core/store.js`. The student sees a timeline, the
reason when an order is rejected or cancelled, and a toast when it becomes Ready. Tokens
(`M` + 2 digits) are unique among the open orders of the same stall.

**Listed (mock) stalls** from `data.js` have no vendor, so they keep the old flow: the
order is "Ready to Collect" and the student marks it Collected or Reopens it.

"Clear" on My Orders hides finished orders for the student only; the stall and the admin
dashboard still count them.

## Admin console (5 tabs)

| Tab | What it shows |
| --- | --- |
| **Dashboard** | Headline numbers plus **donut charts** for users by role, vendor stalls by status, orders by status and feedback. Also orders per stall and the top 5 items. |
| **Stats** | Two segments. **Data** has the **line charts** over the last 7, 14 or 30 days for the same three measures, plus two report tables (accounts and stalls now vs. the start of the period, and activity totals for the period). **Posting** holds the calendar and the form to post entries for vendors. |
| **Manage** | Stall approvals and user accounts in one tab, behind a segmented control. The Approvals segment carries a count of stalls waiting. |
| **Feedback** | Complaints from students and vendors, grouped by category, with sender and status filters and a Resolve / Reopen button. |
| **Profile** | Account details, a "what needs you" summary (stalls to review, open complaints, last action) and Change Password / Log Out. |

Charts are hand-drawn SVG in `js/core/charts.js` (no chart library). Trend data comes from
`MakanStore.computeTrends(days)`: users and stalls are cumulative totals per day, orders are
counted on the day they were placed. Stalls carry a `statusHistory`, so the status lines are
exact rather than estimated. Accounts created before this version have no `createdAt` and are
counted as already existing at the start of the window.

## Calendar and vendor Dashboard

Admins post holidays and campus events so vendors can plan how much to cook.

- **Posting (admin, Stats > Posting).** A month calendar plus "Add entry on this day". Each
  entry has a title (60 characters max), a type (**Holiday, Exam, Event, Break**), a start
  and end date (the end defaults to the start, and cannot be earlier) and an optional note
  (200 characters max). Admins can edit and delete entries. `MakanStore.addEvent`,
  `updateEvent` and `removeEvent` refuse anyone who is not an active admin.
- **Dashboard (vendor, `vendor-dashboard.html`).** The campus calendar comes first (read-only),
  with a "Next 14 days" list. Below it are the stall's numbers for 7, 14 or 30 days: today's
  orders by status, revenue (collected orders only) for today, 7 and 30 days, the top 5 items
  and an orders-per-day line chart. The numbers come from `MakanStore.vendorStats`.
- **Locked until approved.** Like Orders and Menu, the Dashboard shows the same locked card
  until the stall is approved. A suspended vendor is signed out, as on `vendor.html`.
- **Orders banner.** The vendor Orders tab shows a banner for an entry that is on today or
  starts within 7 days. It links to the Dashboard and can be dismissed for the day.
- **Live updates.** A new entry reaches open vendor tabs through the `storage` event
  (`mp_events` is one of the live keys).
- **Sample data.** See "Demo data" below.

Code: `js/core/calendar.js` (grid, used by both roles), `js/admin/posting.js`,
`js/vendor/dashboard.js`, `css/calendar.css`, `css/vendor-dashboard.css`.
Tests: `tests/store-events-test.js`, `tests/calendar-test.js`.

## Feedback categories

Students and vendors pick from different lists (`MakanStore.FEEDBACK_CATEGORIES`):

- **Students:** Food quality, Pricing, Stall service, Hygiene, App problem, Other
- **Vendors:** Order problem, Payment, Student behaviour, App problem, Other

Every complaint starts `open`; an admin marks it `resolved` (and can reopen it). The Feedback
nav badge counts open complaints.

## Suspension (admin, strict)

- Admins can suspend or reactivate students and vendors, not themselves or other admins.
- A suspended user cannot sign in, and open tabs of that user are signed out.
- A suspended vendor's stall becomes **Suspended** and is hidden from students.
- All open orders of a suspended student, or at a suspended vendor's stall, are cancelled
  with the reason "Account suspended".
- Reactivating a vendor sets the stall back to Approved (still Closed until the vendor opens it).

## Password storage

`js/core/auth-store.js` hashes passwords with PBKDF2 (SHA-256, 150,000 iterations) and a
random 16-byte salt per user using Web Crypto. Accounts store `{ salt, hash }`, never the
plain password. Web Crypto needs a secure context: open the app on `localhost` or `https`,
not `file://`.

## Storage keys

| Key | Storage | Contents |
| --- | --- | --- |
| `mp_users` | localStorage | Accounts: name, email, role, status (`active`/`suspended`), salt, hash |
| `mp_stalls` | localStorage | Vendor stalls: id, vendorEmail, name, location, stallNo, description, isOpen, status, rejectReason, timestamps |
| `mp_menu_items` | localStorage | Vendor menu items: id, stallId, name, description, price, prepTime, image |
| `mp_orders` | localStorage | All orders (shared): token, dish, stall, qty, total, studentEmail, stallId, source, status, reason, history, hiddenForStudent |
| `mp_feedback` | localStorage | Complaints: fromEmail, fromName, role, category, message, status, createdAt, resolvedAt |
| `mp_events` | localStorage | Calendar entries: id, title, type, startDate, endDate (`YYYY-MM-DD`), note, createdBy, createdAt |
| `mp_demo_data_v1` | localStorage | `'1'` once the demo stalls, orders, calendar entries and feedback were created |
| `mp_demo_users_v1` | localStorage | `'1'` once the extra demo accounts were created |
| `mp_events_seed` | localStorage | `'1'` once the sample calendar entries were created |
| `mp_stats_top` | sessionStorage | Last Stats segment on the admin page (`data` or `posting`) |
| `mp_cal_notice_dismissed` | sessionStorage | The Orders-tab calendar banner this tab dismissed |
| `mp_admin_last_action` | localStorage | The last approve/reject/suspend action per admin, shown on their Profile |
| `mp_demo_seed` | localStorage | `'1'` once the demo vendor stall and menu were created |
| `mp_diet`, `mp_notif` | localStorage | Profile preferences (cleared on logout) |
| `mp_location` | localStorage | Chosen campus cafeteria |
| `mp_user` | sessionStorage | This tab's session: name, email, role |
| `mp_signin_notice` | sessionStorage | Message shown on the sign-in page (e.g. after a suspension) |
| `mp_post_login_view` | sessionStorage | Page to open after sign-in or sign-up |
| `mp_reset_code` | sessionStorage | Forgot-password code, email and attempt count |
| `mp_signup_role` | sessionStorage | Role to prefill in sign-up (read by `auth.js`; onboarding no longer sets it) |
| `mp_order_draft`, `mp_prev_view` | sessionStorage | Selected meal and back-button target |

## Access by role

| Page / feature | Guest | Student | Vendor | Admin |
| --- | --- | --- | --- | --- |
| Onboarding (`index.html#welcome`) | Always shown first | Not shown | Not shown | Not shown |
| Explore, Campus Stalls, Meal detail, Swap, My Order | Onboarding | Yes | Redirected to `vendor.html` | Redirected to `admin.html` |
| Profile, Change Password | Onboarding | Yes | Vendor Profile tab | Admin Profile tab |
| `vendor.html` Orders / Menu | Onboarding | Redirected | After stall approval | Redirected |
| `vendor.html` Stall | Onboarding | Redirected | Yes (register, edit, open/close) | Redirected |
| `vendor-dashboard.html` | Onboarding | Redirected | After stall approval | Redirected |
| `admin.html` Dashboard / Stats / Manage / Feedback | Onboarding | Redirected | Redirected | Yes |
| Post calendar entries (Stats > Posting) | — | — | — (read-only on Dashboard) | Yes |
| Send a complaint | — | Profile → Help & Support | Profile → Send feedback | Reads them on Feedback |
| Sign in / Sign up / Forgot password | Yes | Yes | Yes | Yes (sign-in only) |
