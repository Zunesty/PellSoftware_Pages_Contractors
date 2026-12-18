/* ============================================================
   SETTINGS: fill these in, then push. The page works while they're empty
   (HubSpot send is skipped, calendar shows a placeholder box, video hidden).
   ============================================================ */
var HUBSPOT_PORTAL_ID = "48532824"; // Pell HubSpot portal (from the tracking code on pellsoftware.com)
var HUBSPOT_FORM_GUID = "";      // TODO: GUID of a HubSpot form containing every field below (hidden fields are fine)
var CALENDAR_LINK = "https://calendar.google.com/calendar/appointments/schedules/AcZssZ1y_eH8tFIClOBfEg-CwqiYR_YeO9JKOQE28kTWfm2Gq3lMBQXko3HBYPPsQIXypKQjpJxT8Cs3"; // Pell Software strategy call (from Martin, Dec 16)          // TODO: booking link for "Pell Software strategy call". Either a Google Calendar
                                 // appointment schedule link (calendar.google.com/calendar/appointments/...) or a
                                 // HubSpot meetings link (meetings.hubspot.com/...). HubSpot pre-fills name/email and
                                 // reports bookings; Google does neither.
var QUALIFIED_CONVERSION_ID = ""; // TODO: LinkedIn "Qualified lead" conversion ID. Fires only for qualified answers.
var BOOKED_CONVERSION_ID = "";   // TODO: LinkedIn "Booked call" conversion ID. Fires once, qualified leads only (HubSpot calendar only).
var SEND_ALL_TO_CALENDAR = false; // Launch setting (agreed with Martin): everyone can book; only qualified leads
                                 // count as conversions. Set to false later to show non-qualified leads a thank-you instead.
var VIDEO_URL = "";              // TODO (optional): embeddable video URL. Empty = no video section.

