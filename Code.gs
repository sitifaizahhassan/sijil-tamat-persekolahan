/**
 * Google Apps Script API for the school-leaving certificate app.
 * Sheet columns are read by their header names, so removing darjahakhir
 * from the sheet does not shift or corrupt other student fields.
 */
var SHEET_NAME = 'Murid';
var HEADERS = ['id','nama','kp','idmurid','tarikhlahir','tarikhmasuk','tarikhtamat','sebab','kelakuan','akademik','kokurikulum','nilam','kelas'];

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
  }
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  return sheet;
}

function getHeaders(sheet) {
  var lastColumn = sheet.getLastColumn();
  if (!lastColumn) {
    sheet.appendRow(HEADERS);
    return HEADERS.slice();
  }
  return sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(function (h) { return String(h || '').trim(); });
}

function doGet() {
  var sheet = getSheet();
  var headers = getHeaders(sheet);
  var values = sheet.getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var obj = {};
    headers.forEach(function (header, j) { if (header) obj[header] = values[i][j]; });
    if (obj.id) rows.push(obj);
  }
  return jsonOutput({ ok: true, data: rows });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var req = JSON.parse(e.postData.contents);
    var sheet = getSheet();
    var headers = getHeaders(sheet);
    var result = { ok: true };
    if (req.action === 'add') {
      var student = req.murid || {};
      student.id = 'M' + new Date().getTime();
      sheet.appendRow(headers.map(function (h) { return h === 'darjahakhir' ? '' : (student[h] || ''); }));
      result.id = student.id;
    } else if (req.action === 'update') {
      var student = req.murid || {};
      var rowIdx = findRow(sheet, student.id, headers);
      if (rowIdx > 0) {
        var row = headers.map(function (h) {
          if (h === 'darjahakhir') return '';
          return student[h] !== undefined ? student[h] : '';
        });
        sheet.getRange(rowIdx, 1, 1, headers.length).setValues([row]);
      } else { result.ok = false; result.error = 'ID tidak dijumpai'; }
    } else if (req.action === 'delete') {
      var rowIdx = findRow(sheet, req.id, headers);
      if (rowIdx > 0) sheet.deleteRow(rowIdx);
      else { result.ok = false; result.error = 'ID tidak dijumpai'; }
    } else { result.ok = false; result.error = 'Action tidak sah'; }
    return jsonOutput(result);
  } catch (err) {
    return jsonOutput({ ok: false, error: String(err) });
  } finally { lock.releaseLock(); }
}

function findRow(sheet, id, headers) {
  var idColumn = headers.indexOf('id');
  if (idColumn < 0) return -1;
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) if (String(data[i][idColumn]) === String(id)) return i + 1;
  return -1;
}

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
