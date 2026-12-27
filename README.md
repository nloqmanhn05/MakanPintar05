<div align="center">

# 🍛 MakanPintar

### Eat well on a student budget.

A campus meal finder where **students** find cheap verified meals and order ahead,
**vendors** run their stall from their phone, and **admins** keep the campus food scene honest.

<br>

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/Vanilla_JS-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![No build](https://img.shields.io/badge/build-none-00B14F?style=for-the-badge)
![No backend](https://img.shields.io/badge/backend-none_(localStorage)-00B14F?style=for-the-badge)

<br>

[**🚀 Quick start**](#-quick-start) ·
[**🔑 Demo accounts**](#-demo-accounts) ·
[**✨ Features**](#-features) ·
[**🔄 How it works**](#-how-it-works) ·
[**🎬 5-minute demo**](#-5-minute-demo) ·
[**🧪 Tests**](#-tests) ·
[**📁 Structure**](#-project-structure)

</div>

---

## 🚀 Quick start

No install and no build step: just serve the folder over **localhost**.

> [!IMPORTANT]
> Opening the files with `file://` will **not** work. Passwords are hashed with the Web Crypto API,
> and browsers only allow it in a secure context (`https://` or `localhost`).

<table>
<tr>
<th>Node</th>
<th>Python</th>
</tr>
<tr>
<td>

```bash
npx serve .
```

</td>
<td>

```bash
python -m http.server 8000
```

</td>
</tr>
</table>

Then open the URL that is printed (for Python: <http://localhost:8000>).

<details>
<summary><b>🧹 Start from a clean slate</b></summary>

<br>

DevTools → **Application** → **Storage** → **Clear site data**, then reload.
The demo accounts and the 30 days of demo data are recreated automatically.

</details>

<details>
<summary><b>🪟 Try two roles at once</b></summary>

<br>

Open **two tabs** side by side. Each tab has its own sign-in (the session lives in
`sessionStorage`), while the data is shared (`localStorage`). Changes in one tab show up live
in the other: approve a stall as admin and watch the vendor's tabs unlock.

</details>

<p align="right"><a href="#-makanpintar">⬆ back to top</a></p>

---

## 🔑 Demo accounts

These accounts are also available as one-tap buttons on the sign-in page.

| Role | Email | Password | Lands on |
| :-- | :-- | :-- | :-- |
| 🎓 **Student** | `amir.hakim@student.upnm.edu.my` | `campus123` | `index.html` |
| 🏪 **Vendor** | `vendor@makanpintar.my` | `vendor1234` | `vendor.html` |
| 🛡️ **Admin** | `admin@makanpintar.my` | `admin1234` | `admin.html` |

<details>
<summary><b>👥 Extra demo vendors</b> (password <code>demo1234</code>)</summary>

<br>

| Name | Email |
| :-- | :-- |
| Kak Ani | `ani.vendor@makanpintar.my` |
| Abang Rahman | `rahman.vendor@makanpintar.my` |
| Pak Chong | `chong.vendor@makanpintar.my` |
| Mak Limah | `limah.vendor@makanpintar.my` |

Their stalls are in different approval states, so the admin's Manage tab has something to review.

</details>

> [!NOTE]
> Sign-up offers **Student** or **Vendor** only. Admin accounts exist only as seeded demo accounts.

<p align="right"><a href="#-makanpintar">⬆ back to top</a></p>

---

## ✨ Features

Click a role to see what it can do.

<details open>
<summary><h3>🎓 Students</h3></summary>

| | Feature | What it does |
| :-: | :-- | :-- |
| 🧭 | **Explore** | Browse verified meals from approved, open stalls across campus cafeterias. |
| 🔁 | **Price & Distance Swap** | Compare a meal with cheaper or closer alternatives before ordering. |
| 🧾 | **Order Card** | Choose quantity and add-ons, see the total, and send the order to the stall. |
| 📦 | **My Orders** | Follow each order live: waiting → accepted → preparing → ready → collected. Cancel before the stall accepts. |
| 🏬 | **Campus Stalls** | See every stall per cafeteria, with open or closed status. |
| 💬 | **Help & Feedback** | Report a problem to the admin by category (food quality, pricing, hygiene...). |

</details>

<details>
<summary><h3>🏪 Vendors</h3></summary>

| | Feature | What it does |
| :-: | :-- | :-- |
| 📝 | **Stall registration** | Register a stall (cafeteria, stall number, hours, phone) and wait for approval. Resubmit after a rejection. |
| 🔔 | **Orders** | Accept, prepare, mark ready, mark collected, or reject with a reason. A badge shows new orders. |
| 🍽️ | **Menu** | Add, edit and remove items with prices. |
| 🟢 | **Open / Closed switch** | Closing the stall blocks new student orders. |
| 📅 | **Dashboard** | Campus calendar (holidays, exams, events) plus the stall's own order numbers. |
| 🛠️ | **Help & Support** | Report stall or facility problems (water, electricity, damage, pests...). |

</details>

<details>
<summary><h3>🛡️ Admins</h3></summary>

| | Feature | What it does |
| :-: | :-- | :-- |
| 🍩 | **Dashboard** | Donut charts for users, stall status, order status and feedback. |
| 📈 | **Insights → Data** | Line charts over 7, 14 or 30 days, with report tables showing start, now and change. |
| 🗓️ | **Insights → Posting** | Post holidays, exams, events and breaks to the calendar vendors see. |
| ✅ | **Manage** | Approve or reject stalls (a reason is required). Search, suspend or reactivate accounts. |
| 📣 | **Feedback** | Complaints grouped by category, filterable by sender and status. Mark resolved. |

</details>

<p align="right"><a href="#-makanpintar">⬆ back to top</a></p>

---

## 🔄 How it works

<details open>
<summary><b>🏪 Stall approval</b></summary>

<br>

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

</details>

<details>
<summary><b>🧾 Order lifecycle</b></summary>

<br>

```mermaid
sequenceDiagram
    autonumber
    actor S as 🎓 Student
    participant A as MakanPintar
    actor V as 🏪 Vendor
    S->>A: Make order (meal, quantity, add-ons)
    A-->>V: New order badge
    alt Stall can make it
        V->>A: Accept → Start preparing
        A-->>S: Status updates live
        V->>A: Mark ready
        A-->>S: Toast "M## is ready!"
        V->>A: Mark collected
    else Sold out
        V->>A: Reject with reason
        A-->>S: "Rejected · Sold out"
    end
    Note over S,A: Students can cancel only until the stall accepts.
```

</details>

<details>
<summary><b>🧭 Who goes where after sign-in</b></summary>

<br>

```mermaid
flowchart LR
    W([Onboarding]) --> SI{Sign in}
    SI -->|Student| I[index.html]
    SI -->|Vendor| VE[vendor.html]
    SI -->|Admin| AD[admin.html]
    SI -->|Suspended| X[Blocked: Account suspended]
    VE --> VD[vendor-dashboard.html]
```

Opening another role's page redirects you to your own. Signed-out visitors always see onboarding first.

</details>

<details>
<summary><b>💾 Where the data lives</b></summary>

<br>

| Storage | Holds | Scope |
| :-- | :-- | :-- |
| `localStorage` | Accounts, stalls, menus, orders, calendar, feedback | Shared by all tabs |
| `sessionStorage` | The signed-in user | One tab |

Passwords are stored as salted PBKDF2 hashes (150,000 iterations) through the Web Crypto API.
Tabs pick up each other's changes through `storage` events.

</details>

<p align="right"><a href="#-makanpintar">⬆ back to top</a></p>

---

## 🎬 5-minute demo

Open two tabs and tick the steps off as you go.

<details>
<summary><b>▶ Show the full walkthrough</b></summary>

<br>

**Tab 1 = new vendor · Tab 2 = admin, then student**

- [ ] **Tab 1:** sign up as *Ani Rahman*, `ani@vendor.my`, role **Vendor**, password `password1`
- [ ] **Tab 1:** register *Nasi Lemak Kak Ani* at Cafe Lestari, stall 03 → "Waiting for admin approval"
- [ ] **Tab 2:** sign in as **Admin**. The Manage badge shows 1
- [ ] **Tab 2:** Manage → Approvals → **Reject**, reason "Stall number not found"
- [ ] **Tab 1:** the reason appears live. Change stall number to 04 → **Resubmit**
- [ ] **Tab 2:** **Approve** → Tab 1 shows "Your stall was approved!" and the tabs unlock
- [ ] **Tab 1:** Menu → add *Nasi Lemak Ayam*, RM5.00. Make sure the stall is **Open**
- [ ] **Tab 2:** log out, sign in as **Student**. The new meal shows in Explore
- [ ] **Tab 2:** order 2 → "Order Sent!" (RM10.00)
- [ ] **Tab 1:** Orders → Accept → Start preparing → Mark ready → Mark collected
- [ ] **Tab 2:** watch every step update, including the "ready" toast
- [ ] **Tab 2:** sign in as **Admin** → **Insights**, switch 7 / 14 / 30 days
- [ ] **Tab 2:** Manage → Accounts → search "ani" → **Suspend** → Tab 1 is signed out

The full checklist with expected results is in [`docs/demo-checklist.md`](docs/demo-checklist.md).

</details>

<p align="right"><a href="#-makanpintar">⬆ back to top</a></p>

---

## 🧪 Tests

The tests are plain Node scripts with no dependencies. They load the browser modules with a fake
`window` and `localStorage`.

<table>
<tr>
<th>PowerShell</th>
<th>bash / zsh</th>
</tr>
<tr>
<td>

```powershell
Get-ChildItem tests\*.js | ForEach-Object { node $_.FullName }
```

</td>
<td>

```bash
for f in tests/*.js; do node "$f"; done
```

</td>
</tr>
</table>

<details>
<summary><b>📋 What each test covers</b></summary>

<br>

| File | Covers |
| :-- | :-- |
| `auth-profile-test.js` | Profile updates in the auth store |
| `calendar-test.js` | Month grid maths and the shared calendar HTML |
| `demo-data-test.js` | Demo data is repeatable, valid, follows the calendar and never overwrites stored data |
| `feedback-filter-test.js` | Admin feedback filters, counts and summary |
| `gate-test.js` | Sign-in gate and onboarding slide maths |
| `store-events-test.js` | Calendar entries, the upcoming filter and vendor dashboard numbers |
| `store-stall-test.js` | Stall fields, per-stall stats and the admin's last action |
| `store-trends-test.js` | Stall status history, trend lines and the feedback store |

</details>

<p align="right"><a href="#-makanpintar">⬆ back to top</a></p>

---

## 📁 Project structure

<details>
<summary><b>🗂️ Show the file tree</b></summary>

<br>

```text
FindMeal-/
├── index.html               # Student app: onboarding, Explore, Swap, Order, My Orders, Profile
├── vendor.html              # Vendor app: Orders, Menu, Stall, Profile
├── vendor-dashboard.html    # Vendor calendar and numbers
├── admin.html               # Admin app: Dashboard, Insights, Manage, Feedback, Profile
├── signin.html · signup.html · forgot-password.html · reset-password.html
│
├── css/
│   ├── base.css             # Design tokens, layout, nav, sheets, toasts
│   ├── auth.css             # Auth forms, input pills, custom dropdowns
│   ├── console.css          # Shared vendor/admin cards, buttons, forms
│   └── ...                  # One file per page or feature
│
├── js/
│   ├── core/                # Shared modules
│   │   ├── auth-store.js    #   Accounts, hashing, sessions, redirects
│   │   ├── store.js         #   Stalls, menus, orders, calendar, feedback, stats
│   │   ├── demo-data.js     #   Seeded 30-day campus history
│   │   ├── shell.js         #   Vendor/admin page shell (nav, sheets, toasts)
│   │   ├── dropdown.js      #   Turns every <select> into the custom dropdown
│   │   ├── calendar.js · charts.js · gate.js · alert-dialog.js · ...
│   ├── pages/               # Student pages and auth screens
│   ├── vendor/              # Vendor tabs
│   └── admin/               # Admin tabs
│
├── docs/                    # Auth, calendar, loading indicator and demo notes
└── tests/                   # Headless Node tests
```

</details>

<details>
<summary><b>🎨 Design notes</b></summary>

<br>

- **Mobile-first** layout with a bottom navigation bar for every role.
- **Brand green** `#00B14F`, the **Plus Jakarta Sans** font and **Material Symbols** icons.
- One dropdown style everywhere: the role picker on sign-in is the model for every select.
- Errors on the auth screens use an alert dialog with a suggested next step. Other forms show an inline banner.

</details>

<p align="right"><a href="#-makanpintar">⬆ back to top</a></p>

---

## ⚠️ Limitations

> [!WARNING]
> **MakanPintar is a client-only prototype.** All data lives in your browser, so anyone with
> DevTools can read or change it. It is fine for a demo or coursework, not for real users.

- **Forgot password is simulated:** no email is sent, and the 6-digit code appears on screen.
- **Data stays on one device:** clearing site data resets everything back to the demo state.

More detail is in [`docs/auth.md`](docs/auth.md).

<div align="center">

<br>

Made for hungry students on campus 🍽️

</div>
