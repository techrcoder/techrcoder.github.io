/* demos/texty.js — owner: lane L8 demos-mac (RohanOS one-pass build). Kind: app.
   Listed in _data/os_demos.yml; loaded on first open. Contract: .claude/plans/rohanos-build.md (3.1).

   A mock of Handlabel (Texty+ until version 3), the dataset studio for Apple's Create ML: pick a starter template,
   label examples, split train/test, train a preview text classifier, try it, preview the export.
   The four templates and their labels follow the app's TemplateCatalog; every example sentence is
   invented for this demo. "Train" runs a real, tiny multinomial naive Bayes in the page (the app
   trains an MLTextClassifier on the Mac). Memory only: nothing is saved, nothing is sent. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;

  /* ───────────── sample data (invented) ───────────── */

  var COLORS = ["#1f9d4d", "#d92d20", "#8e8e93", "#0a84ff", "#c27c00", "#8e44ad"];

  var TEMPLATES = [
    {
      id: "sentiment", name: "Sentiment Analysis", icon: "smile",
      note: "Classify text by emotional tone: positive, negative, or neutral.",
      labels: ["positive", "negative", "neutral"],
      colors: ["#1f9d4d", "#d92d20", "#8e8e93"],
      examples: {
        positive: [
          "Love it, works great and feels fast.",
          "Really happy, the battery is great.",
          "Amazing screen, I love the colors.",
          "Works perfectly, great value, very happy.",
          "Setup was fast and easy, love it.",
          "Great support team, really helpful and fast.",
          "Happy with this purchase, would recommend.",
          "Amazing update, everything works great now."
        ],
        negative: [
          "Terrible, it crashes every time I open it.",
          "Arrived broken, I want a refund.",
          "So slow and it keeps crashing.",
          "Stopped working after a week, really disappointed.",
          "Worst update, the app is slow and broken.",
          "Terrible battery, it stopped charging.",
          "Disappointed, support never answered and I want a refund.",
          "It crashes constantly, worst purchase ever."
        ],
        neutral: [
          "The box includes a cable and a manual.",
          "The box comes in grey, blue or white.",
          "It comes with a charging cable.",
          "The case is made of plastic and metal.",
          "The stand is made of metal.",
          "The screen measures six inches.",
          "The manual is twelve pages.",
          "The package arrived on Tuesday in a box."
        ]
      },
      tries: ["The battery is amazing and it works great", "It stopped working and support never answered", "The box comes with a cable and a manual"]
    },
    {
      id: "intent", name: "Intent Router", icon: "branch",
      note: "Sort incoming messages into question, request, complaint, or feedback.",
      labels: ["question", "request", "complaint", "feedback"],
      colors: ["#0a84ff", "#8e44ad", "#d92d20", "#1f9d4d"],
      examples: {
        question: [
          "How do I change my password?",
          "What time does the store open?",
          "Does this work with an older phone?",
          "Is there a student discount?",
          "Where can I find my order number?",
          "How does the app work offline?"
        ],
        request: [
          "Please send me a copy of my invoice.",
          "Please add a dark mode option.",
          "I need to update my delivery address, please.",
          "Please cancel my subscription.",
          "Please send me the setup guide.",
          "I need a replacement charger, please send one."
        ],
        complaint: [
          "My order is late and nobody replied.",
          "The charger stopped working, this is frustrating.",
          "I was charged twice and nobody fixed it.",
          "The website keeps logging me out, so frustrating.",
          "I received the wrong item and nobody replied.",
          "Support closed my ticket and it is still broken."
        ],
        feedback: [
          "The new home screen is much easier to use.",
          "Nice touch adding the new search bar.",
          "Great work on the new icons, they look nice.",
          "I like the new onboarding, short and clear.",
          "Suggestion: it would be nice to reorder the tabs.",
          "Love the new layout, much easier to read."
        ]
      },
      tries: ["How do I reset the app?", "Please send me a new invoice", "I like the new search, nice work"]
    },
    {
      id: "spam", name: "Spam Filter", icon: "shield",
      note: "Separate promotional or scammy messages from legitimate ones.",
      labels: ["spam", "legitimate"],
      colors: ["#d92d20", "#1f9d4d"],
      examples: {
        spam: [
          "Congratulations, you won a free cruise! Click to claim now.",
          "URGENT: verify your account now or it will be closed, click the link.",
          "Earn cash fast from home, click now!",
          "Limited offer, 90% off watches, click the link now.",
          "You won a cash prize, claim it now.",
          "Free gift card, claim before midnight!",
          "Click this link to claim your free reward.",
          "Winner! Claim your free prize now.",
          "Get rich fast, guaranteed cash, sign up free now.",
          "Your package is on hold, pay a fee at this link now.",
          "Free phone giveaway, click now to win!",
          "Last chance to win a free prize, click here."
        ],
        legitimate: [
          "Hi Alex, are we still on for lunch tomorrow?",
          "Your receipt for order 1042 is attached.",
          "The team meeting moved to 3 pm tomorrow.",
          "Thanks for the notes, I'll review them tonight.",
          "Reminder: the team review is on Monday.",
          "Can you send the slides before the meeting tomorrow?",
          "Photos from Saturday are in the shared folder, thanks again.",
          "Dinner is at seven tonight, see you there.",
          "The report draft is in the shared folder for review.",
          "Your appointment is confirmed for Friday at 10 am.",
          "Happy birthday! Hope the day is great.",
          "Running ten minutes late to the meeting, start without me."
        ]
      },
      tries: ["Click here to claim your free prize now", "Are we still meeting on Friday?", "Your free gift is waiting, verify your account"]
    },
    {
      id: "triage", name: "Support Triage", icon: "ticket",
      note: "Route support tickets to billing, technical, account, or shipping.",
      labels: ["billing", "technical", "account", "shipping"],
      colors: ["#c27c00", "#0a84ff", "#8e44ad", "#1f9d4d"],
      examples: {
        billing: [
          "I was charged twice on my card.",
          "Why is my invoice higher this month?",
          "Please refund the extra charge on my card.",
          "How do I update my payment card?",
          "My subscription renewed and I was charged.",
          "The invoice shows the wrong price."
        ],
        technical: [
          "The app freezes when I upload a photo.",
          "I get an error when the app syncs.",
          "The app crashes after the latest update.",
          "Notifications stopped working after the update.",
          "The export button shows an error.",
          "The app crashes on startup."
        ],
        account: [
          "I forgot my password and can't sign in.",
          "How do I change the email on my account?",
          "Please delete my account.",
          "I can't sign in to my account after the password reset.",
          "Can I merge two accounts into one account?",
          "My profile name and email are wrong."
        ],
        shipping: [
          "My package has not arrived yet.",
          "Tracking says delivered but the package never arrived.",
          "Can I change the delivery address for my order?",
          "The package arrived damaged.",
          "Do you ship my order overseas?",
          "When will my order be shipped?"
        ]
      },
      tries: ["The app crashes when I open a file", "I was charged the wrong price", "Where is my package?"]
    }
  ];

  // From the app's DKChatExporter: the default system prompt for chat JSONL.
  var CHAT_PROMPT = "Classify the following text into exactly one of these categories: {labels}. Respond with only the category name.";

  // Constant SVG glyphs for the template icons (written here, never from data).
  var ICONS = {
    smile: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="7.4" cy="8.4" r="1" fill="currentColor"/><circle cx="12.6" cy="8.4" r="1" fill="currentColor"/><path d="M6.8 11.8c.8 1.3 1.9 2 3.2 2s2.4-.7 3.2-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    branch: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 16V4M5 9c0-2 1.5-3.5 4-3.5h6M12 2.5l3 3-3 3M5 12c0 2 1.5 3 4 3h6M12 12l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shield: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5 16 5v4.6c0 3.6-2.5 6.6-6 7.9-3.5-1.3-6-4.3-6-7.9V5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m7.6 8 4.8 4.8M12.4 8l-4.8 4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    ticket: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h11A1.5 1.5 0 0 1 17 6.5V8a2 2 0 0 0 0 4v1.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 13.5V12a2 2 0 0 0 0-4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 5.5v9" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1.6 1.6"/></svg>'
  };

  /* ───────────── naive Bayes (multinomial, Laplace smoothing) ───────────── */

  var STOP = {};
  ("the a an and or it its i im me my to is are was were of on in for this that with at be so but we you " +
   "your our very really just has have had do did am will would one it's").split(" ").forEach(function (w) { STOP[w] = 1; });

  // Lowercase words, minus common filler words, with a crude suffix strip ("crashes", "crashed" -> "crash").
  function tokens(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9$%' ]+/g, " ").replace(/'/g, "").split(/\s+/)
      .filter(function (w) { return w && !STOP[w] && (w.length > 1 || /\d/.test(w)); })
      .map(function (w) { return w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "").replace(/e$/, "") : w; });
  }

  function trainNB(rows, labels) {
    var m = { labels: labels, docs: {}, words: {}, totals: {}, vocab: {}, n: rows.length, vsize: 0 };
    labels.forEach(function (l) { m.docs[l] = 0; m.words[l] = {}; m.totals[l] = 0; });
    rows.forEach(function (r) {
      m.docs[r.label]++;
      tokens(r.text).forEach(function (w) {
        m.words[r.label][w] = (m.words[r.label][w] || 0) + 1;
        m.totals[r.label]++;
        if (!m.vocab[w]) { m.vocab[w] = 1; m.vsize++; }
      });
    });
    return m;
  }

  // Probabilities per label (softmax over the log scores), highest first.
  function predictNB(m, text) {
    var ws = tokens(text), scores = [];
    m.labels.forEach(function (l) {
      var s = Math.log((m.docs[l] + 1) / (m.n + m.labels.length));
      ws.forEach(function (w) {
        if (!m.vocab[w]) return;          // unseen words carry no evidence
        s += Math.log(((m.words[l][w] || 0) + 1) / (m.totals[l] + m.vsize));
      });
      scores.push({ label: l, s: s });
    });
    var top = Math.max.apply(null, scores.map(function (x) { return x.s; }));
    var sum = 0;
    scores.forEach(function (x) { x.p = Math.exp(x.s - top); sum += x.p; });
    scores.forEach(function (x) { x.p /= sum; });
    scores.sort(function (a, b) { return b.p - a.p; });
    return { label: scores[0].label, probs: scores, known: ws.some(function (w) { return m.vocab[w]; }) };
  }

  // Seeded random numbers (mulberry32), so a split can be repeated.
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Stratified split: shuffle each label's rows with the seed, put about (1 - ratio) of each in test.
  function splitRows(rows, labels, ratio, seed) {
    var rand = rng(seed);
    labels.forEach(function (l) {
      var mine = rows.filter(function (r) { return r.label === l; });
      for (var i = mine.length - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1)), t = mine[i]; mine[i] = mine[j]; mine[j] = t;
      }
      var nTest = mine.length >= 2 ? Math.max(1, Math.round(mine.length * (1 - ratio))) : 0;
      mine.forEach(function (r, k) { r.split = k < nTest ? "test" : "train"; });
    });
  }

  /* ───────────── the demo ───────────── */

  OS.registerDemo("handlabel", {
    kind: "app",
    title: "Handlabel",
    mount: function (host, ctx) {
      var h = OS.util.h, clear = OS.util.clear;
      var reduced = !!(ctx && ctx.reduced) || OS.util.reduced();
      var timers = [];
      var uid = "tx" + Math.random().toString(36).slice(2, 7);

      var state = {
        t: 0, view: "examples", sets: {}, model: null, stale: false, results: null,
        format: "jsonl", bySplit: false, training: false
      };

      function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }

      // Rows for one template, built on first visit (edits stay for this window only).
      function rowsFor(i) {
        if (state.sets[i]) return state.sets[i];
        var t = TEMPLATES[i], rows = [], seq = 0;
        // Interleave labels so the table reads like a real mixed dataset.
        var max = Math.max.apply(null, t.labels.map(function (l) { return t.examples[l].length; }));
        for (var k = 0; k < max; k++) t.labels.forEach(function (l) {
          if (t.examples[l][k]) rows.push({ id: ++seq, text: t.examples[l][k], label: l, split: "train" });
        });
        var set = { rows: rows, seq: seq, ratio: 0.8, seed: 7, focus: 0 };
        splitRows(rows, t.labels, set.ratio, set.seed);
        state.sets[i] = set;
        return set;
      }

      var root = h("div", "osd osd-texty");
      var live = h("div", "osd-tx-sr", null, { "aria-live": "polite", role: "status" });
      var mac = h("div", "osd-mac");
      root.appendChild(mac);
      root.appendChild(live);
      host.appendChild(root);

      function say(text) { live.textContent = ""; later(function () { live.textContent = text; }, 30); }

      /* ── sidebar ── */
      var side = h("nav", "osd-sidebar", null, { "aria-label": "Datasets" });
      side.appendChild(h("p", "osd-sidebar-heading", "Templates"));
      var sideBtns = TEMPLATES.map(function (t, i) {
        var b = h("button", "osd-side-item osd-tx-ds", null, { type: "button", "aria-current": String(i === 0) });
        var ic = h("span", "osd-tx-ds-icon");
        ic.style.setProperty("--tx-c", t.colors[0]);
        ic.innerHTML = ICONS[t.icon];
        b.appendChild(ic);
        b.appendChild(h("span", "osd-tx-ds-name", t.name));
        b.appendChild(h("span", "osd-tx-ds-count", null));
        b.addEventListener("click", function () { selectTemplate(i); });
        b.addEventListener("keydown", function (e) {
          var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          var n = (i + d + TEMPLATES.length) % TEMPLATES.length;
          sideBtns[n].focus();
          selectTemplate(n);
        });
        side.appendChild(b);
        return b;
      });
      var labelHead = h("p", "osd-sidebar-heading osd-tx-labelhead", "Labels");
      var labelList = h("ul", "osd-tx-labels", null, { "aria-label": "Label counts" });
      side.appendChild(labelHead);
      side.appendChild(labelList);
      mac.appendChild(side);

      /* ── main ── */
      var main = h("div", "osd-main");
      var bar = h("div", "osd-toolbar osd-tx-bar");
      var title = h("h2", "osd-toolbar-title", "");
      var seg = h("div", "osd-seg osd-tx-seg", null, { role: "tablist", "aria-label": "Workbench" });
      var VIEWS = [["examples", "Examples"], ["train", "Train"], ["export", "Export"]];
      var segBtns = VIEWS.map(function (v, k) {
        var b = h("button", null, v[1], { type: "button", role: "tab", id: uid + "-tab-" + v[0], "aria-controls": uid + "-panel", "aria-selected": String(k === 0), tabindex: k === 0 ? "0" : "-1" });
        b.addEventListener("click", function () { setView(v[0]); });
        b.addEventListener("keydown", function (e) {
          var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          var n = (k + d + VIEWS.length) % VIEWS.length;
          setView(VIEWS[n][0]);
          segBtns[n].focus();
        });
        seg.appendChild(b);
        return b;
      });
      bar.appendChild(title);
      bar.appendChild(seg);
      main.appendChild(bar);
      var scroll = h("div", "osd-scroll osd-tx-scroll", null, { id: uid + "-panel", role: "tabpanel" });
      main.appendChild(scroll);
      mac.appendChild(main);

      function tmpl() { return TEMPLATES[state.t]; }
      function set() { return rowsFor(state.t); }
      function colorOf(label) { var t = tmpl(), k = t.labels.indexOf(label); return t.colors[k] || COLORS[k % COLORS.length]; }

      function selectTemplate(i) {
        if (state.training) return;
        state.t = i;
        state.model = null; state.results = null; state.stale = false;
        sideBtns.forEach(function (b, k) { b.setAttribute("aria-current", String(k === i)); });
        render();
      }

      function setView(v) {
        if (state.training && v !== "train") return;
        state.view = v;
        segBtns.forEach(function (b, k) {
          var on = VIEWS[k][0] === v;
          b.setAttribute("aria-selected", String(on));
          b.setAttribute("tabindex", on ? "0" : "-1");
        });
        scroll.setAttribute("aria-labelledby", uid + "-tab-" + v);
        renderView();
      }

      function dataChanged() {
        if (state.model) state.stale = true;
        renderSide();
      }

      function renderSide() {
        TEMPLATES.forEach(function (t, i) {
          var n = state.sets[i] ? state.sets[i].rows.length : t.labels.reduce(function (a, l) { return a + t.examples[l].length; }, 0);
          sideBtns[i].querySelector(".osd-tx-ds-count").textContent = String(n);
        });
        clear(labelList);
        var rows = set().rows;
        tmpl().labels.forEach(function (l) {
          var li = h("li", "osd-tx-label");
          var dot = h("span", "osd-tx-dot");
          dot.style.background = colorOf(l);
          li.appendChild(dot);
          li.appendChild(h("span", "osd-tx-label-name", l));
          li.appendChild(h("span", "osd-tx-label-n", String(rows.filter(function (r) { return r.label === l; }).length)));
          labelList.appendChild(li);
        });
      }

      function render() {
        title.textContent = tmpl().name;
        renderSide();
        renderView();
      }

      function renderView() {
        clear(scroll);
        scroll.scrollTop = 0;
        if (state.view === "examples") renderExamples();
        else if (state.view === "train") renderTrain();
        else renderExport();
      }

      /* ── Examples: a grid with a label pop-up per row ── */
      function labelSelect(value, aria) {
        var sel = h("select", "osd-tx-select", null, { "aria-label": aria });
        tmpl().labels.forEach(function (l, k) {
          var o = h("option", null, (k + 1) + "  " + l, { value: l });
          if (l === value) o.selected = true;
          sel.appendChild(o);
        });
        sel.style.setProperty("--tx-c", colorOf(value));
        return sel;
      }

      function renderExamples() {
        var t = tmpl(), s = set();
        var head = h("div", "osd-tx-head");
        head.appendChild(h("p", "osd-tx-note", t.note));
        head.appendChild(h("p", "osd-tx-hint osd-muted", "Arrow keys move between rows. Number keys 1–" + t.labels.length + " set the label."));
        scroll.appendChild(head);

        var table = h("div", "osd-tx-table", null, { role: "grid", "aria-label": t.name + " examples", "aria-rowcount": String(s.rows.length + 1) });
        var hr = h("div", "osd-tx-tr osd-tx-th", null, { role: "row" });
        [["#", "num"], ["Text", "text"], ["Label", "lab"], ["Split", "split"]].forEach(function (c) { hr.appendChild(h("span", "osd-tx-cell osd-tx-" + c[1], c[0], { role: "columnheader" })); });
        table.appendChild(hr);
        var rowEls = [];
        s.focus = Math.min(s.focus, s.rows.length - 1);

        s.rows.forEach(function (r, i) {
          var tr = h("div", "osd-tx-tr", null, { role: "row", tabindex: i === s.focus ? "0" : "-1", "aria-rowindex": String(i + 2), "aria-label": r.text + ", label " + r.label + ", " + r.split });
          tr.appendChild(h("span", "osd-tx-cell osd-tx-num osd-muted", String(i + 1), { role: "gridcell" }));
          tr.appendChild(h("span", "osd-tx-cell osd-tx-text", r.text, { role: "gridcell" }));
          var lc = h("span", "osd-tx-cell osd-tx-lab", null, { role: "gridcell" });
          var sel = labelSelect(r.label, "Label for example " + (i + 1));
          sel.setAttribute("tabindex", "-1");
          sel.addEventListener("change", function () { setLabel(i, sel.value, false); });
          lc.appendChild(sel);
          tr.appendChild(lc);
          tr.appendChild(h("span", "osd-tx-cell osd-tx-split", null, { role: "gridcell" })).appendChild(h("span", "osd-tx-pill osd-tx-pill--" + r.split, r.split));
          tr.addEventListener("focus", function () { setFocus(i, false); });
          tr.addEventListener("click", function (e) { if (e.target !== sel) setFocus(i, true); });
          tr.addEventListener("keydown", function (e) { rowKey(e, i); });
          table.appendChild(tr);
          rowEls.push(tr);
        });
        scroll.appendChild(table);

        function setFocus(i, move) {
          s.focus = i;
          rowEls.forEach(function (el, k) { el.setAttribute("tabindex", k === i ? "0" : "-1"); el.classList.toggle("is-focus", k === i); });
          if (move) rowEls[i].focus();
        }

        function setLabel(i, label, announce) {
          var r = s.rows[i];
          if (r.label === label) return;
          r.label = label;
          var el = rowEls[i], sel = el.querySelector("select");
          sel.value = label;
          sel.style.setProperty("--tx-c", colorOf(label));
          el.setAttribute("aria-label", r.text + ", label " + label + ", " + r.split);
          dataChanged();
          if (announce) say("Example " + (i + 1) + " labelled " + label + ".");
        }

        function rowKey(e, i) {
          if (e.target.tagName === "SELECT") return;
          var n = null;
          if (e.key === "ArrowDown") n = Math.min(s.rows.length - 1, i + 1);
          else if (e.key === "ArrowUp") n = Math.max(0, i - 1);
          else if (e.key === "Home") n = 0;
          else if (e.key === "End") n = s.rows.length - 1;
          if (n !== null) { e.preventDefault(); setFocus(n, true); return; }
          var k = parseInt(e.key, 10);
          if (k >= 1 && k <= t.labels.length && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            setLabel(i, t.labels[k - 1], true);
            return;
          }
          if (e.key === "Enter") { e.preventDefault(); var sel = rowEls[i].querySelector("select"); sel.focus(); }
        }

        // Escape from a label pop-up back to its row (without closing the window).
        table.addEventListener("keydown", function (e) {
          if (e.target.tagName === "SELECT" && e.key === "Escape") {
            e.preventDefault(); e.stopPropagation();
            setFocus(s.focus, true);
          }
        });

        // The "Add example" row.
        var add = h("form", "osd-tx-add", null, { "aria-label": "Add example" });
        var inp = h("input", "osd-field osd-tx-add-text", null, { type: "text", placeholder: "Add example…", "aria-label": "New example text", maxlength: "160", autocomplete: "off" });
        var asel = labelSelect(t.labels[0], "Label for the new example");
        asel.addEventListener("change", function () { asel.style.setProperty("--tx-c", colorOf(asel.value)); });
        var abtn = h("button", "osd-btn", "Add", { type: "submit" });
        add.appendChild(inp); add.appendChild(asel); add.appendChild(abtn);
        add.addEventListener("submit", function (e) {
          e.preventDefault();
          var text = inp.value.trim();
          if (!text) { inp.focus(); return; }
          s.rows.push({ id: ++s.seq, text: text, label: asel.value, split: "train" });
          s.focus = s.rows.length - 1;
          dataChanged();
          say("Added example " + s.rows.length + " as " + asel.value + ". It joins the training split.");
          var keep = asel.value;
          renderView();
          var again = scroll.querySelector(".osd-tx-add-text"), againSel = scroll.querySelector(".osd-tx-add select");
          againSel.value = keep; againSel.style.setProperty("--tx-c", colorOf(keep));
          again.focus();
          scroll.scrollTop = scroll.scrollHeight;
        });
        scroll.appendChild(add);
      }

      /* ── Train: split, train, results, try it ── */
      function renderTrain() {
        var t = tmpl(), s = set();
        var wrap = h("div", "osd-tx-train");

        // Split card
        var card = h("section", "osd-tx-card", null, { "aria-label": "Split" });
        card.appendChild(h("h3", "osd-tx-card-title", "Split"));
        var row = h("div", "osd-tx-split-row");
        var lab = h("label", "osd-tx-range-label", null, { "for": uid + "-ratio" });
        lab.appendChild(h("span", null, "Train / test"));
        var rv = h("strong", "osd-tx-ratio", "");
        lab.appendChild(rv);
        var range = h("input", "osd-tx-range", null, { type: "range", id: uid + "-ratio", min: "50", max: "90", step: "5", value: String(Math.round(s.ratio * 100)) });
        var shuffle = h("button", "osd-btn", "Shuffle", { type: "button", "aria-label": "Shuffle the split with a new seed" });
        row.appendChild(lab); row.appendChild(range); row.appendChild(shuffle);
        card.appendChild(row);
        var counts = h("p", "osd-tx-split-counts osd-muted", "");
        card.appendChild(counts);
        wrap.appendChild(card);

        function showSplit() {
          var p = Math.round(s.ratio * 100);
          rv.textContent = p + " / " + (100 - p);
          range.setAttribute("aria-valuetext", p + " percent train, " + (100 - p) + " percent test");
          var tr = s.rows.filter(function (r) { return r.split === "train"; }).length;
          counts.textContent = tr + " train · " + (s.rows.length - tr) + " test · stratified by label · seed " + s.seed;
        }
        range.addEventListener("input", function () {
          s.ratio = parseInt(range.value, 10) / 100;
          splitRows(s.rows, t.labels, s.ratio, s.seed);
          showSplit(); dataChanged(); showStale();
        });
        shuffle.addEventListener("click", function () {
          s.seed = (s.seed * 31 + 11) % 997;
          splitRows(s.rows, t.labels, s.ratio, s.seed);
          showSplit(); dataChanged(); showStale();
          say("New split, seed " + s.seed + ".");
        });
        showSplit();

        // Train card
        var tc = h("section", "osd-tx-card", null, { "aria-label": "Train" });
        var th = h("div", "osd-tx-card-head");
        th.appendChild(h("h3", "osd-tx-card-title", "Train"));
        th.appendChild(h("span", "osd-chip osd-tx-preview", "Preview model"));
        tc.appendChild(th);
        tc.appendChild(h("p", "osd-tx-small osd-muted", "A tiny naive Bayes text classifier, trained in this page on the training split and scored on the test split. The app trains a Create ML text classifier on the Mac."));
        var trow = h("div", "osd-tx-train-row");
        var go = h("button", "osd-btn osd-btn--primary", state.model ? "Train again" : "Train", { type: "button" });
        var meter = h("div", "osd-meter osd-tx-meter", null, { role: "progressbar", "aria-label": "Training progress", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": state.model ? "100" : "0" });
        meter.style.setProperty("--v", state.model ? "1" : "0");
        var stage = h("span", "osd-tx-stage osd-muted", state.model ? "Done" : "Not trained yet");
        trow.appendChild(go); trow.appendChild(meter); trow.appendChild(stage);
        tc.appendChild(trow);
        var stale = h("p", "osd-tx-stale", "The data changed since this model was trained. Train again to update the results.", { hidden: "" });
        tc.appendChild(stale);
        wrap.appendChild(tc);

        var res = h("div", "osd-tx-results");
        wrap.appendChild(res);
        scroll.appendChild(wrap);

        function showStale() { stale.hidden = !(state.model && state.stale); }
        showStale();
        if (state.results) renderResults(res);

        go.addEventListener("click", function () {
          if (state.training) return;
          var train = s.rows.filter(function (r) { return r.split === "train"; });
          var test = s.rows.filter(function (r) { return r.split === "test"; });
          if (!train.length || !test.length) { say("Need examples in both splits."); return; }
          state.training = true;
          go.disabled = true; range.disabled = true; shuffle.disabled = true;
          sideBtns.forEach(function (b) { b.disabled = true; });
          clear(res);
          var steps = ["Tokenizing " + train.length + " training examples", "Counting words per label", "Scoring " + test.length + " test examples"];
          var finish = function () {
            state.model = trainNB(train, t.labels);
            state.stale = false;
            state.results = evaluate(state.model, test, train, t.labels);
            state.training = false;
            go.disabled = false; range.disabled = false; shuffle.disabled = false; go.textContent = "Train again";
            sideBtns.forEach(function (b) { b.disabled = false; });
            meter.style.setProperty("--v", "1"); meter.setAttribute("aria-valuenow", "100");
            stage.textContent = "Done · " + state.model.vsize + " words in the vocabulary";
            showStale();
            renderResults(res);
            say("Training finished. Test accuracy " + pct(state.results.acc) + " on " + test.length + " examples.");
          };
          if (reduced) { finish(); return; }
          var k = 0;
          stage.textContent = steps[0] + "…";
          meter.style.setProperty("--v", "0.05");
          (function tick() {
            k++;
            var v = Math.min(1, k / 12);
            meter.style.setProperty("--v", String(v));
            meter.setAttribute("aria-valuenow", String(Math.round(v * 100)));
            stage.textContent = steps[Math.min(2, Math.floor(v * 3))] + "…";
            if (k >= 12) later(finish, 120); else later(tick, 90);
          })();
        });
      }

      function pct(x) { return Math.round(x * 100) + "%"; }

      function evaluate(model, test, train, labels) {
        var cm = labels.map(function () { return labels.map(function () { return 0; }); });
        var right = 0;
        test.forEach(function (r) {
          var p = predictNB(model, r.text).label;
          if (p === r.label) right++;
          cm[labels.indexOf(r.label)][labels.indexOf(p)]++;
        });
        var per = labels.map(function (l) {
          return { label: l, train: train.filter(function (r) { return r.label === l; }).length, test: test.filter(function (r) { return r.label === l; }).length };
        });
        return { acc: test.length ? right / test.length : 0, right: right, n: test.length, cm: cm, per: per, labels: labels };
      }

      function renderResults(res) {
        clear(res);
        var R = state.results, t = tmpl();
        var top = h("section", "osd-tx-card osd-tx-metrics", null, { "aria-label": "Results" });
        var m1 = h("div", "osd-tx-metric");
        m1.appendChild(h("span", "osd-tx-metric-v", pct(R.acc)));
        m1.appendChild(h("span", "osd-tx-metric-k", "Test accuracy"));
        var m2 = h("div", "osd-tx-metric");
        m2.appendChild(h("span", "osd-tx-metric-v", R.right + " / " + R.n));
        m2.appendChild(h("span", "osd-tx-metric-k", "Correct on test"));
        var m3 = h("div", "osd-tx-metric");
        m3.appendChild(h("span", "osd-tx-metric-v", String(state.model.vsize)));
        m3.appendChild(h("span", "osd-tx-metric-k", "Vocabulary"));
        top.appendChild(m1); top.appendChild(m2); top.appendChild(m3);
        res.appendChild(top);
        res.appendChild(h("p", "osd-tx-small osd-muted osd-tx-caveat", "Demo output on " + R.n + " invented test sentences. A preview model, not a benchmark."));

        var grid = h("div", "osd-tx-grid2");
        // Confusion matrix
        var cmc = h("section", "osd-tx-card", null, { "aria-label": "Confusion matrix" });
        cmc.appendChild(h("h3", "osd-tx-card-title", "Confusion matrix"));
        var tbl = h("table", "osd-tx-cm");
        tbl.appendChild(h("caption", "osd-tx-cm-cap osd-muted", "Rows: actual · Columns: predicted"));
        var thead = h("thead"), hrw = h("tr");
        hrw.appendChild(h("th", null, "", { scope: "col" }));
        R.labels.forEach(function (l) { hrw.appendChild(h("th", null, l, { scope: "col", title: "Predicted " + l })); });
        thead.appendChild(hrw); tbl.appendChild(thead);
        var tb = h("tbody");
        var max = 1;
        R.cm.forEach(function (r) { r.forEach(function (v) { max = Math.max(max, v); }); });
        R.cm.forEach(function (r, i) {
          var tr = h("tr");
          tr.appendChild(h("th", null, R.labels[i], { scope: "row", title: "Actual " + R.labels[i] }));
          r.forEach(function (v, j) {
            var td = h("td", i === j ? "is-diag" : (v ? "is-miss" : ""), String(v));
            td.style.setProperty("--a", String(v / max));
            td.setAttribute("aria-label", v + " actual " + R.labels[i] + " predicted " + R.labels[j]);
            tr.appendChild(td);
          });
          tb.appendChild(tr);
        });
        tbl.appendChild(tb);
        cmc.appendChild(tbl);
        grid.appendChild(cmc);

        // Per-label counts
        var pc = h("section", "osd-tx-card", null, { "aria-label": "Per-label counts" });
        pc.appendChild(h("h3", "osd-tx-card-title", "Per label"));
        var pt = h("table", "osd-tx-per");
        var ph = h("tr");
        ["Label", "Train", "Test", "Recall"].forEach(function (c) { ph.appendChild(h("th", null, c, { scope: "col" })); });
        var phd = h("thead"); phd.appendChild(ph); pt.appendChild(phd);
        var pb = h("tbody");
        R.per.forEach(function (p, i) {
          var tr = h("tr");
          var lc = h("th", null, null, { scope: "row" });
          var dot = h("span", "osd-tx-dot"); dot.style.background = colorOf(p.label);
          lc.appendChild(dot); lc.appendChild(document.createTextNode(p.label));
          tr.appendChild(lc);
          tr.appendChild(h("td", null, String(p.train)));
          tr.appendChild(h("td", null, String(p.test)));
          tr.appendChild(h("td", null, p.test ? pct(R.cm[i][i] / p.test) : "–"));
          pb.appendChild(tr);
        });
        pt.appendChild(pb);
        pc.appendChild(pt);
        grid.appendChild(pc);
        res.appendChild(grid);

        // Try it
        var tc = h("section", "osd-tx-card osd-tx-try", null, { "aria-label": "Try it" });
        tc.appendChild(h("h3", "osd-tx-card-title", "Try it"));
        var f = h("form", "osd-tx-try-form");
        var inp = h("input", "osd-field", null, { type: "text", "aria-label": "A sentence to classify", placeholder: "Type a sentence…", autocomplete: "off", maxlength: "200" });
        var btn = h("button", "osd-btn", "Classify", { type: "submit" });
        f.appendChild(inp); f.appendChild(btn);
        tc.appendChild(f);
        var ideas = h("div", "osd-tx-ideas");
        ideas.appendChild(h("span", "osd-muted", "Try:"));
        t.tries.forEach(function (s) {
          var b = h("button", "osd-chip osd-tx-idea", s, { type: "button" });
          b.addEventListener("click", function () { inp.value = s; classify(); });
          ideas.appendChild(b);
        });
        tc.appendChild(ideas);
        var out = h("div", "osd-tx-probs", null, { "aria-live": "polite" });
        tc.appendChild(out);
        res.appendChild(tc);

        function classify() {
          var text = inp.value.trim();
          clear(out);
          if (!text) return;
          var p = predictNB(state.model, text);
          var head = h("p", "osd-tx-pred");
          head.appendChild(h("span", "osd-muted", "Prediction "));
          var b = h("strong", null, p.label);
          b.style.color = colorOf(p.label);
          head.appendChild(b);
          if (!p.known) head.appendChild(h("span", "osd-muted", " · none of these words were in training, so this is just the prior"));
          out.appendChild(head);
          p.probs.forEach(function (x) {
            var r = h("div", "osd-tx-prob");
            r.appendChild(h("span", "osd-tx-prob-l", x.label));
            var mtr = h("div", "osd-meter osd-tx-prob-m", null, { "aria-hidden": "true" });
            mtr.style.setProperty("--v", x.p.toFixed(3));
            mtr.style.setProperty("--tx-c", colorOf(x.label));
            r.appendChild(mtr);
            r.appendChild(h("span", "osd-tx-prob-v", pct(x.p)));
            out.appendChild(r);
          });
        }
        f.addEventListener("submit", function (e) { e.preventDefault(); classify(); });
      }

      /* ── Export: a preview of the JSONL it would write ── */
      function renderExport() {
        var t = tmpl(), s = set();
        var wrap = h("div", "osd-tx-export");
        var card = h("section", "osd-tx-card");
        card.appendChild(h("h3", "osd-tx-card-title", "Export"));
        var opts = h("div", "osd-tx-export-opts");
        var fseg = h("div", "osd-seg", null, { role: "group", "aria-label": "Format" });
        [["jsonl", "JSONL"], ["chat", "Chat JSONL (fine-tuning)"]].forEach(function (f) {
          var b = h("button", null, f[1], { type: "button", "aria-pressed": String(state.format === f[0]) });
          b.addEventListener("click", function () { state.format = f[0]; renderView(); scroll.querySelector('.osd-tx-export-opts [aria-pressed="true"]').focus(); });
          fseg.appendChild(b);
        });
        opts.appendChild(fseg);
        var cl = h("label", "osd-tx-check");
        var cb = h("input", null, null, { type: "checkbox" });
        cb.checked = state.bySplit;
        cb.addEventListener("change", function () { state.bySplit = cb.checked; renderView(); scroll.querySelector(".osd-tx-check input").focus(); });
        cl.appendChild(cb); cl.appendChild(document.createTextNode(" Separate train and test files"));
        opts.appendChild(cl);
        card.appendChild(opts);

        var labelsSorted = t.labels.slice().sort();
        var sys = CHAT_PROMPT.replace("{labels}", labelsSorted.join(", "));
        if (state.format === "chat") {
          card.appendChild(h("p", "osd-tx-small osd-muted", "System prompt ({labels} filled in from this dataset):"));
          card.appendChild(h("p", "osd-tx-sys osd-mono", sys));
        }
        function line(r) {
          if (state.format === "chat") return JSON.stringify({ messages: [{ role: "system", content: sys }, { role: "user", content: r.text }, { role: "assistant", content: r.label }] });
          return JSON.stringify({ text: r.text, label: r.label });
        }
        var slug = t.id;
        var groups = state.bySplit
          ? [["train", s.rows.filter(function (r) { return r.split === "train"; })], ["test", s.rows.filter(function (r) { return r.split === "test"; })]]
          : [["all", s.rows]];
        groups.forEach(function (g) {
          var name = slug + (g[0] === "all" ? "" : "-" + g[0]) + ".jsonl";
          var file = h("figure", "osd-tx-file");
          var cap = h("figcaption", "osd-tx-file-head");
          cap.appendChild(h("span", "osd-tx-file-name osd-mono", name));
          cap.appendChild(h("span", "osd-muted", g[1].length + " lines"));
          file.appendChild(cap);
          var show = g[1].slice(0, 5).map(line);
          if (g[1].length > 5) show.push("… " + (g[1].length - 5) + " more lines");
          file.appendChild(h("pre", "osd-tx-pre osd-mono", show.join("\n"), { tabindex: "0", "aria-label": "Preview of " + name }));
          card.appendChild(file);
        });
        card.appendChild(h("p", "osd-tx-small osd-muted", "Preview only. In the demo nothing is written to disk or sent anywhere."));
        wrap.appendChild(card);
        scroll.appendChild(wrap);
      }

      scroll.setAttribute("aria-labelledby", uid + "-tab-examples");
      render();

      return function cleanup() {
        timers.forEach(clearTimeout);
        timers.length = 0;
      };
    }
  });
})();
