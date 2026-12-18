/**
 * Pell Software contractor funnel: lead catcher.
 * Lives in the "Pell Software: Contractor Leads (LinkedIn)" Google Sheet
 * (Extensions > Apps Script). Each form submit from the landing page:
 *   1. adds a row to the "Leads" tab
 *   2. posts the lead to Slack
 *
 * Setup (once):
 *   - Paste this file into Extensions > Apps Script, replacing what's there.
 *   - Paste the Slack incoming webhook URL below. It stays private: only
 *     people with edit access to the sheet can see this script.
 *   - Deploy > New deployment > type "Web app" > Execute as: Me,
 *     Who has access: Anyone > Deploy > authorize > copy the Web app URL.
 *   - That URL goes into LEADS_WEBHOOK_URL in assets/funnel.js.
 */
var SLACK_WEBHOOK_URL = ""; // https://hooks.slack.com/services/... (channel: #in-pellsoftware; to move it, add a new webhook for the new channel and swap this URL)
var SHEET_NAME = "Leads";
var TIMEZONE = "America/Los_Angeles";

function doPost(e) {
  var d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || "{}"); } catch (err) { return ok_(); }
  if (!d.email || String(d.email).indexOf("@") < 1) return ok_(); // ignore junk

  var qualified = d.pell_qualified === "yes";
  var when = Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd HH:mm");
  var sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME) || SpreadsheetApp.getActive().getSheets()[0];
  var row = [when, qualified ? "QUALIFIED" : "Not qualified",
    d.firstname, d.lastname, d.email, d.phone,
    d.pell_revenue_range, d.pell_team_size, d.pell_bid_time, d.pell_tools,
    d.page, d.utm_source, d.utm_campaign, d.utm_content, d.li_fat_id]
    .map(function (v) { v = v == null ? "" : String(v).slice(0, 300); return /^[=+\-@]/.test(v) ? "'" + v : v; });
  sheet.appendRow(row);

  if (SLACK_WEBHOOK_URL) {
    var text = (qualified ? ":large_green_circle: *New QUALIFIED lead*" : ":white_circle: New lead (not qualified)") +
      " from the contractor page\n" +
      "*" + row[2] + " " + row[3] + "*  ·  " + row[4] + "  ·  " + row[5] + "\n" +
      "Revenue: " + row[6] + "  ·  People on bids: " + row[7] + "\n" +
      "Bid time: " + row[8] + "  ·  Tools: " + row[9] + "\n" +
      (qualified ? "Sent to the booking calendar." : "Sent to the thank-you page (no calendar).") +
      (row[12] ? "  ·  Campaign: " + row[12] : "") +
      "\n<" + SpreadsheetApp.getActive().getUrl() + "|Open the lead sheet>";
    try {
      UrlFetchApp.fetch(SLACK_WEBHOOK_URL, { method: "post", contentType: "application/json",
        payload: JSON.stringify({ text: text }), muteHttpExceptions: true });
    } catch (err) { /* the row is saved even if Slack fails */ }
  }
  return ok_();
}

function doGet() { return ok_(); }
function ok_() { return ContentService.createTextOutput("ok"); }

/** Run this once from the editor to check the sheet and Slack without the website. */
function testLead() {
  doPost({ postData: { contents: JSON.stringify({
    firstname: "Test", lastname: "Lead", email: "test@example.com", phone: "555-0100",
    pell_revenue_range: "$50M to $150M", pell_team_size: "6 to 10", pell_bid_time: "1 to 3 days",
    pell_tools: "Procore", pell_qualified: "yes", page: "test", utm_campaign: "test" }) } });
}
