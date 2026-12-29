<div id="top" align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:008F3F,50:00B14F,100:26D07C&height=200&section=header&text=MakanPintar&fontSize=56&fontColor=ffffff&fontAlignY=38&desc=Eat%20well%20on%20a%20student%20budget.&descSize=20&descAlignY=62&animation=fadeIn" alt="MakanPintar Banner" width="100%" />

<p>
  <strong>A campus meal finder where students discover affordable verified meals, vendors run their stall from their phone, and admins keep the campus food scene honest.</strong>
</p>

<!-- Tech & Status Badges -->
<p>
  <a href="#-tech-stack--architecture"><img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5" /></a>
  <a href="#-tech-stack--architecture"><img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3" /></a>
  <a href="#-tech-stack--architecture"><img src="https://img.shields.io/badge/Vanilla_JS-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="Vanilla JS" /></a>
  <a href="#-tech-stack--architecture"><img src="https://img.shields.io/badge/Vite_7-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 7" /></a>
  <a href="#where-the-data-lives"><img src="https://img.shields.io/badge/Storage-localStorage-00B14F?style=for-the-badge" alt="localStorage" /></a>
</p>

<!-- Quick Jump Navigation -->
<p>
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-demo-accounts">Demo Accounts</a> •
  <a href="#-explore-by-role">Roles & Features</a> •
  <a href="#-how-it-works">Workflows</a> •
  <a href="#-5-minute-interactive-demo">5-Min Demo</a> •
  <a href="#-tech-stack--architecture">Tech Stack</a> •
  <a href="#-tests">Tests</a> •
  <a href="#-project-structure">Structure</a>
</p>

</div>

---

## 🎯 Choose Your Role

<table>
  <tr>
    <td width="33%" align="center" valign="top">
      <h3>🎓 Student</h3>
      <p>Browse verified campus meals, compare price & distance, and track orders live.</p>
      <a href="#-student-features"><strong>Explore Student Flow →</strong></a>
    </td>
    <td width="33%" align="center" valign="top">
      <h3>🍳 Vendor</h3>
      <p>Register your stall, manage your menu, toggle open/closed, and fulfill orders.</p>
      <a href="#-vendor-features"><strong>Explore Vendor Flow →</strong></a>
    </td>
    <td width="33%" align="center" valign="top">
      <h3>🛡️ Admin</h3>
      <p>Approve stalls, monitor 30-day trends, post campus events, and resolve feedback.</p>
      <a href="#-admin-features"><strong>Explore Admin Flow →</strong></a>
    </td>
  </tr>
</table>

---

## 🚀 Quick Start

