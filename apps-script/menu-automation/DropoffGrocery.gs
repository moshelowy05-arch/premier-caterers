/**
 * DropoffGrocery.gs — Premier Caterers   (Ctrl+F word: DROPOFF-ROBOT-V3)
 * ------------------------------------------------------------------
 * Writes each drop-off order's items onto that week's W/E Google Sheet,
 * on the job's tab (#15, #6 ...), one line per item:
 *     part | section | P/M/D | item (— note) | qty × size | vendor
 *
 * This is a NEW, separate file. It does not touch Code.gs or any other
 * file in the project.
 *
 * SAFETY RULES (what it will and won't do)
 *  - Only orders that are SUBMITTED and LINKED to a job # (or booked as
 *    their own job), with a delivery date of today or later.
 *  - Only if that week's W/E sheet already exists. A missing job tab
 *    (#15) is created. Nothing else in the sheet is touched.
 *  - It writes an order only if its part (#15a) is NOT on the tab yet.
 *    If someone already typed that part, it leaves it alone.
 *  - It NEVER changes or deletes rows. If an order changes after it was
 *    written, it adds a yellow "✕ ORDER CHANGED" line near the top of
 *    the tab saying exactly what changed, and puts a to-do on the Hub
 *    for Kenny and Josh. People fix the lines by hand.
 *  - Items with no known vendor say "? new item" (yellow) — add them to
 *    DG_VENDORS below when you know the vendor.
 *  - It never emails anyone.
 *  - VENDOR LIST (added Dec 9 2026): every hour it also puts a "by vendor"
 *    list in columns H-M of each job tab (#1, #2 ...) on this week's and
 *    next week's W/E sheets, if the tab doesn't have one yet. It's one
 *    formula in H1, so it updates itself. It never writes over anything
 *    already in H1:M3, and never touches columns A-F.
 *
 * ONE-TIME TEST (safe — works on a COPY, real sheet untouched):
 *   Pick  DG_testOnCopy  in the function list at the top, click Run.
 *   The log (bottom of the screen) shows a link to the copy. Open it and
 *   look. No Hub to-dos are made in a test. Delete the copy when done.
 *
 * TURN IT ON:   pick  DG_setup  and Run  (then it checks every hour).
 * TURN IT OFF:  pick  DG_stop   and Run.
 * ------------------------------------------------------------------
 */

var DG_PROJECT   = 'premier-caterers-internal-app';
var DG_WE_FOLDER = '14YDEYkCCUyqK4cwhIbGLJwNhp-pLzsV0'; // folder holding the weekly W/E sheets
var DG_TZ        = 'America/New_York';
var DG_HUB_OWNERS = ['owner', 'josh'];                  // Kenny's and Josh's Hub to-do lists
var DG_SKIP = '— leave off';                             // vendor value = not a grocery line
var DG_NEW  = '? new item';

