# Plan: Calendar and Vendor Dashboard

## Problem
Vendors can't see upcoming student holidays or campus events, so they over- or under-cook. Admins have no way to publish that information. Vendors also have no overview of their own stall.

## Decisions
- Admin posts entries in **Manage > Posting**. Manage's top-level segments become **Data** (existing Approvals and Accounts, unchanged) and **Posting** (calendar plus add/edit/delete form). Admin nav stays at 5 tabs.
- Entry fields: title, start date, end date, type (Holiday, Exam, Event, Break), short note.
- Vendors see entries read-only, in-app only, with live updates through the `storage` event. No demand-hint percentages.
- New page `vendor-dashboard.html`. The calendar is the main (top) section, followed by: today's orders by status, revenue (today, 7 days, 30 days), top 5 items, orders-per-day trend.
- Vendor nav on both vendor pages: Orders, Menu, Stall, Dashboard, Profile. No separate Calendar tab.
- Dashboard shows only the vendor's own stall. It is locked until the stall is approved. Same redirect rules as `vendor.html`. Suspended vendors are blocked.

## Tasks
1. **Event data layer.** `mp_events` key and MakanStore functions: add, update, remove, list, listUpcoming(days). Validate title, type, dates (end not before start). Admin-only writes. Tests in `tests/`.
2. **Shared calendar component.** `js/core/calendar.js` plus CSS. Month grid, type colours, prev/next, today highlight, aria and keyboard support, multi-day entries. Modes: view and edit.
3. **Admin Manage Data / Posting segments.** `admin.html` and `js/admin/manage.js`. Keep the Approvals badge. Existing behaviour unchanged.
4. **Admin posting form.** `js/admin/posting.js`. Editable calendar, form, inline `.auth-error`, delete confirmation, record to `mp_admin_last_action`.
5. **Vendor Dashboard page and nav.** `vendor-dashboard.html`, `js/vendor/dashboard.js`. Role redirects, locked state, Dashboard nav item on both vendor pages.
6. **Calendar section on the Dashboard.** View mode, "Upcoming (next 14 days)" list, empty state, live updates.
7. **Stall monitoring widgets.** `MakanStore.vendorStats(stallId, days)`: today's orders by status, revenue (collected only), top 5 items, orders per day. Render with `js/core/charts.js`.
8. **Upcoming banner on Orders.** Dismissible, links to Dashboard, distinct "today" state.
9. **Seed data and docs.** Sample entries guarded by a seed flag. Update `docs/auth.md` (pages, access, storage keys, calendar and dashboard section).
