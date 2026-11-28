// AquaBeat Dive AI — use a bound Apps Script project in a private spreadsheet.
const HEADERS = {
  Orders: ["Request ID","Created (UTC)","Reference","Name","Email","Color","Payment preference","Quantity","Unit price EUR","Total EUR"],
  Reviews: ["Request ID","Created (UTC)","Reference","Display name","Stars","Review","Visible"]
};

function setup() {
  const db = SpreadsheetApp.getActiveSpreadsheet();
  for (const name of Object.keys(HEADERS)) {
    let sheet = db.getSheetByName(name);
    if (!sheet) sheet = db.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]).setFontWeight("bold");
      sheet.setFrozenRows(1);
    } else if (sheet.getRange(1,1,1,HEADERS[name].length).getValues()[0].join("|") !== HEADERS[name].join("|")) {
      throw new Error("Unexpected columns in " + name + ". Use a new spreadsheet.");
    }
  }
  PropertiesService.getScriptProperties().setProperty("DATABASE", db.getId());
}

function sheetFor_(kind) {
  if (kind !== "order" && kind !== "review") throw new Error("INVALID");
  const db = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("DATABASE"));
  return db.getSheetByName(kind === "order" ? "Orders" : "Reviews");
}

function required_(value, limit) {
  const s = String(value || "").trim();
  if (!s || s.length > limit || /[\x00-\x08\x0b-\x1f\x7f]/.test(s)) throw new Error("INVALID");
  return s;
}
function cell_(s) {
  return /^[=+@'-]/.test(s) ? "'" + s : s;
}
function id_(id) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id || "")) throw new Error("INVALID");
  return id;
}
function find_(sheet, id) {
  const n = sheet.getLastRow() - 1;
  if (n < 1) return null;
  return sheet.getRange(2,1,n,1).createTextFinder(id).matchEntireCell(true).findNext();
}
function newRow_(p) {
  const id = id_(p.id);
  const date = new Date().toISOString();
  const name = cell_(required_(p.name, 80));
  if (p.kind === "review") {
    const stars = Number(p.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new Error("INVALID");
    return [id,date,"",name,stars,cell_(required_(p.text,1500)),true];
  }
  if (p.kind !== "order") throw new Error("INVALID");
  const email = required_(p.email, 254);
  const qty = Number(p.quantity);
  if (!/^\S+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !["black","white","sand"].includes(p.color) ||
      !["card","applepay","paypal","installments"].includes(p.payment) ||
      !Number.isInteger(qty) || qty < 1 || qty > 10) throw new Error("INVALID");
  const ref = "AB-" + Utilities.getUuid().slice(0,8).toUpperCase();
  return [id,date,ref,name,cell_(email),p.color,p.payment,qty,119,119*qty];
}

function doPost(e) {
  let lock;
  try {
    const p = e.parameter;
    const row = newRow_(p);
    lock = LockService.getScriptLock();
    lock.waitLock(15000);
    const sheet = sheetFor_(p.kind);
    if (!find_(sheet,p.id)) {
      sheet.appendRow(row);
      SpreadsheetApp.flush();
    }
    return output_({ok:true});
  } catch (err) {
    return output_({ok:false,code:err.message === "INVALID" ? "INVALID" : "SERVER"});
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}

function doGet(e) {
  const p = e.parameter;
  try {
    if (p.action === "receipt") {
      const id = id_(p.id);
      const sheet = sheetFor_(p.kind);
      const cell = find_(sheet,id);
      const reference = cell ? String(sheet.getRange(cell.getRow(),3).getDisplayValue()) : "";
      return output_({ok:true,registered:!!cell,reference},p.callback);
    }
    if (p.action !== "reviews") return output_({ok:false,code:"INVALID"},p.callback);
    const sheet = sheetFor_("review");
    const n = sheet.getLastRow()-1;
    const values = n ? sheet.getRange(2,2,n,6).getValues() : [];
    const reviews = values.filter(v => String(v[5]).toLowerCase() === "true")
      .reverse().map(v => ({date:new Date(v[0]).toISOString(),name:String(v[2]),stars:Number(v[3]),text:String(v[4])}));
    const count = reviews.length;
    const average = count ? reviews.reduce((sum,r) => sum + r.stars,0)/count : 0;
    return output_({ok:true,reviews,count,average},p.callback);
  } catch (err) {
    return output_({ok:false,code:err.message === "INVALID" ? "INVALID" : "SERVER"},p.callback);
  }
}
function output_(data, callback) {
  const json = JSON.stringify(data).replace(/</g,"\\u003c").replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
  if (/^aqua_[a-f0-9]{32}$/.test(callback || "")) {
    return ContentService.createTextOutput(callback + "(" + json + ");").setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