// Item name (lower case) → vendor. From Kenny's vendor review, Dec 9 2026.
var DG_VENDORS = {
  "10\" cheesecake (plain or assorted flavors)": "strauss ???",
  "any other asian items": "premier",
  "apple crisp": "premier",
  "asian beef or chicken with vegetables": "premier",
  "assorted 3\" quiches": "premier",
  "assorted mini muffins": "chefs",
  "assorted miniature fancy pastries": "strauss ???",
  "baby kale, quinoa and avocado salad": "aisle",
  "bagels": "bagels",
  "baked ziti": "premier",
  "basmati rice": "premier",
  "basmati rice with dried cranberries and almonds": "premier",
  "bbq beef": "premier",
  "black bean and couscous salad": "premier",
  "blood orange salad with leafy lettuces, pomegranate seeds and blood red oranges": "aisle",
  "borekos": "chefs",
  "bottled spring water": "rd",
  "breaded fish fingers": "bertram",
  "breaded mozzarella sticks": "bertram",
  "broccoli cashew salad": "bertram",
  "brownies and blondies": "chefs",
  "caesar salad": "bertram",
  "california salad": "aisle",
  "chair covers (white, black, or ivory)": "premier",
  "chair rentals (price varies by type)": "premier",
  "challah rolls": "strauss ???",
  "chicken nuggets or fingers (plain, pretzel, coconut, cap'n crunch, pepper)": "premier",
  "chicken poppers": "premier",
  "chicken soup": "premier",
  "cholent": "premier",
  "chopped fruit": "premier",
  "chopped liver / crackers": "chefs",
  "cinnamon buns": "chefs",
  "coffee station (3 urns, coffee, tea, milk, sugar, cups/lids)": "aisle",
  "coffee urns": "premier",
  "couscous": "premier",
  "crackers": "bertram",
  "cranberry and slivered almond infused quinoa": "premier",
  "creamy cole slaw": "bertram",
  "croissants": "bagels",
  "crudité and dip": "premier",
  "crunchy rainbow cabbage salad": "bertram",
  "cucumber and dill salad": "premier",
  "custom logo / name cookies (3 dz min)": "strauss ???",
  "deli platters (turkey, pastrami, corned beef, rye, condiments)": "premier",
  "dilled rice": "premier",
  "donut decorating station": "premier",
  "donuts": "sterns",
  "egg salad": "premier",
  "egg salad wrap with alfalfa sprouts": "premier",
  "eggplant rollatini": "bertram",
  "extra large ceremonial challah": "strauss ???",
  "falafel wrap (falafel, israeli salad, hummus, techina)": "premier",
  "farro grain": "premier",
  "farro grain salad": "premier",
  "fettuccini alfredo": "premier",
  "french beans": "premier",
  "french fries": "rd",
  "french toast with syrup": "chefs",
  "fresh baked cookies (choc chip, oatmeal raisin, double choc)": "chefs",
  "fresh beets salad": "premier",
  "fresh mozzarella, tomato, pesto wrap": "aisle",
  "fried rice": "premier",
  "garlic knots": "chefs",
  "gefilte fish with carrots and horseradish": "ab",
  "general tso chicken": "premier",
  "grape juice": "bertram",
  "greek salad with fresh feta cheese": "bertram",
  "grilled chicken breast wrap w/ honey mustard dressing": "premier",
  "grilled chicken cutlets (spice, mango, or cranberry)": "premier",
  "grilled chicken cutlets, choice of marinade (hot)": "premier",
  "grilled corn and black bean salad, diced red onion, mild vinaigrette": "premier",
  "grilled vegetable wrap (hummus, sun-dried tomato wrap)": "premier",
  "grilled vegetables": "premier",
  "grilled white asparagus": "premier",
  "hash browns": "bertram",
  "herring": "chefs",
  "high quality plasticware (plates, cutlery, cold drink cups)": "premier",
  "honey mustard grilled salmon": "rd",
  "horseradish encrusted salmon": "rd",
  "hot dogs and buns": "chefs",
  "individual glass mason jars, assorted cake and mousse": "strauss ???",
  "israeli couscous": "premier",
  "israeli salad": "premier",
  "juice (oj, apple, cranberry, ruby grapefruit, tomato)": "rd",
  "julienned jicama and fresh citrus": "premier",
  "kale & arugula w/ roasted butternut squash, pomegranate seeds, candied nuts & a pom dressing": "aisle",
  "kishke": "premier",
  "kugel (potato, sweet noodle, yerushalmi, salt & pepper, shalom bayis)": "premier",
  "lachmagine / kibbe / moroccan cigars": "chefs",
  "lasagna rollatini": "bertram",
  "latkes - xl": "premier",
  "lemon pepper spiced grilled salmon": "rd",
  "linen napkins": "a1",
  "linen tablecloth rental": "a1",
  "lo mein, chicken or beef": "premier",
  "london broil wrap w/ wasabi mayo": "premier",
  "lox, whitefish filet and whitefish salad": "rd",
  "marinated baby corn salad": "premier",
  "marinated long carrots": "premier",
  "marsala chicken": "premier",
  "matzo balls": "premier",
  "melange vegetables": "premier",
  "mesclun greens with roasted red peppers and portobello mushrooms": "aisle",
  "middle eastern kibbeh, lachmagine, cigars": "chefs",
  "middle eastern sectional platter": "premier",
  "milk": "aisle",
  "mini beef or dark meat kebobs": "premier",
  "mini franks in blankets": "premier",
  "mini hot dogs (no breading)": "premier",
  "mini meatballs": "premier",
  "mini stuffed cabbage": "premier",
  "miniature beef or chicken dumplings": "chefs",
  "miniature egg rolls, duck sauce": "bertram",
  "miniature potato puffs": "bertram",
  "old fashioned mac & cheese": "bertram",
  "oriental noodles, scallions, water chestnuts, sesame teriyaki dressing": "premier",
  "oriental quinua": "premier",
  "pancakes with syrup": "chefs",
  "papaya, mango & avocado salad": "premier",
  "pargiot chicken wrap with pesto mayo": "premier",
  "parve soup": "premier",
  "pasta": "premier",
  "penne alla vodka": "premier",
  "pesto pasta": "premier",
  "pickles and olives": "bertram",
  "plain and flavored cream cheese": "chefs",
  "poached salmon filets": "rd",
  "potato latkes": "premier",
  "potato salad": "premier",
  "pulled brisket": "premier",
  "quiche 10\"": "premier",
  "quinoa (hot side)": "premier",
  "quinoa tabouli, chopped cucumbers, peppers and parsley": "premier",
  "red cabbage health salad": "bertram",
  "refrigerator rental (price varies by type)": "premier",
  "regular size whole challah": "strauss ???",
  "rice crispy logs, assorted flavors": "premier",
  "rice crispy squares, assorted flavors": "premier",
  "roasted baby red potatoes": "premier",
  "roasted beet salad": "premier",
  "roasted butternut squash and sweet potato salad": "premier",
  "roasted butternut squash salad": "premier",
  "roasted red potatoes": "premier",
  "roasted winter root vegetables": "premier",
  "rugelach": "strauss ???",
  "seasonal fruit platters": "premier",
  "serving pieces": "— leave off",
  "sesame chicken": "premier",
  "shabbos warmer rental (price varies by type)": "premier",
  "shaved celery, asparagus, carrots with an asian flare": "premier",
  "shawarma chicken": "premier",
  "shell pasta with sautéed spinach & onions": "premier",
  "shell pasta with spinach and garlic": "premier",
  "sliced and chunked fancy assorted cheeses": "costco",
  "sliced brisket": "premier",
  "sliced loaf cakes, assorted flavors": "strauss ???",
  "sliced london broil (hot)": "premier",
  "sliced london broil (platter)": "premier",
  "sliced pastrami (hot)": "premier",
  "sliced tomatoes, cucumbers and red onions": "premier",
  "sliders and buns (2 oz)": "chefs",
  "sliders and buns (4 oz)": "chefs",
  "soda (coke, diet coke, seltzer, sprite, orange, ginger ale)": "rd",
  "spinach salad": "aisle",
  "sriracha marinated grilled salmon": "rd",
  "stuffed boneless dark chicken capons": "gg",
  "stuffed chicken roulades": "premier",
  "stuffed french cut chicken breasts": "gg",
  "sun dried tortellini with pesto": "chefs",
  "sushi platter (2 platter min)": "aaa kk",
  "table rentals (price varies by type)": "premier",
  "tabouli inspired quinoa salad": "premier",
  "teriyaki marinated grilled salmon": "rd",
  "toasted orzo": "premier",
  "tomato, baby corn, hearts of palm salad": "premier",
  "tomato, basil and mozzarella": "aisle",
  "tossed salad - dressing on the side": "bertram",
  "trailer walk-in fridge (plugs into standard outlet)": "premier",
  "tri-colored potato salad": "premier",
  "tuna casserole": "premier",
  "tuna fish": "bertram",
  "tuna nicoise salad": "premier",
  "tuna wrap (lettuce, tomato, onion, flour tortilla)": "premier",
  "waffles with syrup": "chefs",
  "waiters (additional hours)": "— leave off",
  "waiters (up to 5 hours)": "— leave off",
  "waldorf salad": "premier",
  "whole poached salmon": "rd",
  "wire racks, water pans and sterno": "premier",
  "xl challah rolls": "strauss ???"
};