Requires **[Node.js](https://nodejs.org) 20.19+** (for Vite).

```bash
npm install
npm run dev
```

Open **<http://localhost:5173>** in your browser. Edits reload automatically.

> [!IMPORTANT]
> Opening HTML files directly via `file://` will **not** work. Passwords are hashed using the **Web Crypto API** (`PBKDF2`), which browsers restrict to secure contexts (`https://` or `localhost`).

<details>
<summary><strong>📦 View all npm scripts & alternative server options</strong></summary>

### npm scripts

| Command | Action | Port |
| :--- | :--- | :--- |
| `npm run dev` | Start Vite dev server with live reload | `5173` |
| `npm run build` | Bundle CSS & copy `js/` into `dist/` | — |
| `npm run preview` | Preview the production `dist/` build locally | `4173` |
| `npm test` | Run all `*-test.js` suites in `tests/` | — |

### Without Node (Python static server)

If you only want to serve the app over `localhost`:

```bash
python -m http.server 8000
```

Then visit **<http://localhost:8000>**.

</details>

<details>
<summary><strong>🔄 How to reset demo data & test two roles side-by-side</strong></summary>

- **Reset to clean slate:** Open DevTools → **Application** → **Storage** → **Clear site data**, then reload. Demo accounts and 30 days of campus history are re-seeded automatically.
- **Live multi-tab sync:** Open **two browser tabs** side by side. Each tab holds its own signed-in user in `sessionStorage`, while `localStorage` is shared across tabs via `storage` events. Approve a stall in the Admin tab and watch the Vendor tab unlock in real time.

</details>

<p align="right"><a href="#top">↑ Back to top</a></p>

---

## 🔑 Demo Accounts

> [!TIP]
> You don't have to type these manually—**one-tap demo buttons** are built right into `signin.html`.

| Role | Email | Password | Entry Page |
| :--- | :--- | :--- | :--- |
| **Student** | `amir.hakim@student.upnm.edu.my` | `campus123` | `index.html` |
| **Vendor** | `vendor@makanpintar.my` | `vendor1234` | `vendor.html` |
| **Admin** | `admin@makanpintar.my` | `admin1234` | `admin.html` |

<details>
<summary><strong>🏪 Extra seeded vendor accounts (for testing approvals & stall states)</strong></summary>

All extra vendor accounts share the password **`demo1234`**. Their stalls are seeded in different approval states so the Admin **Manage** tab has items ready to review.

| Vendor Name | Email |
| :--- | :--- |
| Kak Ani | `ani.vendor@makanpintar.my` |
| Abang Rahman | `rahman.vendor@makanpintar.my` |
| Pak Chong | `chong.vendor@makanpintar.my` |
| Mak Limah | `limah.vendor@makanpintar.my` |

> [!NOTE]
> Self-registration (`signup.html`) is available for **Student** and **Vendor** roles only. Admin accounts are seeded exclusively as demo accounts.

</details>

<p align="right"><a href="#top">↑ Back to top</a></p>

---

## ✨ Explore by Role

Click any role below to expand its full feature breakdown.

<details open id="-student-features">
<summary><strong>🎓 Student Features (<code>index.html</code>)</strong></summary>

| Feature | Description |
| :--- | :--- |
| **Explore** | Browse verified meals from approved, currently open stalls across campus cafeterias. |
| **Price & Distance Swap** | Compare a selected meal against cheaper or closer alternatives before placing an order. |
| **Order Card** | Pick quantity and add-ons, review the live total, and send the order to the stall. |
| **My Orders** | Track order progress live: `waiting` → `accepted` → `preparing` → `ready` → `collected` (cancellable before acceptance). |
| **Campus Stalls** | View every stall grouped by cafeteria with live **Open / Closed** badges. |
| **Help & Feedback** | Submit categorized reports (food quality, pricing, hygiene, etc.) directly to the Admin inbox. |

</details>

<details id="-vendor-features">
<summary><strong>🍳 Vendor Features (<code>vendor.html</code> &amp; <code>vendor-dashboard.html</code>)</strong></summary>

| Feature | Description |
| :--- | :--- |
| **Stall Registration** | Submit cafeteria, stall number, opening hours, and phone for admin approval; edit & resubmit if rejected. |
| **Live Orders** | Accept, start preparing, mark ready, mark collected, or reject with a reason. Unread badge highlights new orders. |
| **Menu Manager** | Add, edit, and remove menu items with pricing. |
| **Open / Closed Toggle** | Instantly pause or resume incoming student orders. |
| **Vendor Dashboard** | View the shared campus calendar (holidays, exams, events) alongside stall order analytics. |
| **Help & Support** | Report stall or facility issues (water, electricity, damage, pests) to campus admins. |

</details>

<details id="-admin-features">
<summary><strong>🛡️ Admin Features (<code>admin.html</code>)</strong></summary>

| Feature | Description |
| :--- | :--- |
| **Dashboard** | Donut charts summarizing users, stall approval states, order statuses, and feedback counts. |
| **Insights → Data** | Interactive 7 / 14 / 30-day trend line charts with start, current, and delta comparison tables. |
| **Insights → Posting** | Publish holidays, exams, breaks, and campus events to the shared vendor calendar. |
| **Manage** | Approve or reject pending stalls (reason required) and search, suspend, or reactivate user accounts. |
| **Feedback** | Filter complaints by category, sender role, and resolution status, then mark items resolved. |

</details>

<p align="right"><a href="#top">↑ Back to top</a></p>

---

## ⚙️ How It Works

### Role Routing After Sign-In

```mermaid
flowchart LR
    W([Onboarding]) --> SI{Sign In}
    SI -->|Student| I[index.html]
    SI -->|Vendor| VE[vendor.html]
    SI -->|Admin| AD[admin.html]
    SI -->|Suspended| X[Blocked: Account suspended]
    VE --> VD[vendor-dashboard.html]
```

> Visiting a page belonging to another role automatically redirects you to your own home page. Signed-out visitors always start at onboarding.

<details>
<summary><strong>📋 Stall Approval State Machine &amp; Live Order Sequence</strong></summary>

### Stall Approval Lifecycle

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Pending: Vendor registers stall
    Pending --> Approved: Admin approves
    Pending --> Rejected: Admin rejects (with reason)
    Rejected --> Pending: Vendor fixes and resubmits
    Approved --> Suspended: Admin suspends account
    Suspended --> Approved: Admin reactivates (stall stays Closed)
```

### Order Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant A as MakanPintar
    actor V as Vendor
    S->>A: Place order (meal, qty, add-ons)
    A-->>V: New order badge
    alt Stall fulfills order
        V->>A: Accept → Start preparing
        A-->>S: Live status updates
        V->>A: Mark ready
        A-->>S: Toast "M## is ready!"
        V->>A: Mark collected
    else Sold out
        V->>A: Reject with reason
        A-->>S: "Rejected · Sold out"
    end
    Note over S,A: Students can cancel only before the stall accepts.
```

</details>

<p align="right"><a href="#top">↑ Back to top</a></p>

---

## 🧪 5-Minute Interactive Demo

Open **two browser tabs** side-by-side and check off each step as you go!
*(Full expected results are documented in [`docs/demo-checklist.md`](docs/demo-checklist.md).)*

### Phase 1 — Stall Registration & Approval
- [ ] **Tab 1 (Vendor):** Sign up as *Ani Rahman* (`ani@vendor.my`, role **Vendor**, password `password1`).
- [ ] **Tab 1 (Vendor):** Register *Nasi Lemak Kak Ani* at **Cafe Lestari**, stall `03` → status shows *"Waiting for admin approval"*.
- [ ] **Tab 2 (Admin):** Sign in as **Admin** (`admin@makanpintar.my`). Notice the **Manage** badge shows `1`.
- [ ] **Tab 2 (Admin):** Go to **Manage → Approvals → Reject** with reason `"Stall number not found"`.
- [ ] **Tab 1 (Vendor):** Watch the rejection reason appear live. Update stall number to `04` and click **Resubmit**.
- [ ] **Tab 2 (Admin):** Click **Approve** → Tab 1 shows *"Your stall was approved!"* and unlocks all vendor tabs.

### Phase 2 — Menu & Live Ordering
- [ ] **Tab 1 (Vendor):** Open **Menu** → add *Nasi Lemak Ayam* (`RM5.00`) and ensure the stall toggle is **Open**.
- [ ] **Tab 2 (Student):** Sign out and sign in as **Student** (`amir.hakim@student.upnm.edu.my`). Verify the new meal appears in **Explore**.
- [ ] **Tab 2 (Student):** Order quantity `2` → *"Order Sent!"* (`RM10.00`).
- [ ] **Tab 1 (Vendor):** Go to **Orders** → **Accept** → **Start preparing** → **Mark ready** → **Mark collected**.
- [ ] **Tab 2 (Student):** Watch each status step update live, including the *"ready"* toast notification.

### Phase 3 — Analytics & Account Moderation
- [ ] **Tab 2 (Admin):** Sign back in as **Admin** → open **Insights**, switch between **7 / 14 / 30 days**.
- [ ] **Tab 2 (Admin):** Go to **Manage → Accounts** → search `"ani"` → **Suspend** → Tab 1 is immediately signed out.

<p align="right"><a href="#top">↑ Back to top</a></p>

---

## 🛠️ Tech Stack & Architecture

| Layer | Choice | Details |
| :--- | :--- | :--- |
| **Markup** | HTML5 | Dedicated page per role plus standalone auth pages at the repo root. |
| **Styling** | CSS3 | Plain stylesheets with shared design tokens in `css/base.css`. |
| **Logic** | Vanilla JS | Classic `<script>` modules sharing state via `window` (no framework). |
| **Dev & Build** | [Vite 7](https://vite.dev) | Serves the repo root with live reload; copies `js/` into `dist/` on build. |
| **Security** | Web Crypto API | Salted PBKDF2 password hashes (`150,000` iterations). |
| **Fonts & Icons** | Google Fonts | Plus Jakarta Sans & Material Symbols. |

### Where the Data Lives

| Storage | Contents | Scope |
| :--- | :--- | :--- |
| `localStorage` | Accounts, stalls, menus, orders, calendar, feedback | Shared across all tabs |
| `sessionStorage` | Active signed-in user | Isolated per browser tab |

<p align="right"><a href="#top">↑ Back to top</a></p>

---

## 🧩 Tests

```bash
npm test
```

All tests are dependency-free Node scripts that load the browser modules with a mocked `window` and `localStorage`. Run a single file with `node tests/calendar-test.js`.

<details>
<summary><strong>📋 View all 8 test suites</strong></summary>

| Test File | Coverage |
| :--- | :--- |
| `auth-profile-test.js` | Profile updates in the auth store |
| `calendar-test.js` | Month grid calculations and shared calendar HTML |
| `demo-data-test.js` | Demo data seeding repeatability, validity, and non-destructive behavior |
| `feedback-filter-test.js` | Admin feedback filters, counts, and summary logic |
| `gate-test.js` | Sign-in gate routing and onboarding slide math |
| `store-events-test.js` | Calendar entries, upcoming filter, and vendor dashboard stats |
| `store-stall-test.js` | Stall fields, per-stall statistics, and admin last action |
| `store-trends-test.js` | Stall status history, trend lines, and feedback store |

</details>

<p align="right"><a href="#top">↑ Back to top</a></p>

---

## 📁 Project Structure

```text
MealWise/
├── .nojekyll                 # Serve static files directly on GitHub Pages (branch main)
├── package.json              # npm scripts and dev dependencies
├── vite.config.mjs           # Vite: repo root as web root, copies js/ on build
│
├── index.html                # Student app (Explore, Swap, Order, My Orders, Profile)
├── vendor.html               # Vendor app (Orders, Menu, Stall, Profile)
├── vendor-dashboard.html     # Vendor calendar & analytics
├── admin.html                # Admin app (Dashboard, Insights, Manage, Feedback, Profile)
├── signin.html · signup.html · forgot-password.html · reset-password.html
│
├── css/                      # Design tokens (base.css) + per-page stylesheets
├── js/
│   ├── core/                 # auth-store, store, demo-data, shell, dropdown, calendar, charts, gate
│   ├── pages/                # Student views & auth screens
│   ├── vendor/               # Vendor tabs
│   └── admin/                # Admin tabs
│
├── docs/                     # Auth, calendar, loading indicator & demo notes
└── tests/                    # Headless Node test suite (run-all.js)
```

---

## ⚠️ Limitations

> [!WARNING]
> **MakanPintar is a client-only prototype.** All data is stored in the browser (`localStorage` / `sessionStorage`), so anyone with DevTools can inspect or edit it. Intended for coursework and demos rather than production use.

- **Simulated password reset:** No emails are sent; the 6-digit verification code is displayed on screen.
- **Single-device data:** Clearing browser site data resets everything back to the seeded demo state.

For more details, see [`docs/auth.md`](docs/auth.md).

<div align="center">
  <br />
  <sub>Built for hungry students on campus • MakanPintar</sub>
</div>
