# Demo checklist (about 5 minutes)

## Setup

1. Serve the folder over **localhost** (password hashing needs a secure context, so
   `file://` does not work). From the project folder run one of:
   - `npx serve .` then open the URL it prints
   - `python -m http.server 8000` then open `http://localhost:8000`
2. Open **two tabs** side by side. Each tab has its own login.
3. Fresh start: DevTools → Application → Storage → **Clear site data**, then reload.
   The demo accounts are recreated automatically.

Demo accounts (also one-tap buttons on the sign-in page):

| Role | Email | Password |
| --- | --- | --- |
| Student | `amir.hakim@student.upnm.edu.my` | `campus123` |
| Vendor | `vendor@makanpintar.my` | `vendor1234` |
| Admin | `admin@makanpintar.my` | `admin1234` |

## The story

| # | Tab | Do | Expect |
| --- | --- | --- | --- |
| 1 | Tab 1 | `signup.html`: name "Ani Rahman", email `ani@vendor.my`, role **Vendor**, password `password1` | Lands on `vendor.html` Stall tab. Orders and Menu tabs show a lock. |
| 2 | Tab 1 | Register "Nasi Lemak Kak Ani", Cafe Lestari, stall 03 | "Waiting for admin approval" |
| 3 | Tab 2 | Sign in as **Admin** | Dashboard with donut charts. Manage badge shows 1. |
| 4 | Tab 2 | Manage → Approvals → Reject, reason "Stall number not found" | Tab 1 shows the reason live, with "Resubmit for approval". |
| 5 | Tab 1 | Change stall number to 04 → Resubmit | Tab 2: stall is back in the queue. |
| 6 | Tab 2 | Approve | Tab 1: toast "Your stall was approved!", tabs unlock. |
| 7 | Tab 1 | Menu → Add item "Nasi Lemak Ayam", RM5.00. Stall tab: switch is **Open**. | Item listed with RM5.00. |
| 8 | Tab 2 | Log out, sign in as **Student** | Explore shows "Nasi Lemak Ayam" from Nasi Lemak Kak Ani. |
| 9 | Tab 2 | Open it, quantity 2, Make Order | "Order Sent! / Waiting for stall", 2x RM10.00. My Orders: "Waiting for stall · M##". |
| 10 | Tab 1 | Orders tab (badge 1) → Accept → Start preparing → Mark ready | Tab 2 updates each step; toast "M## is ready!" |
| 11 | Tab 1 | Mark collected | Tab 2 shows Collected. |
| 12 | Tab 2 | Order again | — |
| 13 | Tab 1 | Reject → "Sold out" | Tab 2 shows "Rejected" with "Sold out". |
| 14 | Tab 2 | Order again, then **Cancel** on My Orders | "Cancelled by student". Cancel is gone once a stall accepts. |
| 15 | Tab 2 | Order once more (leave it open). Log out, sign in as **Admin** | Dashboard: orders today, donut charts, orders per stall with Nasi Lemak Kak Ani, top items. |
| 15b | Tab 2 | **Stats** tab → switch 7 / 14 / 30 days | Three line charts (users, stall status, orders) redraw, and both report tables update. |
| 15c | Tab 1 | As the student: Profile → **Help & Support** → pick "Pricing", send a complaint. As the vendor: Profile → **Send feedback** | Tab 2 Feedback badge goes up and a toast appears. |
| 15d | Tab 2 | **Feedback** tab | Complaints grouped by category. Filter by Students / Vendors, then press **Mark resolved**: the open count drops. |
| 16 | Tab 2 | Manage → Accounts → search "ani" → Suspend → confirm | Toast "1 open order cancelled". Tab 1 is signed out with "Your account has been suspended". |
| 17 | Tab 1 | Try signing in as `ani@vendor.my` | "Account suspended". As the student, the stall is gone from Explore and the open order shows "Account suspended". |
| 18 | Tab 2 | Reactivate | Vendor can sign in again. The stall is approved but Closed until the vendor opens it. |

## Quick checks per area

- **Sign-in routing:** each demo account lands on its own page. Choosing the wrong role
  shows "This is a … account". A vendor opening `admin.html` or `index.html` is redirected.
- **Stall registration:** empty fields show an error. Pending persists after reload.
- **Approval:** rejecting needs a reason. Approve unlocks the vendor tabs without reload.
- **Menu:** price 0 or empty name is refused. Edits and deletes persist after reload.
- **Student side:** pending or suspended stalls never show. A closed stall shows
  "Stall closed" and the button is disabled. Vendor items have no add-on chips.
- **Orders:** two students only see their own orders. Orders survive logout. Listed (mock)
  stall orders still use Collected / Reopen.
- **Suspension:** a suspended student's open tab signs out and they cannot sign in.
  Admins cannot be suspended.
- **Change password:** works for every role and "Back to Profile" returns to that role's page.
- **Vendor profile:** shows the stall card with its status. Approved stalls show an
  Open/Closed switch (closing blocks student orders) and today's orders, open, collected and RM.
  "Edit Stall Details" opens a sheet with cuisine, hours and phone. A bad phone is refused.
  A rejected stall resubmits from the sheet. A suspended stall is read-only. "Edit Name" updates the header.
- **Admin profile:** shows stalls to approve and open feedback. The stalls count opens Manage.
  "Last action" updates after approve, reject, suspend or reactivate. "Edit Name" updates the header.
- **Admin Dashboard:** four donut charts (users, stall status, order status, feedback). A ring
  with no data stays grey and says so. The centre number matches the legend total.
- **Admin Stats:** three line charts over 7 / 14 / 30 days with whole-number gridlines. Series
  with the same values are told apart by dash pattern. Report tables show start, now and change.
- **Admin Manage:** one tab for approvals and accounts. The Approvals segment shows how many
  stalls are waiting; the account search and filters still work after switching panels.
- **Admin Feedback:** complaints grouped by category, filtered by sender and status. Resolving
  one lowers the nav badge. Empty state explains where complaints come from.
- **Log out:** vendor and admin both ask for confirmation. Cancel stays signed in.
- **Tests:** run `node tests/auth-profile-test.js` and `node tests/store-stall-test.js`.
- **Feedback filter:** the Filter card starts open. Tapping its title hides it and shows a
  summary such as "Everyone · Open". Hiding keeps the filters. Chips show counts that match
  the list after a tap. The search box matches name, email and message, ignores case, and keeps
  focus while typing. Typing `<b>` shows as plain text. "Clear filters" appears only when the
  filters are not Everyone, Open and empty. It resets them and leaves the panel as it was.
- **Feedback filter test:** run `node tests/feedback-filter-test.js`.