/* ================= setup / stop / test ================= */

function DG_setup() {
  DG_stop();
  ScriptApp.newTrigger('DG_run').timeBased().everyHours(1).create();
  Logger.log('Drop-off robot is ON. It checks every hour.');
  DG_run();
}

function DG_stop() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'DG_run') ScriptApp.deleteTrigger(t);
  });
  Logger.log('Drop-off robot timer removed (if there was one).');
}

// Copies each W/E sheet that has drop-offs to write into your own My Drive
// (NOT the W/E folder, so the packing app never sees it) and runs on the copy.
function DG_testOnCopy() {
  var out = DG_core_({ test: true });
  Logger.log(out.join('\n'));
}

function DG_run() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) { Logger.log('Another run is busy — skipping.'); return; }
  try {
    Logger.log(DG_core_({ test: false }).join('\n'));
    Logger.log(DG_vendorLists_().join('\n'));
  }
  finally { lock.releaseLock(); }
}

/* ================= vendor list on each job tab ================= */

// Same items as A-F, sorted by vendor (column F). Skips blank rows and the
// yellow ✕ ORDER CHANGED lines. Reads A2:F400 — the same rows the front
// sheet's auto lists read.
var DG_VENDOR_FORMULA = '=LET(r,A2:F400,d,IFERROR(FILTER(r,INDEX(r,0,1)<>"",INDEX(r,0,1)<>"✕"),""),' +
  'h,{"BY VENDOR — fills itself in, don\'t type in H-M","","","","",""},' +
  'IF(INDEX(d,1,1)="",h,VSTACK(h,SORT(d,ARRAYFORMULA(LOWER(INDEX(d,0,6))),TRUE))))';