/* ------------------------------------------------------------ */
(function () {
  "use strict";

  // Not qualified if any of these answers is picked (Dec 16 call: $5M revenue floor; one person on bids is too small)
  var DQ = {
    pell_revenue_range: ["Under $5M"],
    pell_team_size: ["Just me"]
  };
  var FIELDS = ["firstname", "lastname", "email", "phone",
    "pell_revenue_range", "pell_team_size", "pell_bid_time", "pell_tools"];

  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function getCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }

  // ---------- shared: video ----------
  function initShared() {
    var v = $("#video");
    if (v) {
      if (VIDEO_URL) {
        var f = document.createElement("iframe");
        f.src = VIDEO_URL; f.title = "Martin re-prices a real bid live";
        f.allow = "autoplay; fullscreen; picture-in-picture"; f.allowFullscreen = true;
        v.querySelector(".video").innerHTML = ""; v.querySelector(".video").appendChild(f);
        v.hidden = false;
      } else { v.hidden = true; }
    }
  }

  // ---------- page 1: qualifying form ----------
  function initForm() {
    var form = $("#qualify-form");
    if (!form) return;

    function setErr(field, on) {
      var wrap = field.closest(".field"); if (wrap) wrap.classList.toggle("err", on);
    }
    $all("input,select", form).forEach(function (el) {
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", function () { if (el.checkValidity()) setErr(el, false); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var firstBad = null;
      $all("input[required],select[required]", form).forEach(function (el) {
        var ok = el.checkValidity() && String(el.value).trim() !== "";
        setErr(el, !ok); if (!ok && !firstBad) firstBad = el;
      });
      if (firstBad) { firstBad.focus(); return; }

      var data = {};
      FIELDS.forEach(function (n) { data[n] = String(form.elements[n].value).trim(); });

      // Honeypot: bots get the not-a-fit message and nothing is sent.
      if (form.elements.website && form.elements.website.value) { showNotFit(); return; }

      var qualified = Object.keys(DQ).every(function (k) { return DQ[k].indexOf(data[k]) === -1; });
      data.pell_qualified = qualified ? "yes" : "no";

      var btn = $("button[type=submit]", form); btn.disabled = true; btn.textContent = "Checking…";

      var done = false;
      function finish() {
        if (done) return; done = true;
        var wait = 0;
        if (qualified && QUALIFIED_CONVERSION_ID && window.lintrk) {
          window.lintrk("track", { conversion_id: Number(QUALIFIED_CONVERSION_ID) || QUALIFIED_CONVERSION_ID });
          wait = 400; // give the LinkedIn request a moment before leaving the page
        }
        if (qualified || SEND_ALL_TO_CALENDAR) {
          try {
            sessionStorage.setItem("pell_lead", JSON.stringify({ firstname: data.firstname, lastname: data.lastname, email: data.email, qualified: qualified }));
          } catch (err) { /* storage blocked: calendar just won't pre-fill */ }
          setTimeout(function () { var w = document.getElementById("pell-lp"); var bookingPath = (w && w.getAttribute("data-booking")) || (window.location.pathname.replace(/[^\/]*$/, "") + "qualified/"); window.location.href = bookingPath + window.location.search; }, wait);
        } else {
          var tw = document.getElementById("pell-lp"); var thanks = tw && tw.getAttribute("data-thanks");
          if (thanks) { window.location.href = thanks + window.location.search; } else { showNotFit(); }
        }
      }

      sendToHubSpot(data).then(finish, finish);
      setTimeout(finish, 1500); // redirect after HubSpot answers or 1.5s, whichever first
    });
  }

  function showNotFit() {
    var f = $("#qualify-form"), t = $("#not-fit");
    if (f) f.style.display = "none";
    if (t) { t.style.display = "block"; t.setAttribute("tabindex", "-1"); t.focus(); }
    var intro = $("#apply .intro"); if (intro) intro.style.display = "none";
  }

  function sendToHubSpot(data) {
    if (!HUBSPOT_PORTAL_ID || !HUBSPOT_FORM_GUID || !window.fetch) return Promise.resolve();
    // Default HubSpot contact fields only (no custom properties). The qualifying answers go into "message".
    var labels = { pell_revenue_range: "Annual revenue", pell_team_size: "People on bids/jobs", pell_bid_time: "Time to prepare a bid", pell_tools: "Accounting/bidding/ERP" };
    var summary = "Contractor landing page (" + (data.pell_qualified === "yes" ? "QUALIFIED" : "not qualified") + ")\n" +
      Object.keys(labels).map(function (k) { return labels[k] + ": " + data[k]; }).join("\n");
    var fields = ["firstname", "lastname", "email", "phone"].map(function (k) { return { objectTypeId: "0-1", name: k, value: data[k] }; });
    fields.push({ objectTypeId: "0-1", name: "message", value: summary });
    var body = {
      fields: fields,
      context: { pageUri: window.location.href, pageName: document.title }
    };
    var utk = getCookie("hubspotutk"); if (utk) body.context.hutk = utk;
    return fetch("https://api.hsforms.com/submissions/v3/integration/submit/" + HUBSPOT_PORTAL_ID + "/" + HUBSPOT_FORM_GUID, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true
    }).catch(function () {});
  }

  // ---------- page 2: booking calendar ----------
  function initCalendar() {
    var box = $("#calendar");
    if (!box) return;
    if (!CALENDAR_LINK) {
      box.innerHTML = '<div class="cal-placeholder">The booking calendar appears here once CALENDAR_LINK is set in assets/funnel.js.</div>';
      return;
    }
    var lead = {};
    try { lead = JSON.parse(sessionStorage.getItem("pell_lead") || "{}"); } catch (err) {}

    if (/calendar\.google\.com/.test(CALENDAR_LINK)) {
      // Google appointment schedule: plain iframe (no pre-fill, no booking event)
      var g = CALENDAR_LINK + (CALENDAR_LINK.indexOf("?") > -1 ? "&" : "?") + "gv=true";
      var f = document.createElement("iframe");
      f.src = g; f.title = "Book your call";
      box.innerHTML = ""; box.appendChild(f);
      return;
    }

    // HubSpot meetings embed
    var params = new URLSearchParams(window.location.search);
    params.set("embed", "true");
    ["firstname", "lastname", "email"].forEach(function (k) { if (lead[k]) params.set(k, lead[k]); });
    var link = CALENDAR_LINK + (CALENDAR_LINK.indexOf("?") > -1 ? "&" : "?") + params.toString();
    box.innerHTML = '<div class="meetings-iframe-container" data-src="' + link.replace(/"/g, "&quot;") + '"></div>';
    var s = document.createElement("script");
    s.src = "https://static.hsappstatic.net/MeetingsEmbed/ex/MeetingsEmbedCode.js";
    s.async = true; document.body.appendChild(s);

    var fired = false;
    window.addEventListener("message", function (ev) {
      var d = ev.data;
      if (!d || !d.meetingBookSucceeded || fired) return;
      if (typeof ev.origin === "string" && !/hubspot\.com$|hubspot\.net$|hsappstatic\.net$/.test(ev.origin.replace(/^https?:\/\//, "").split(":")[0])) return;
      fired = true;
      if (lead.qualified && BOOKED_CONVERSION_ID && window.lintrk) {
        window.lintrk("track", { conversion_id: Number(BOOKED_CONVERSION_ID) || BOOKED_CONVERSION_ID });
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () { initShared(); initForm(); initCalendar(); });
})();
