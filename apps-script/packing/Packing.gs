// ============================================================
// PREMIER CATERERS — PACKING (read-only W/E sheet reader)
// Apps Script project: "Premier Packing"  · runs as events@
// Used by packing.html. Reads the weekly "W/E M/D/YY" Google Sheet
// and returns each job tab (#1, #2, ...) as a list of items.
// It only READS. It never changes the sheet.
//
// SECURITY (Dec 2026): it answers ONLY a real staff login. packing.html
// sends the signed-in person's Firebase login token in the request body
// (never in the web address). This script asks Google to confirm the token,
// then checks it is a password login on the staff list below. Anyone else
// gets "Not allowed" and no data.
// Adding a staff member: add the email to PK_STAFF below too (as well as
// staffEmails() in firestore.rules and PC_EMAILS in index.html).
//
// Deploy: Deploy → New deployment → Web app →
//   Execute as: Me (events@) · Who has access: Anyone
// Later updates: Manage deployments → edit → New version (URL stays the same).
// ============================================================

var PK_WE_FOLDER_ID = '14YDEYkCCUyqK4cwhIbGLJwNhp-pLzsV0'; // folder holding the weekly W/E sheets
var PK_FIREBASE_KEY = 'AIzaSyCeBI51t7ydOt6uOuvJ1BjQhwiX9d8jaJc';   // same public web key as packing.html
var PK_SITE = 'https://premier-caterers.github.io/';
var PK_STAFF = [
  'kenny@thepremiercaterer.com',
  'shelley@thepremiercaterer.com',
  'joshg@thepremiercaterer.com',
  'bnash.premiercaterers@gmail.com',
  'kitchen@thepremiercaterer.com'
];

function pkJson_(out) {
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// Without a login there is nothing here but a health check.
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'ping') return pkJson_({ ok: true, at: new Date().toISOString() });
  return pkJson_({ ok: false, error: 'Not allowed' });
}

// packing.html sends: {"action":"week","weekOf":"YYYY-MM-DD","token":"<firebase login token>"}
function doPost(e) {
  var out;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var who = pkCheckLogin_(body.token);
    if (!who) return pkJson_({ ok: false, error: 'Not allowed - sign in with the kitchen login' });
    if (body.action === 'week') out = pkWeek_(body.weekOf);
    else out = { ok: false, error: 'Unknown action' };
  } catch (err) {
    out = { ok: false, error: String(err) };
  }
  return pkJson_(out);
}

// Asks Google whether the token is a real, current login for our Firebase project.
// Returns the staff email, or '' if not allowed. Good answers are remembered 10 minutes.
function pkCheckLogin_(token) {
  token = String(token || '');
  if (token.length < 100 || token.length > 4000) return '';
  var cache = CacheService.getScriptCache();
  var key = 'pk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
  var hit = cache.get(key);
  if (hit) return hit;
  var res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + PK_FIREBASE_KEY, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ idToken: token }),
    headers: { Referer: PK_SITE },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return '';
  var u = (JSON.parse(res.getContentText()).users || [])[0];
  if (!u || u.disabled) return '';
  var email = String(u.email || '').toLowerCase();
  var hasPassword = (u.providerUserInfo || []).some(function (pi) { return pi.providerId === 'password'; });
  if (!hasPassword || PK_STAFF.indexOf(email) < 0) return '';
  cache.put(key, email, 600);
  return email;
}

// weekOf = 'YYYY-MM-DD' (the Sunday that ends the week, same as the Hub)
function pkWeek_(weekOf) {
  var m = String(weekOf || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return { ok: false, error: 'weekOf must be YYYY-MM-DD' };
  var want = [parseInt(m[2], 10), parseInt(m[3], 10), parseInt(m[1], 10) % 100].join('/'); // e.g. 12/6/26

  var file = pkFindWeekSheet_(want);
  if (!file) return { ok: true, weekOf: weekOf, found: false, jobs: [] };

  var ss = SpreadsheetApp.openById(file.getId());
  var jobs = [];
  ss.getSheets().forEach(function (sh) {
    var name = sh.getName().trim();
    var jm = name.match(/^#\s*(\d+)$/);
    if (!jm) return;
    var lastRow = sh.getLastRow();
    if (lastRow < 2) return;
    var vals = sh.getRange(1, 1, lastRow, 6).getDisplayValues();
    var guests = String(vals[0][1] || '').trim();
    var items = [];
    var notes = [];
    for (var r = 1; r < vals.length; r++) {
      var row = vals[r];
      var part = String(row[0] || '').trim();
      if (!/^#/.test(part)) continue;
      var section = String(row[1] || '').trim();
      var code = String(row[2] || '').trim();
      var item = String(row[3] || '').trim();
      var qty = String(row[4] || '').trim();
      var vendor = String(row[5] || '').trim();
      if (!item) continue;
      // A row with no section and a "**" style qty is a job-wide note (e.g. NO SESAME)
      if (!section && (qty === '**' || qty === '*')) { notes.push(item); continue; }
      items.push({ part: part.toLowerCase(), section: section, code: code, item: item, qty: qty, vendor: vendor, row: r + 1 });
    }
    // job-wide notes can also sit in a "pre set" row with qty "**"
    items = items.filter(function (it) {
      if (it.qty === '**' && /^no\s/i.test(it.item)) { notes.push(it.item); return false; }
      return true;
    });
    if (!items.length) return;
    jobs.push({ num: parseInt(jm[1], 10), tab: name, guests: guests, notes: notes, items: items });
  });
  jobs.sort(function (a, b) { return a.num - b.num; });
  return { ok: true, weekOf: weekOf, found: true, sheetName: file.getName(), sheetUrl: file.getUrl(), jobs: jobs };
}

// Finds "W/E 12/6/26" even when typed a little differently ("W/E 12//6/26", "WE 12/06/26").
function pkFindWeekSheet_(want) {
  var folder = DriveApp.getFolderById(PK_WE_FOLDER_ID);
  var it = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
  var best = null;
  while (it.hasNext()) {
    var f = it.next();
    var nums = (f.getName().match(/\d+/g) || []).map(function (n) { return parseInt(n, 10); });
    if (nums.length < 3) continue;
    var key = [nums[0], nums[1], nums[2] % 100].join('/');
    if (key !== want) continue;
    if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f;
  }
  return best;
}

// Run once from the editor to approve access, and to check it finds this week's sheet.
function testPackingWeek() {
  var d = new Date();
  var daysToSun = (7 - d.getDay()) % 7;
  var sun = new Date(d.getTime() + daysToSun * 86400000);
  var weekOf = Utilities.formatDate(sun, 'America/New_York', 'yyyy-MM-dd');
  var res = pkWeek_(weekOf);
  Logger.log(weekOf + ' found=' + res.found + ' jobs=' + (res.jobs || []).length + ' sheet=' + (res.sheetName || ''));
}