// Run by hand once (pick DG_vendorListsNow, click Run) to do it right away.
function DG_vendorListsNow() { Logger.log(DG_vendorLists_().join('\n')); }

function DG_vendorLists_() {
  var log = [];
  var now = new Date();
  var ymd = Utilities.formatDate(now, DG_TZ, 'yyyy-MM-dd').split('-').map(Number);
  var base = new Date(ymd[0], ymd[1] - 1, ymd[2], 12);
  var toSunday = (7 - base.getDay()) % 7;
  [0, 7].forEach(function (extra) {
    var sun = new Date(base.getTime() + (toSunday + extra) * 86400000);
    var want = [sun.getMonth() + 1, sun.getDate(), sun.getFullYear() % 100].join('/');
    var file = DG_findWeek_(want);
    if (!file) { log.push('Vendor list: no W/E ' + want + ' sheet yet.'); return; }
    var ss = SpreadsheetApp.openById(file.getId());
    ss.getSheets().forEach(function (sh) {
      if (!/^#\s*\d+$/.test(sh.getName().trim())) return;
      if (sh.getRange('H1').getFormula()) return;              // already there
      if (sh.getMaxColumns() < 13) sh.insertColumnsAfter(sh.getMaxColumns(), 13 - sh.getMaxColumns());
      var top = sh.getRange('H1:M3').getDisplayValues();
      var used = top.some(function (row) { return row.some(function (c) { return String(c).trim() !== ''; }); });
      if (used) { log.push('Vendor list: skipped ' + file.getName() + ' ' + sh.getName() + ' (H1:M3 not empty)'); return; }
      sh.getRange('H1').setFormula(DG_VENDOR_FORMULA);
      sh.getRange('H1').setFontWeight('bold');
      log.push('Vendor list: added on ' + file.getName() + ' ' + sh.getName());
    });
  });
  if (!log.length) log.push('Vendor list: nothing new.');
  return log;
}

/* ================= the work ================= */

function DG_core_(opt) {
  var log = [];
  var props = PropertiesService.getScriptProperties();
  var pfx = opt.test ? 'dgtest_' : 'dg_';
  if (opt.test) DG_clearProps_(props, 'dgtest_');
  var today = Utilities.formatDate(new Date(), DG_TZ, 'yyyy-MM-dd');

  var catalog = {};
  DG_list_('dropOffCatalog').forEach(function (c) { catalog[c._id] = c; });
  var orders = DG_list_('dropOffOrders');
  var evCache = {}, books = {}; // weekOf -> {ss, sheets cache}

  var seen = {};
  orders.forEach(function (o) {
    var key = pfx + o._id;
    var saved = DG_getJson_(props, key);
    var live = o.status === 'submitted' && (o.linkedEventId || o.bookedEventId);
    if (!live) {
      if (saved && !saved.goneFlagged) {
        // was written, now cancelled / unlinked / back to draft
        var bk0 = DG_book_(books, saved.weekOf, opt, log);
        if (bk0) {
          var sh0 = bk0.ss.getSheetByName(saved.tab);
          if (sh0) DG_flagRow_(sh0, '✕ ORDER ' + (o.status === 'submitted' ? 'UNLINKED' : 'NO LONGER SUBMITTED') + ' — #' + saved.part + ' ' + saved.client + ' — lines below were NOT removed. Check by hand.');
          DG_hub_(opt, 'Drop-off #' + saved.part + ' (' + saved.client + ') was unlinked or cancelled after it was written on the W/E sheet — check tab ' + saved.tab);
          saved.goneFlagged = true; props.setProperty(key, JSON.stringify(saved));
          log.push('FLAGGED gone: ' + saved.part);
        }
      }
      return;
    }
    if (String(o.deliveryDate || '') < today && !saved) return; // past delivery, never written: leave it

    var evId = o.linkedEventId || o.bookedEventId;
    var ev = evCache[evId] || (evCache[evId] = DG_get_('events', evId));
    if (!ev || !ev.weekOf) { log.push('SKIP ' + o._id + ': job not found'); return; }
    var jobNum = DG_short_(ev.eventNumber || ev.job || o.jobNumber);
    if (!jobNum) { log.push('SKIP ' + o._id + ': no job #'); return; }
    var part = o.linkedEventId ? DG_short_(o.subLabel || '') || jobNum : jobNum;
    var tab = '#' + jobNum;
    var client = String(o.clientName || o.organization || o.contactName || '').trim();
    var snap = DG_snapshot_(o);

    var bk = DG_book_(books, ev.weekOf, opt, log);
    if (!bk) { if (!saved) log.push('WAIT ' + part + ': no W/E sheet for ' + ev.weekOf + ' yet'); return; }

    if (saved) {
      if (saved.hash === snap.hash) return;            // nothing changed
      var sh = bk.ss.getSheetByName(saved.tab) || bk.ss.getSheetByName(tab);
      var diff = DG_diff_(saved.lines, snap.lines, saved.notes, snap.notes);
      var stamp = Utilities.formatDate(new Date(), DG_TZ, 'EEE M/d h:mma');
      var msg = '✕ ORDER CHANGED ' + stamp + ' — #' + part + ' ' + client + ' — NOT updated below. Fix by hand: ' + diff;
      if (sh) DG_flagRow_(sh, msg);
      DG_hub_(opt, 'Drop-off #' + part + ' (' + client + ') changed after it was written on the W/E sheet (tab ' + (saved.tab || tab) + '): ' + diff);
      saved.hash = snap.hash; saved.lines = snap.lines; saved.notes = snap.notes;
      props.setProperty(key, JSON.stringify(saved));
      log.push('FLAGGED change: ' + part + ' — ' + diff);
      return;
    }

    var claimKey = pfx + 'part_' + ev.weekOf + '_' + part;
    var owner = props.getProperty(claimKey);
    if (seen[ev.weekOf + part] || (owner && owner !== o._id)) {
      var dupKey = pfx + 'dup_' + o._id;
      if (!props.getProperty(dupKey)) {
        var shd = bk.ss.getSheetByName(tab);
        var dmsg = '✕ SECOND ORDER ON #' + part + ' NOT WRITTEN — ' + client + ' (' + DG_when_(o) + ', order ' + o._id + '). Link it as its own part (' + jobNum + 'a / ' + jobNum + 'b) or type it by hand.';
        if (shd) DG_flagRow_(shd, dmsg);
        DG_hub_(opt, 'Drop-off ' + client + ' (' + DG_when_(o) + ') shares #' + part + ' with another order, so it was NOT written on the W/E sheet. Fix the link or type it on tab ' + tab + '.');
        props.setProperty(dupKey, '1');
        log.push('FLAGGED 2nd order on #' + part + ': ' + client + ' ' + o._id);
      }
      return;
    }
    seen[ev.weekOf + part] = 1;

    var sh2 = bk.ss.getSheetByName(tab), madeTab = false;
    if (!sh2) {
      madeTab = true;
      sh2 = bk.ss.insertSheet(tab, DG_tabIndex_(bk.ss, parseInt(jobNum, 10)));
      sh2.getRange(1, 4).setValue(client + ' — drop off — ' + DG_when_(o)).setFontWeight('bold');
      sh2.setColumnWidth(4, 420);
      log.push('NEW TAB ' + tab);
    }
    if (DG_hasPart_(sh2, part)) { log.push('SKIP #' + part + ': already typed on ' + tab + ' (left alone)'); return; }

    var rows = DG_rows_(o, part, catalog);
    var start = Math.max(sh2.getLastRow() + 2, 3);
    if (madeTab) start = 3;
    else sh2.getRange(start - 1, 4).setValue('drop off #' + part + ' — ' + client + ' — ' + DG_when_(o)).setFontStyle('italic');
    sh2.getRange(start, 1, rows.length, 6).setValues(rows);
    rows.forEach(function (r, i) {
      if (/\?/.test(r[5])) sh2.getRange(start + i, 6).setBackground('#FFE08A');
    });
    props.setProperty(claimKey, o._id);
    props.setProperty(key, JSON.stringify({ weekOf: ev.weekOf, tab: tab, part: part, client: client,
      hash: snap.hash, lines: snap.lines, notes: snap.notes, at: Date.now() }));
    log.push('WROTE #' + part + ' ' + client + ' → ' + bk.name + ' tab ' + tab + ' (' + rows.length + ' lines)');
  });

  Object.keys(books).forEach(function (w) { if (books[w] && books[w].test) log.push('TEST COPY: ' + books[w].ss.getUrl()); });
  if (!log.length) log.push('Nothing new.');
  return log;
}

/* ---------- rows ---------- */

function DG_rows_(o, part, catalog) {
  var rows = [], p = '#' + part;
  var notes = String(o.notes || '').trim();
  if (notes) {
    var bakery = /nut|sesame|bagel|challah/i.test(notes);
    rows.push([p, 'misc', 'X', notes.toUpperCase(), '**', bakery ? 'strauss dir' : 'premier']);
  }
  (o.lines || []).forEach(function (l) {
    var name = String(l.itemName || '').trim();
    if (!name || !(Number(l.qty) > 0)) return;
    var v = DG_VENDORS[name.toLowerCase()];
    if (v === DG_SKIP) return;
    var c = catalog[l.itemId] || {};
    var sec = String(((c.categories || [])[0]) || (c.categories ? '' : 'new item')).toLowerCase();
    var note = String(l.note || '').replace(/\s+/g, ' ').trim();
    rows.push([p, sec, c.type || '?', name + (note ? ' — ' + note : ''),
      l.qty + ' × ' + String(l.sizeLabel || '').toLowerCase(), v || DG_NEW]);
  });
  return rows;
}

function DG_snapshot_(o) {
  var lines = (o.lines || []).filter(function (l) { return Number(l.qty) > 0; }).map(function (l) {
    return { n: String(l.itemName || ''), s: String(l.sizeLabel || ''), q: Number(l.qty), t: String(l.note || '').trim() };
  });
  var notes = String(o.notes || '').trim();
  var hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify([lines, notes]), Utilities.Charset.UTF_8));
  return { lines: lines, notes: notes, hash: hash };
}

