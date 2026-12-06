// ============================================================
// PREMIER CATERERS — PACKING (read-only W/E sheet reader)
// Apps Script project: "Premier Packing"  · runs as events@
// Used by packing.html. Reads the weekly "W/E M/D/YY" Google Sheet
// and returns each job tab (#1, #2, ...) as a list of items.
// It only READS. It never changes the sheet.
//
// Deploy: Deploy → New deployment → Web app →
//   Execute as: Me (events@) · Who has access: Anyone
// Later updates: Manage deployments → edit → New version (URL stays the same).
// ============================================================

var PK_WE_FOLDER_ID = '14YDEYkCCUyqK4cwhIbGLJwNhp-pLzsV0'; // folder holding the weekly W/E sheets

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    if (p.action === 'week') out = pkWeek_(p.weekOf);
    else if (p.action === 'ping') out = { ok: true, at: new Date().toISOString() };
    else out = { ok: false, error: 'Unknown action' };
  } catch (err) {
    out = { ok: false, error: String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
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
