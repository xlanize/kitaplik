/**
 * Kitaplık – Google Sheets senkronizasyon arka ucu (Google Apps Script)
 *
 * Kurulum: README.md > "Google Sheets ile ortak kayıt" bölümüne bakın.
 * Bu betik, bağlı olduğu Google Sheet'te "books", "sessions", "quotes", "settings"
 * sayfalarını veritabanı tablosu gibi kullanır. Her kayıt bir satırdır.
 * Çakışmalarda "updatedAt" değeri büyük olan (en son düzenlenen) kazanır.
 */

// İsteğe bağlı: bir parola belirleyin ve uygulamanın Ayarlar sayfasına da aynısını yazın.
const SECRET = '';

const TABLES = ['books', 'sessions', 'quotes', 'settings'];

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.payload) return handle_(JSON.parse(p.payload));
  return handle_({ action: 'ping', secret: p.secret });
}

function doPost(e) {
  let req = {};
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad json' }); }
  return handle_(req);
}

function handle_(req) {
  if (SECRET && req.secret !== SECRET) return json_({ ok: false, error: 'unauthorized' });
  if (req.action === 'ping') return json_({ ok: true, pong: true, serverTime: Date.now() });

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const data = {};
    TABLES.forEach(function (t) {
      const sh = ss.getSheetByName(t) || ss.insertSheet(t);
      const incoming = (req.changes && req.changes[t]) || [];
      data[t] = mergeTable_(sh, incoming);
    });
    return json_({ ok: true, data: data, serverTime: Date.now() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function mergeTable_(sh, incoming) {
  const values = sh.getDataRange().getDisplayValues();
  const hasHeader = values.length > 0 && values[0][0] === 'id';
  const oldHeaders = hasHeader ? values[0].map(String) : [];
  const headers = hasHeader ? oldHeaders.slice() : ['id', 'updatedAt', 'deleted'];

  const records = [];
  const index = {};
  if (hasHeader) {
    for (let r = 1; r < values.length; r++) {
      const row = values[r];
      if (!row[0]) continue;
      const o = {};
      oldHeaders.forEach(function (h, i) { if (h) o[h] = row[i]; });
      index[o.id] = records.length;
      records.push(o);
    }
  }

  if (incoming.length === 0 && hasHeader) return records;

  incoming.forEach(function (rec) {
    if (!rec || !rec.id) return;
    const flat = {};
    Object.keys(rec).forEach(function (k) {
      const v = rec[k];
      flat[k] = (v !== null && typeof v === 'object') ? JSON.stringify(v) : (v === undefined || v === null ? '' : String(v));
      if (headers.indexOf(k) === -1) headers.push(k);
    });
    const i = index[rec.id];
    if (i === undefined) {
      index[rec.id] = records.length;
      records.push(flat);
    } else if (Number(flat.updatedAt || 0) >= Number(records[i].updatedAt || 0)) {
      records[i] = flat;
    }
  });

  const out = [headers].concat(records.map(function (r) {
    return headers.map(function (h) {
      let v = r[h] === undefined ? '' : String(r[h]);
      if (/^[=+\-@]/.test(v)) v = "'" + v; // formül olarak yorumlanmasın
      if (v.length > 49000) v = v.slice(0, 49000);
      return v;
    });
  }));

  sh.clearContents();
  const range = sh.getRange(1, 1, out.length, headers.length);
  range.setNumberFormat('@'); // her şeyi düz metin olarak tut
  range.setValues(out);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  return records;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