// Plain-words list of what changed: "tuna wrap 15→10 · NEW falafel wrap 9 · REMOVED cole slaw"
function DG_diff_(a, b, na, nb) {
  function k(l) { return l.n + ' (' + l.s + ')'; }
  function short(l) { return l.n.replace(/\s*\(.*?\)\s*/g, ' ').trim() + (l.s ? ' [' + l.s.toLowerCase() + ']' : ''); }
  var A = {}, B = {}, out = [];
  (a || []).forEach(function (l) { A[k(l)] = l; });
  (b || []).forEach(function (l) { B[k(l)] = l; });
  Object.keys(B).forEach(function (x) {
    var o = A[x], n = B[x];
    if (!o) out.push('NEW ' + short(n) + ' ' + n.q + (n.t ? ' (' + n.t + ')' : ''));
    else {
      if (o.q !== n.q) out.push(short(n) + ' ' + o.q + '→' + n.q);
      if (o.t !== n.t) out.push(short(n) + ' note now: ' + (n.t || '(none)'));
    }
  });
  Object.keys(A).forEach(function (x) { if (!B[x]) out.push('REMOVED ' + short(A[x])); });
  if ((na || '') !== (nb || '')) out.push('order note now: ' + (nb || '(none)'));
  return out.join(' · ') || 'small change (check the order)';
}

