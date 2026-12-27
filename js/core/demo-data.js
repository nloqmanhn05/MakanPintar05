/* ==========================================================================
   MakanPintar: Demo data (client-only prototype, no DOM)
   Fills a fresh browser with a believable campus: extra stalls in every
   approval state, 30 days of orders, past and upcoming calendar entries and
   some feedback, so every vendor and admin screen has something to show.

   Order counts follow the calendar: a holiday or break is quiet, an exam week
   or campus event is busy. Numbers come from a seeded generator, so every
   browser gets the same history (dated back from today).

   The extra accounts themselves are created in auth-store.js (they need
   password hashing). Load this file before store.js; store.js calls seed().
   Seeding is guarded by mp_demo_data_v1, never deletes anything and skips ids
   that already exist, so running it twice changes nothing.
   Exposes window.MakanDemoData.
   ========================================================================== */
(function () {
  'use strict';

  const FLAG = 'mp_demo_data_v1';
  const DAY_MS = 86400000;
  const HISTORY_DAYS = 30;

  // Orders per day = base x factor of the day type. Holiday > Break > Exam > Event > weekend.
  const FACTORS = { Weekday: 1, Weekend: 0.4, Holiday: 0.15, Break: 0.2, Exam: 1.3, Event: 1.2 };
  const TYPE_ORDER = ['Holiday', 'Break', 'Exam', 'Event'];

  // Hour of day -> how popular it is for ordering.
  const HOUR_WEIGHTS = [[7, 1], [8, 4], [9, 2], [10, 1], [11, 3], [12, 8], [13, 8], [14, 3],
    [15, 2], [16, 2], [17, 3], [18, 4], [19, 2], [20, 1]];

  const REJECT_REASONS = ['Sold out', 'Too busy right now', 'Stall closing soon'];
  const CANCEL_REASONS = ['Gas ran out', 'Out of ingredients'];

  /* ---------- helpers ---------- */

  // Small seeded random generator (mulberry32), so the history never changes between browsers.
  function rng(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function dateKey(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // Midnight, `offset` days before the day of `now` (calendar days, safe across clock changes).
  function dayStart(now, offset) {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset).getTime();
  }

  function keyAt(now, offset) {
    return dateKey(dayStart(now, offset));
  }

  function pickWeighted(rand, list, weightOf) {
    let total = 0;
    list.forEach((x) => { total += weightOf(x); });
    let roll = rand() * total;
    for (let i = 0; i < list.length; i++) {
      roll -= weightOf(list[i]);
      if (roll < 0) return list[i];
    }
    return list[list.length - 1];
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  /* ---------- what the demo contains ---------- */

  // Vendors and their stalls. Siti's stall already exists from the older seed.
  const STALL_DEFS = [
    {
      key: 'siti', id: 'stall-demo-siti', vendorEmail: 'vendor@makanpintar.my', existing: true,
      status: 'approved', base: 20, live: [['pending', 'amir'], ['accepted', null], ['preparing', null], ['ready', 'amir']],
      items: [
        { id: 'mi-demo-mee', name: 'Mee Goreng Mamak', description: '1 plate (Mee + Egg + Sayur)', price: 4.5, prepTime: 'Fresh 4-6m', weight: 6 },
        { id: 'mi-demo-nasigoreng', name: 'Nasi Goreng Kampung', description: '1 plate (Fried Rice + Ikan Bilis)', price: 5.0, prepTime: 'Fresh 3-5m', weight: 7 },
        { id: 'mi-demo-tehtarik', name: 'Teh Tarik', description: '1 cup (Hot)', price: 1.8, prepTime: 'Ready now', weight: 8 },
        { id: 'mi-demo-nasilemak', name: 'Nasi Lemak Ayam', description: '1 plate (Rice + Fried Chicken + Sambal)', price: 6.5, prepTime: 'Fresh 4-6m', weight: 9 },
        { id: 'mi-demo-roticanai', name: 'Roti Canai (2 pcs)', description: '2 pcs with dhal', price: 2.4, prepTime: 'Fresh 3-4m', weight: 5 },
        { id: 'mi-demo-miloais', name: 'Milo Ais', description: '1 cup (Iced)', price: 2.2, prepTime: 'Ready now', weight: 5 }
      ]
    },
    {
      key: 'ani', id: 'stall-demo-ani', vendorEmail: 'ani.vendor@makanpintar.my',
      name: 'Dapur Kak Ani', locIdx: 0, stallNo: '02', cuisine: 'Malay home cooking', openingHours: '8am - 5pm',
      description: 'Beside the entrance, look for the red signboard.',
      status: 'approved', createdDaysAgo: 27, decidedDaysAgo: 26, base: 12,
      live: [['pending', null], ['accepted', null]],
      items: [
        { id: 'mi-demo-ani-penyet', name: 'Ayam Penyet', description: '1 plate (Rice + Smashed Chicken + Sambal)', price: 7.5, prepTime: 'Fresh 6-8m', weight: 9 },
        { id: 'mi-demo-ani-kerabu', name: 'Nasi Kerabu', description: '1 plate (Blue Rice + Herbs + Keropok)', price: 6.0, prepTime: 'Fresh 3-5m', weight: 5 },
        { id: 'mi-demo-ani-curry', name: 'Nasi Ayam Masak Merah', description: '1 plate (Rice + Chicken in Tomato Gravy)', price: 6.8, prepTime: 'Fresh 4-6m', weight: 6 },
        { id: 'mi-demo-ani-kuih', name: 'Kuih Talam (3 pcs)', description: '3 pcs', price: 2.0, prepTime: 'Ready now', weight: 3 },
        { id: 'mi-demo-ani-sirap', name: 'Sirap Bandung', description: '1 cup (Iced)', price: 2.0, prepTime: 'Ready now', weight: 5 }
      ]
    },
    {
      key: 'rahman', id: 'stall-demo-rahman', vendorEmail: 'rahman.vendor@makanpintar.my',
      name: 'Gerai Rahman Burger', locIdx: 2, stallNo: '11', cuisine: 'Burgers and snacks', openingHours: '11am - 10pm',
      description: 'Food truck style counter at the left side of the food court.',
      status: 'approved', createdDaysAgo: 23, decidedDaysAgo: 22, base: 8,
      live: [['pending', null], ['preparing', null]],
      items: [
        { id: 'mi-demo-rah-ayam', name: 'Burger Ayam Special', description: '1 burger (Chicken + Egg + Cheese)', price: 6.0, prepTime: 'Fresh 5-7m', weight: 8 },
        { id: 'mi-demo-rah-daging', name: 'Burger Daging', description: '1 burger (Beef + Onion)', price: 7.0, prepTime: 'Fresh 5-7m', weight: 6 },
        { id: 'mi-demo-rah-fries', name: 'Cheese Fries', description: '1 box', price: 4.5, prepTime: 'Fresh 3-4m', weight: 4 },
        { id: 'mi-demo-rah-cola', name: 'Iced Lemon Tea', description: '1 cup (Iced)', price: 2.5, prepTime: 'Ready now', weight: 4 }
      ]
    },
    {
      key: 'chong', id: 'stall-demo-chong', vendorEmail: 'chong.vendor@makanpintar.my',
      name: "Chong's Noodle House", locIdx: 3, stallNo: '04', cuisine: 'Noodles', openingHours: '9am - 4pm',
      description: 'Next to the cashier counter.',
      status: 'pending', createdDaysAgo: 2, base: 0, items: []
    },
    {
      key: 'limah', id: 'stall-demo-limah', vendorEmail: 'limah.vendor@makanpintar.my',
      name: 'Kuih Mak Limah', locIdx: 1, stallNo: '06', cuisine: 'Kuih and desserts', openingHours: '8am - 3pm',
      description: 'Small table near the drinks counter.',
      status: 'rejected', createdDaysAgo: 8, decidedDaysAgo: 7, base: 0, items: [],
      rejectReason: 'Stall 06 at Kolej Dahlia Cafe already belongs to Warung Siti. Please check your stall number.'
    }
  ];

  // Calendar entries in the past, so the order history shows what a holiday or exam week does.
  const PAST_EVENTS = [
    { id: 'ev-demo-past-1', title: 'Short semester break', type: 'Break', from: -26, to: -24, note: 'Most students went home for the long weekend.' },
    { id: 'ev-demo-past-2', title: 'Awal Muharram holiday', type: 'Holiday', from: -16, to: -16, note: 'No classes. The campus was almost empty.' },
    { id: 'ev-demo-past-3', title: 'Quiz and test week', type: 'Exam', from: -9, to: -5, note: 'Students stayed on campus to revise. Lunch was very busy.' },
    { id: 'ev-demo-past-4', title: 'Sports Day', type: 'Event', from: -2, to: -2, note: 'Open field event. Drinks sold out early.' }
  ];

  const FEEDBACK_DEFS = [
    { id: 'fb-demo-1', from: 'nurul.izzah@student.upnm.edu.my', category: 'Food quality', message: 'The nasi lemak was cold when I picked it up.', ago: 2, status: 'open' },
    { id: 'fb-demo-2', from: 'daniel.tan@student.upnm.edu.my', category: 'Pricing', message: 'Teh tarik price went up without any notice.', ago: 10, status: 'resolved', resolvedAgo: 8 },
    { id: 'fb-demo-3', from: 'farah.nabila@student.upnm.edu.my', category: 'Hygiene', message: 'Tables at the food court were not wiped after lunch.', ago: 1, status: 'open' },
    { id: 'fb-demo-4', from: 'priya.nair@student.upnm.edu.my', category: 'Stall service', message: 'I waited 25 minutes after my order showed Ready.', ago: 6, status: 'resolved', resolvedAgo: 4 },
    { id: 'fb-demo-5', from: 'haziq.iskandar@student.upnm.edu.my', category: 'App problem', message: 'The order page did not refresh until I reloaded it.', ago: 4, status: 'open' },
    { id: 'fb-demo-6', from: 'vendor@makanpintar.my', category: 'Water & electricity', message: 'The socket at stall 06 keeps tripping during the lunch rush.', ago: 3, status: 'open' },
    { id: 'fb-demo-7', from: 'ani.vendor@makanpintar.my', category: 'Damaged infrastructure', message: 'The gas valve at my back counter is leaking slightly.', ago: 12, status: 'resolved', resolvedAgo: 9 },
    { id: 'fb-demo-8', from: 'rahman.vendor@makanpintar.my', category: 'Cleanliness & pests', message: 'Rats seen near the bins behind the food court.', ago: 5, status: 'open' }
  ];

  /* ---------- calendar-driven demand ---------- */

  // The day type for a date: the strongest calendar entry on it, else weekend or weekday.
  function dayType(key, events) {
    for (let i = 0; i < TYPE_ORDER.length; i++) {
      const type = TYPE_ORDER[i];
      if ((events || []).some((e) => e.type === type && e.startDate <= key && e.endDate >= key)) return type;
    }
    const [y, m, d] = key.split('-').map(Number);
    const dow = new Date(y, m - 1, d).getDay();
    return dow === 0 || dow === 6 ? 'Weekend' : 'Weekday';
  }

  /* ---------- builders ---------- */

  function buildEvents(now) {
    return PAST_EVENTS.map((e) => ({
      id: e.id,
      title: e.title,
      type: e.type,
      startDate: keyAt(now, -e.from),
      endDate: keyAt(now, -e.to),
      note: e.note,
      createdBy: 'admin@makanpintar.my',
      createdAt: dayStart(now, 30)
    }));
  }

  function buildStallsAndMenus(now, ctx) {
    const stalls = [];
    const items = [];
    const images = ctx.images || [];
    let imageIdx = 0;
    STALL_DEFS.forEach((def) => {
      if (def.existing && !ctx.includeSiti) return;
      const created = def.createdDaysAgo != null ? dayStart(now, def.createdDaysAgo) + 9 * 3600000 : dayStart(now, 30);
      const decided = def.decidedDaysAgo != null ? dayStart(now, def.decidedDaysAgo) + 11 * 3600000 : created;
      if (!def.existing) {
        const history = [{ status: 'pending', at: created }];
        if (def.status !== 'pending') history.push({ status: def.status, at: decided });
        const locations = ctx.locations || [];
        stalls.push({
          id: def.id,
          vendorEmail: def.vendorEmail,
          name: def.name,
          location: locations.length ? locations[def.locIdx % locations.length] : 'Campus cafeteria',
          stallNo: def.stallNo,
          description: def.description,
          cuisine: def.cuisine,
          openingHours: def.openingHours,
          phone: '',
          isOpen: def.status === 'approved',
          status: def.status,
          rejectReason: def.rejectReason || '',
          createdAt: created,
          updatedAt: decided,
          statusHistory: history
        });
      }
      def.items.forEach((it) => {
        items.push({
          id: it.id,
          stallId: def.id,
          name: it.name,
          description: it.description,
          price: it.price,
          prepTime: it.prepTime,
          image: images.length ? images[imageIdx++ % images.length] : '',
          createdAt: created
        });
      });
    });
    return { stalls, items };
  }

  function statusSteps(finalStatus) {
    const order = ['pending', 'accepted', 'preparing', 'ready', 'collected'];
    return order.slice(0, order.indexOf(finalStatus) + 1);
  }

  function makeOrder(def, item, student, qty, createdAt, finalStatus, rand, seq, now, ctx, reason) {
    // Each step takes a little while, so the history looks like a real kitchen.
    const gaps = { accepted: 60000 + rand() * 60000, preparing: 120000 + rand() * 120000, ready: 360000 + rand() * 300000, collected: 240000 + rand() * 360000 };
    const history = [{ status: 'pending', at: createdAt }];
    let at = createdAt;
    if (finalStatus === 'rejected') {
      history.push({ status: 'rejected', at: createdAt + 60000 + rand() * 120000 });
    } else if (finalStatus === 'cancelled') {
      history.push({ status: 'accepted', at: createdAt + gaps.accepted });
      history.push({ status: 'cancelled', at: createdAt + gaps.accepted + 300000 + rand() * 300000 });
    } else {
      statusSteps(finalStatus).slice(1).forEach((s) => {
        at = Math.min(at + gaps[s], now);
        history.push({ status: s, at });
      });
    }
    const total = round2(item.price * qty);
    return {
      id: 'ord-demo-' + def.key + '-' + String(seq).padStart(4, '0'),
      token: 'M' + (10 + (seq % 90)),
      mealId: item.id,
      dish: item.name,
      stall: def.name,
      stallId: def.id,
      source: 'vendor',
      studentEmail: student.email,
      studentName: student.name,
      qty,
      addons: [],
      addonIds: [],
      unitPrice: item.price,
      total,
      totalText: 'RM' + total.toFixed(2),
      image: item.image || ctx.placeholder || '',
      status: finalStatus,
      reason: reason || '',
      history,
      createdAt
    };
  }

  // 30 days of orders per approved stall, plus a few live ones for today.
  function buildOrders(now, ctx, stallItems) {
    const orders = [];
    const events = ctx.events || [];
    const students = ctx.students || [];
    const stallDefs = STALL_DEFS.filter((d) => d.status === 'approved' && (!d.existing || ctx.includeSiti));
    if (!students.length) return orders;

    stallDefs.forEach((def, stallIdx) => {
      const items = stallItems[def.id] || [];
      if (!items.length) return;
      const rand = rng(1000 + stallIdx * 97);
      const weightOf = (it) => (def.items.find((d) => d.id === it.id) || {}).weight || 1;
      let seq = 0;
      const made = [];

      for (let offset = HISTORY_DAYS - 1; offset >= 0; offset--) {
        const start = dayStart(now, offset);
        const type = dayType(dateKey(start), events);
        const count = Math.round(def.base * FACTORS[type] * (0.85 + rand() * 0.3));
        const times = [];
        for (let i = 0; i < count; i++) {
          const hour = pickWeighted(rand, HOUR_WEIGHTS, (h) => h[1])[0];
          times.push(start + hour * 3600000 + Math.floor(rand() * 60) * 60000 + Math.floor(rand() * 60) * 1000);
        }
        times.sort((a, b) => a - b);
        times.forEach((createdAt) => {
          // Today: stop 25 minutes ago, the live orders below cover the last few minutes.
          if (createdAt > now - 25 * 60000) return;
          const item = pickWeighted(rand, items, weightOf);
          const student = pickWeighted(rand, students, (s) => (s.email === ctx.mainStudent ? 3 : 1));
          const q = rand();
          const qty = q < 0.6 ? 1 : q < 0.9 ? 2 : 3;
          const roll = rand();
          let status = 'collected';
          let reason = '';
          if (roll >= 0.95) {
            status = 'cancelled';
            reason = CANCEL_REASONS[Math.floor(rand() * CANCEL_REASONS.length)];
          } else if (roll >= 0.9) {
            status = 'rejected';
            reason = REJECT_REASONS[Math.floor(rand() * REJECT_REASONS.length)];
          }
          seq += 1;
          made.push(makeOrder(def, item, student, qty, createdAt, status, rand, seq, now, ctx, reason));
        });
      }

      // Live orders: a few minutes old, one in each step the vendor can act on.
      (def.live || []).forEach((spec, i) => {
        const [status, who] = spec;
        const age = [3, 7, 13, 21][i % 4] * 60000;
        const student = who === 'amir'
          ? (students.find((s) => s.email === ctx.mainStudent) || students[0])
          : students[(i + stallIdx) % students.length];
        const item = items[(i * 2 + stallIdx) % items.length];
        seq += 1;
        const order = makeOrder(def, item, student, 1 + (i % 2), now - age, status, rand, seq, now, ctx, '');
        order.history = order.history.filter((h) => h.at <= now);
        made.push(order);
      });

      made.forEach((o) => orders.push(o));
    });

    return orders.sort((a, b) => b.createdAt - a.createdAt);
  }

  function buildFeedback(now, ctx) {
    const users = new Map((ctx.accounts || []).map((a) => [a.email, a]));
    const out = [];
    FEEDBACK_DEFS.forEach((f) => {
      const user = users.get(f.from);
      if (!user) return;
      out.push({
        id: f.id,
        fromEmail: user.email,
        fromName: user.name,
        role: user.role,
        category: f.category,
        message: f.message,
        status: f.status,
        createdAt: dayStart(now, f.ago) + 15 * 3600000,
        resolvedAt: f.status === 'resolved' ? dayStart(now, f.resolvedAgo) + 10 * 3600000 : null
      });
    });
    return out;
  }

  // ctx: { locations, images, placeholder, accounts[{name,email,role,status}], includeSiti, existingEvents }
  function build(now, ctx) {
    const c = ctx || {};
    const accounts = c.accounts || [];
    const students = accounts.filter((a) => a.role === 'Student' && a.status !== 'suspended');
    const events = buildEvents(now);
    const menus = buildStallsAndMenus(now, c);
    const itemsByStall = {};
    menus.items.forEach((it) => { (itemsByStall[it.stallId] = itemsByStall[it.stallId] || []).push(it); });
    const orders = buildOrders(now, {
      ...c,
      students,
      events: events.concat(c.existingEvents || [])
    }, itemsByStall);
    return {
      stalls: menus.stalls,
      menuItems: menus.items,
      events,
      orders,
      feedback: buildFeedback(now, { accounts })
    };
  }

  /* ---------- writing into localStorage ---------- */

  function loadList(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  // Adds the entries whose id is not stored yet. Returns how many were added.
  function mergeById(key, entries) {
    const stored = loadList(key);
    const ids = new Set(stored.map((x) => x && x.id));
    const fresh = entries.filter((x) => !ids.has(x.id));
    if (!fresh.length) return 0;
    try {
      localStorage.setItem(key, JSON.stringify(stored.concat(fresh)));
    } catch {
      return 0;
    }
    return fresh.length;
  }

  // opts: { placeholder }. Safe to call on every page load.
  function seed(opts) {
    try {
      if (localStorage.getItem(FLAG) === '1') return false;
    } catch {
      return false;
    }
    const Auth = window.MakanAuth;
    if (!Auth || !Array.isArray(Auth.DEMO_EXTRA_ACCOUNTS)) return false;
    const DATA = window.MAKAN_DATA || { locations: [], meals: [] };

    const accounts = [Auth.DEMO_ACCOUNT, Auth.DEMO_VENDOR].concat(Auth.DEMO_EXTRA_ACCOUNTS)
      .map((a) => ({ name: a.name, email: a.email, role: a.role, status: a.status || 'active' }));

    const built = build(Date.now(), {
      locations: DATA.locations,
      images: (DATA.meals || []).map((m) => m.image).filter(Boolean),
      placeholder: opts && opts.placeholder,
      accounts,
      mainStudent: Auth.DEMO_ACCOUNT.email,
      includeSiti: loadList('mp_stalls').some((s) => s.id === 'stall-demo-siti'),
      existingEvents: loadList('mp_events')
    });

    mergeById('mp_stalls', built.stalls);
    mergeById('mp_menu_items', built.menuItems);
    mergeById('mp_events', built.events);
    mergeById('mp_orders', built.orders);
    mergeById('mp_feedback', built.feedback);
    try { localStorage.setItem(FLAG, '1'); } catch { /* ignore */ }
    return true;
  }

  window.MakanDemoData = { FLAG, FACTORS, HISTORY_DAYS, STALL_DEFS, dayType, build, seed };
})();