/* ---------- sheet helpers ---------- */

function DG_book_(books, weekOf, opt, log) {
  if (books.hasOwnProperty(weekOf)) return books[weekOf];
  var m = String(weekOf).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  var file = m ? DG_findWeek_([+m[2], +m[3], +m[1] % 100].join('/')) : null;
  if (!file) return (books[weekOf] = null);
  if (opt.test) {
    var copy = file.makeCopy('TEST COPY (drop-off robot) — ' + file.getName(), DriveApp.getRootFolder());
    return (books[weekOf] = { ss: SpreadsheetApp.openById(copy.getId()), name: copy.getName(), test: true });
  }
  return (books[weekOf] = { ss: SpreadsheetApp.openById(file.getId()), name: file.getName() });
}

// Finds "W/E 12/13/26" (also "W/E 12//13/26"). Never a backup / copy / test file.
function DG_findWeek_(want) {
  var it = DriveApp.getFolderById(DG_WE_FOLDER).getFilesByType(MimeType.GOOGLE_SHEETS), best = null;
  while (it.hasNext()) {
    var f = it.next(), name = f.getName();
    if (/backup|copy|test|do not use/i.test(name)) continue;
    var nums = (name.match(/\d+/g) || []).map(Number);
    if (nums.length < 3 || [nums[0], nums[1], nums[2] % 100].join('/') !== want) continue;
    if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f;
  }
  return best;
}

function DG_hasPart_(sh, part) {
  var n = sh.getLastRow();
  if (n < 1) return false;
  var want = '#' + String(part).toLowerCase();
  return sh.getRange(1, 1, n, 1).getDisplayValues().some(function (r) {
    return String(r[0]).trim().toLowerCase().replace(/^#\s*0+(?=\d)/, '#') === want;
  });
}

// New tab goes right after the highest "#n" tab that is lower than this one.
function DG_tabIndex_(ss, num) {
  var idx = 0;
  ss.getSheets().forEach(function (s, i) {
    var m = s.getName().trim().match(/^#\s*(\d+)$/);
    if (m && +m[1] < num) idx = i + 1;
  });
  return idx;
}

// Yellow ✕ line at row 2 (row 1 keeps the guest count). Shape + color, never color alone.
function DG_flagRow_(sh, text) {
  sh.insertRowBefore(2);
  sh.getRange(2, 1, 1, 6).setBackground('#FFE08A');
  sh.getRange(2, 1).setValue('✕');
  sh.getRange(2, 4).setValue(text).setFontWeight('bold').setWrap(true);
}

function DG_short_(x) {
  var s = String(x || '').replace(/^#/, '').trim();
  if (!s) return '';
  s = s.split('-').pop();
  return s.replace(/^0+(?=\d)/, '').toLowerCase();
}

function DG_when_(o) {
  var d = String(o.deliveryDate || '');
  var m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return d;
  var dt = new Date(+m[1], +m[2] - 1, +m[3], 12);
  return Utilities.formatDate(dt, DG_TZ, 'EEE M/d') + (o.deliveryTime ? ' ' + o.deliveryTime : '');
}

/* ---------- Hub to-do (Kenny + Josh) ---------- */

function DG_hub_(opt, text) {
  if (opt.test) { Logger.log('(test — Hub to-do NOT made) ' + text); return; }
  DG_HUB_OWNERS.forEach(function (owner) {
    var fields = {
      owner: { stringValue: owner }, type: { stringValue: 'todo' }, text: { stringValue: text },
      status: { stringValue: 'pending' }, createdAt: { integerValue: String(Date.now()) },
      source: { stringValue: 'Drop-off robot' }, priority: { booleanValue: true }
    };
    var res = UrlFetchApp.fetch(DG_base_() + 'myDayItems', { method: 'post', headers: DG_auth_(),
      contentType: 'application/json', payload: JSON.stringify({ fields: fields }), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) Logger.log('Hub to-do failed: ' + res.getContentText().slice(0, 300));
  });
}

/* ---------- memory ---------- */

function DG_getJson_(props, key) {
  var v = props.getProperty(key);
  try { return v ? JSON.parse(v) : null; } catch (e) { return null; }
}
function DG_clearProps_(props, pfx) {
  Object.keys(props.getProperties()).forEach(function (k) { if (k.indexOf(pfx) === 0) props.deleteProperty(k); });
}

/* ================= Firestore (REST) ================= */

function DG_auth_() {
  return { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': DG_PROJECT };
}
function DG_base_() { return 'https://firestore.googleapis.com/v1/projects/' + DG_PROJECT + '/databases/(default)/documents/'; }

function DG_list_(coll) {
  var out = [], token = '';
  do {
    var url = DG_base_() + coll + '?pageSize=300' + (token ? '&pageToken=' + encodeURIComponent(token) : '');
    var res = UrlFetchApp.fetch(url, { headers: DG_auth_(), muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('Read failed for ' + coll + ': ' + res.getContentText().slice(0, 300));
    var body = JSON.parse(res.getContentText());
    (body.documents || []).forEach(function (d) {
      var obj = DG_decodeFields_(d.fields || {});
      obj._id = d.name.split('/').pop();
      out.push(obj);
    });
    token = body.nextPageToken || '';
  } while (token);
  return out;
}
function DG_get_(coll, id) {
  var res = UrlFetchApp.fetch(DG_base_() + coll + '/' + encodeURIComponent(id), { headers: DG_auth_(), muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return null;
  return DG_decodeFields_(JSON.parse(res.getContentText()).fields || {});
}
function DG_decodeFields_(f) {
  var o = {};
  Object.keys(f).forEach(function (k) { o[k] = DG_decode_(f[k]); });
  return o;
}
function DG_decode_(v) {
  if (v == null) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return DG_decodeFields_(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(DG_decode_);
  return null;
}
