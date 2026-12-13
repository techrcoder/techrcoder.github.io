/* demos/lintera.js — owner: lane L8 demos-mac (RohanOS one-pass build). Kind: app.
   Listed in _data/os_demos.yml; loaded on first open. Contract: .claude/plans/rohanos-build.md (3.1).

   A mock of Lintera, the macOS app that lints a draft LLM prompt: it finds what is missing, asks
   clarifying questions in a generated form, and writes a refined prompt with a side-by-side diff.
   The real app calls the OpenAI API; this demo makes no calls at all. The "analysis" is a few
   keyword rules and the refined prompt is a template filled from the answers. The settings only
   change labels. Memory only: nothing is saved, nothing is sent. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;

  /* ───────────── sample drafts (invented) ───────────── */

  var SAMPLES = [
    { title: "Python script", text: "Help me write a Python script" },
    { title: "Team email", text: "Write an email to my team about the new schedule" },
    { title: "Article summary", text: "Summarize this article" }
  ];

  /* ───────────── the rules ───────────── */

  function topicOf(d) {
    if (/\b(script|code|program|function|python|javascript|swift|bash|sql)\b/.test(d)) return "code";
    if (/\b(email|e-mail|message|letter|memo|announcement)\b/.test(d)) return "email";
    if (/\b(summar\w*|tl;?dr|article|report|paper|transcript)\b/.test(d)) return "summary";
    return "general";
  }

  var BANK = {
    detail: {
      code: ["What should the script do? Inputs and outputs.", "e.g. read a CSV of expenses and total them by month"],
      email: ["What changed, and what should readers do?", "e.g. stand-up moves to 9:30 from Monday; reply if that clashes"],
      summary: ["What is the source, and what matters most in it?", "e.g. a long article on remote work; focus on the findings"],
      general: ["What is the goal, in one sentence?", "e.g. a plan for a two-day trip on a small budget"]
    },
    audience: {
      label: { code: "Who will run or read the code?", email: "Who is receiving it?", summary: "Who is the summary for?", general: "Who is the answer for?" },
      options: {
        code: ["Just me", "My team", "Beginners learning to code", "Production users"],
        email: ["My team", "My manager", "A client", "The whole company"],
        summary: ["Me", "My team", "A busy executive", "A general reader"],
        general: ["Me", "A colleague", "Beginners", "Experts"]
      }
    },
    format: {
      label: "What should the output look like?",
      options: {
        code: ["One script file", "A function with tests", "Steps explained, then the code"],
        email: ["A short email", "An email with bullet points", "A formal memo"],
        summary: ["Bullet points", "One short paragraph", "A headline and three bullets"],
        general: ["A bullet list", "Short paragraphs", "A table"]
      }
    },
    language: { label: "Which language?", options: ["Python 3", "JavaScript", "Swift", "Shell"] },
    length: { label: "How long?", options: ["Under 100 words", "About 200 words", "About 500 words", "As long as needed"] },
    tone: { label: "Which tone?", options: ["Friendly", "Neutral", "Formal", "Direct"] },
    constraints: {
      code: ["Anything to include or avoid?", "e.g. standard library only, add comments"],
      email: ["Anything to include or avoid?", "e.g. under five sentences, no jargon"],
      summary: ["Anything to include or avoid?", "e.g. no opinions, keep numbers exact"],
      general: ["Anything to include or avoid?", "e.g. keep it practical, cite sources"]
    }
  };

  var ROLE = {
    code: "You are an experienced {lang} developer.",
    email: "You are a clear, concise workplace writer.",
    summary: "You are a careful editor who summarizes accurately.",
    general: "You are a helpful expert assistant."
  };

  // What the draft already says, by keyword.
  function analyze(draft) {
    var d = draft.toLowerCase(), topic = topicOf(d);
    var has = {
      audience: /\b(for|to) (my |a |an |the |our )?(team|boss|manager|class|students|beginners|kids|customers|readers|clients|investors|colleagues|company)\b|\baudience\b/.test(d),
      format: topic === "code" ? /\b(function|class|cli|notebook|tests?)\b/.test(d) : /\b(bullets?|list|table|paragraphs?|json|outline|memo)\b/.test(d),
      length: /\b(\d+\s*(words|sentences|lines|paragraphs?|pages?)|short|brief|long|one[- ]page)\b/.test(d),
      tone: /\b(formal|casual|friendly|professional|funny|direct|neutral)\b/.test(d),
      language: /\b(python|javascript|typescript|swift|bash|shell|java|ruby|go|rust|sql)\b/.test(d)
    };
    var issues = [];
    if (d.split(/\s+/).filter(Boolean).length < 12) issues.push("Goal is vague");
    if (!has.audience) issues.push("No audience");
    if (!has.format) issues.push("No output format");
    if (topic === "code" && !has.language) issues.push("Language not set");
    if (topic !== "code" && !has.length) issues.push("No length");
    if (topic !== "code" && !has.tone) issues.push("No tone");
    issues.push("No constraints");

    // Questions in priority order: detail first, constraints last, 3 to 5 in all.
    var qs = [{ key: "detail", kind: "text", label: BANK.detail[topic][0], ph: BANK.detail[topic][1] }];
    var pool = [];
    if (!has.audience) pool.push({ key: "audience", kind: "select", label: BANK.audience.label[topic], options: BANK.audience.options[topic] });
    if (!has.format) pool.push({ key: "format", kind: "select", label: BANK.format.label, options: BANK.format.options[topic] });
    if (topic === "code" && !has.language) pool.push({ key: "language", kind: "select", label: BANK.language.label, options: BANK.language.options });
    if (topic !== "code" && !has.length) pool.push({ key: "length", kind: "select", label: BANK.length.label, options: BANK.length.options });
    if (topic !== "code" && !has.tone) pool.push({ key: "tone", kind: "select", label: BANK.tone.label, options: BANK.tone.options });
    qs = qs.concat(pool.slice(0, 3));
    qs.push({ key: "constraints", kind: "text", label: BANK.constraints[topic][0], ph: BANK.constraints[topic][1] });

    var lang = (d.match(/\b(python|javascript|typescript|swift|bash|shell|java|ruby|go|rust|sql)\b/) || [])[1];
    return { topic: topic, issues: issues, questions: qs, lang: lang ? cap(lang) : "" };
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // The refined prompt: the draft kept in place, wrapped in the structure the answers give.
  function refine(draft, a, answers) {
    var task = draft.trim().replace(/[.!?]+$/, "");
    var lang = answers.language || a.lang || "software";
    lang = lang.replace(/ 3$/, "");
    var lines = [ROLE[a.topic].replace("{lang}", lang), ""];
    var detail = answers.detail ? answers.detail.trim().replace(/[.]+$/, "") + "." : "[Add the specifics here.]";
    lines.push("Task: " + task + ". " + detail);
    lines.push("");
    if (answers.audience) lines.push("Audience: " + answers.audience + ".");
    if (answers.language) lines.push("Language: " + answers.language + ".");
    if (answers.format) lines.push("Format: " + answers.format + ".");
    if (answers.length) lines.push("Length: " + answers.length.toLowerCase() + ".");
    if (answers.tone) lines.push("Tone: " + answers.tone.toLowerCase() + ".");
    lines.push("Constraints: " + (answers.constraints ? answers.constraints.trim().replace(/[.]+$/, "") + "." : "none given."));
    lines.push("");
    lines.push("Before you answer, state any assumption in one line. If something essential is missing, ask one question first.");
    return lines.join("\n");
  }

  /* ───────────── word diff (LCS) ───────────── */

  function words(text) { return text.match(/\n|[^\s]+/g) || []; }

  function diff(aText, bText) {
    var a = words(aText), b = words(bText), n = a.length, m = b.length;
    var norm = function (w) { return w.toLowerCase().replace(/[.,!?;:]+$/, ""); };
    var L = [];
    for (var i = 0; i <= n; i++) { L.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) {
      L[i][j] = (a[i] !== "\n" && norm(a[i]) === norm(b[j])) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    }
    var left = [], right = [];
    i = 0; j = 0;
    while (i < n && j < m) {
      if (a[i] !== "\n" && norm(a[i]) === norm(b[j])) { left.push([a[i], "same"]); right.push([b[j], "same"]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) { left.push([a[i], "del"]); i++; }
      else { right.push([b[j], "add"]); j++; }
    }
    while (i < n) left.push([a[i++], "del"]);
    while (j < m) right.push([b[j++], "add"]);
    var count = function (list, t) { return list.filter(function (x) { return x[1] === t && x[0] !== "\n"; }).length; };
    return { left: left, right: right, added: count(right, "add"), removed: count(left, "del"), kept: count(right, "same") };
  }

  var GEAR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 6.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8.6 2.5h2.8l.4 2 1.4.8 1.9-.7 1.4 2.4-1.5 1.3v1.6l1.5 1.3-1.4 2.4-1.9-.7-1.4.8-.4 2H8.6l-.4-2-1.4-.8-1.9.7-1.4-2.4L5 10.8V9.2L3.5 7.9l1.4-2.4 1.9.7 1.4-.8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  var LOCK = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" fill="currentColor"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

  /* ───────────── the demo ───────────── */

  OS.registerDemo("lintera", {
    kind: "app",
    title: "Lintera",
    mount: function (host, ctx) {
      var h = OS.util.h, clear = OS.util.clear;
      var reduced = !!(ctx && ctx.reduced) || OS.util.reduced();
      var timers = [];
      var uid = "ln" + Math.random().toString(36).slice(2, 7);
      function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }

      var settings = { model: "GPT-4", temp: 0.3, tokens: "1024", second: false };
      var st = { sample: 0, phase: "draft", analysis: null, answers: {}, refined: "", tab: "prompt" };

      var root = h("div", "osd osd-lintera");
      var live = h("div", "osd-ln-sr", null, { role: "status", "aria-live": "polite" });
      var mac = h("div", "osd-mac");
      root.appendChild(mac);
      root.appendChild(live);
      host.appendChild(root);
      function say(t) { live.textContent = ""; later(function () { live.textContent = t; }, 30); }

      /* sidebar: the samples */
      var side = h("nav", "osd-sidebar", null, { "aria-label": "Sample drafts" });
      side.appendChild(h("p", "osd-sidebar-heading", "Sample drafts"));
      var sideBtns = SAMPLES.map(function (s, i) {
        var b = h("button", "osd-side-item osd-ln-sample", null, { type: "button", "aria-current": String(i === 0) });
        b.appendChild(h("span", "osd-ln-sample-title", s.title));
        b.appendChild(h("span", "osd-ln-sample-text", s.text));
        b.addEventListener("click", function () { pick(i); });
        b.addEventListener("keydown", function (e) {
          var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          var n = (i + d + SAMPLES.length) % SAMPLES.length;
          sideBtns[n].focus(); pick(n);
        });
        side.appendChild(b);
        return b;
      });
      side.appendChild(h("p", "osd-ln-side-note osd-muted", "Pick one, or type your own draft."));
      mac.appendChild(side);

      /* main */
      var main = h("div", "osd-main");
      var bar = h("div", "osd-toolbar osd-ln-bar");
      bar.appendChild(h("h2", "osd-toolbar-title", "Lintera"));
      var off = h("span", "osd-chip osd-ln-offline", null, { title: "Rules and templates in this page. No API key, no request leaves the page." });
      var lock = h("span", "osd-ln-lock"); lock.innerHTML = LOCK;
      off.appendChild(lock);
      off.appendChild(document.createTextNode("Offline demo"));
      bar.appendChild(off);
      var gear = h("button", "osd-btn osd-ln-gear", null, { type: "button", "aria-label": "Settings", "aria-haspopup": "dialog", "aria-expanded": "false", "aria-controls": uid + "-set" });
      gear.innerHTML = GEAR;
      bar.appendChild(gear);
      main.appendChild(bar);

      var scroll = h("div", "osd-scroll osd-ln-scroll");
      main.appendChild(scroll);
      var status = h("div", "osd-ln-status osd-muted", null, { "aria-label": "Settings summary" });
      main.appendChild(status);
      mac.appendChild(main);

      /* draft card */
      var draftCard = h("section", "osd-ln-card", null, { "aria-labelledby": uid + "-dl" });
      var dl = h("label", "osd-ln-card-title", "Draft prompt", { "for": uid + "-draft", id: uid + "-dl" });
      draftCard.appendChild(dl);
      var ta = h("textarea", "osd-field osd-ln-draft", null, { id: uid + "-draft", rows: "3", maxlength: "600", spellcheck: "false" });
      ta.value = SAMPLES[0].text;
      draftCard.appendChild(ta);
      var drow = h("div", "osd-ln-row");
      var lint = h("button", "osd-btn osd-btn--primary", "Lint Prompt", { type: "button", "aria-keyshortcuts": "Meta+Enter Control+Enter" });
      drow.appendChild(lint);
      drow.appendChild(h("span", "osd-ln-kbd osd-muted", "⌘↩"));
      draftCard.appendChild(drow);
      scroll.appendChild(draftCard);

      var flow = h("div", "osd-ln-flow");
      scroll.appendChild(flow);

      function pick(i) {
        st.sample = i;
        sideBtns.forEach(function (b, k) { b.setAttribute("aria-current", String(k === i)); });
        ta.value = SAMPLES[i].text;
        reset();
      }

      function reset() {
        timers.forEach(clearTimeout); timers.length = 0;
        st.phase = "draft"; st.analysis = null; st.answers = {}; st.refined = "";
        lint.disabled = false;
        clear(flow);
      }

      ta.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); runLint(); }
      });
      ta.addEventListener("input", function () { if (st.phase !== "draft") { st.phase = "draft"; clear(flow); } });
      lint.addEventListener("click", runLint);

      function runLint() {
        var text = ta.value.trim();
        if (!text) { ta.focus(); say("Type a draft prompt first."); return; }
        reset();
        st.phase = "thinking";
        lint.disabled = true;
        var think = h("section", "osd-ln-card osd-ln-think", null, { "aria-label": "Analyzing" });
        var spin = h("span", "osd-ln-spin", null, { "aria-hidden": "true" });
        var tl = h("span", null, "Reading the draft…");
        think.appendChild(spin); think.appendChild(tl);
        flow.appendChild(think);
        var done = function () {
          lint.disabled = false;
          st.analysis = analyze(text);
          st.phase = "questions";
          clear(flow);
          renderQuestions();
          say("Found " + st.analysis.issues.length + " gaps. " + st.analysis.questions.length + " clarifying questions are ready.");
        };
        if (reduced) { done(); return; }
        later(function () { tl.textContent = "Checking audience, format, length and tone…"; }, 380);
        later(function () { tl.textContent = "Writing clarifying questions…"; }, 760);
        later(done, 1100);
      }

      function renderQuestions() {
        var a = st.analysis;
        var card = h("section", "osd-ln-card", null, { "aria-labelledby": uid + "-an" });
        card.appendChild(h("h3", "osd-ln-card-title", "Analysis", { id: uid + "-an" }));
        var chips = h("ul", "osd-ln-issues", null, { "aria-label": "What the draft is missing" });
        a.issues.forEach(function (t) { chips.appendChild(h("li", "osd-ln-issue", t)); });
        card.appendChild(chips);
        flow.appendChild(card);

        var form = h("form", "osd-ln-card osd-ln-form", null, { "aria-labelledby": uid + "-q" });
        form.appendChild(h("h3", "osd-ln-card-title", "Clarifying questions", { id: uid + "-q" }));
        form.appendChild(h("p", "osd-ln-small osd-muted", a.questions.length + " questions, generated from what the draft leaves out."));
        var fields = {};
        a.questions.forEach(function (q, k) {
          var id = uid + "-f" + k;
          var row = h("div", "osd-ln-q");
          row.appendChild(h("label", "osd-ln-q-label", q.label, { "for": id }));
          var input;
          if (q.kind === "select") {
            input = h("select", "osd-field osd-ln-select", null, { id: id });
            q.options.forEach(function (o) { input.appendChild(h("option", null, o, { value: o })); });
          } else {
            input = h("input", "osd-field", null, { id: id, type: "text", placeholder: q.ph, maxlength: "200", autocomplete: "off" });
          }
          fields[q.key] = input;
          row.appendChild(input);
          form.appendChild(row);
        });
        var frow = h("div", "osd-ln-row");
        frow.appendChild(h("button", "osd-btn osd-btn--primary", "Submit Answers", { type: "submit" }));
        frow.appendChild(h("span", "osd-ln-small osd-muted", "Empty answers stay as a gap in the prompt."));
        form.appendChild(frow);
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var ans = {};
          Object.keys(fields).forEach(function (k) { ans[k] = fields[k].value; });
          st.answers = ans;
          st.refined = refine(ta.value, a, ans);
          st.phase = "done"; st.tab = "prompt";
          renderResult(true);
        });
        flow.appendChild(form);
        var first = form.querySelector("input, select");
        if (first) first.focus();
      }

      var resultCard = null;
      function renderResult(announce) {
        if (resultCard && resultCard.parentNode) resultCard.parentNode.removeChild(resultCard);
        var card = h("section", "osd-ln-card osd-ln-result", null, { "aria-labelledby": uid + "-res" });
        var head = h("div", "osd-ln-result-head");
        head.appendChild(h("h3", "osd-ln-card-title", "Refined prompt", { id: uid + "-res" }));
        head.appendChild(h("span", "osd-chip", settings.model + (settings.second ? " · second pass" : "")));
        var tabs = h("div", "osd-seg osd-ln-tabs", null, { role: "tablist", "aria-label": "Result view" });
        var T = [["prompt", "Linted Prompt"], ["diff", "Diff"]];
        var tabBtns = T.map(function (t, k) {
          var b = h("button", null, t[1], { type: "button", role: "tab", id: uid + "-t-" + t[0], "aria-controls": uid + "-tp", "aria-selected": String(st.tab === t[0]), tabindex: st.tab === t[0] ? "0" : "-1" });
          b.addEventListener("click", function () { st.tab = t[0]; renderResult(false); resultCard.querySelector('[role="tab"][aria-selected="true"]').focus(); });
          b.addEventListener("keydown", function (e) {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            st.tab = T[(k + 1) % 2][0];
            renderResult(false);
            resultCard.querySelector('[role="tab"][aria-selected="true"]').focus();
          });
          tabs.appendChild(b);
          return b;
        });
        head.appendChild(tabs);
        card.appendChild(head);
        var panel = h("div", "osd-ln-panel", null, { id: uid + "-tp", role: "tabpanel", "aria-labelledby": uid + "-t-" + st.tab });
        var d = diff(ta.value.trim(), st.refined);
        if (st.tab === "prompt") {
          panel.appendChild(h("pre", "osd-ln-pre", st.refined, { tabindex: "0", "aria-label": "Refined prompt" }));
        } else {
          var grid = h("div", "osd-ln-diff");
          [["Original", d.left, "del"], ["Refined", d.right, "add"]].forEach(function (col) {
            var c = h("div", "osd-ln-col");
            c.appendChild(h("p", "osd-ln-col-head", col[0]));
            var body = h("div", "osd-ln-col-body", null, { tabindex: "0", "aria-label": col[0] + " prompt, " + (col[2] === "add" ? "additions" : "removals") + " highlighted" });
            // Runs of the same kind become one text node or one <ins>/<del>; newlines become <br>.
            var run = null, prev = null;
            col[1].forEach(function (w) {
              if (w[0] === "\n") { run = null; prev = "\n"; body.appendChild(document.createElement("br")); return; }
              var gap = prev && prev !== "\n" ? " " : "";
              prev = w[0];
              if (run && run.kind === w[1]) { run.node.textContent += gap + w[0]; return; }
              if (gap) body.appendChild(document.createTextNode(gap));
              var node = w[1] === "same" ? document.createTextNode(w[0]) : h(w[1] === "add" ? "ins" : "del", "osd-ln-" + w[1], w[0]);
              body.appendChild(node);
              run = { kind: w[1], node: node };
            });
            c.appendChild(body);
            grid.appendChild(c);
          });
          panel.appendChild(grid);
        }
        card.appendChild(panel);
        var foot = h("div", "osd-ln-row");
        foot.appendChild(h("span", "osd-ln-small osd-muted", "+" + d.added + " words added · " + d.removed + " removed · " + d.kept + " kept from the draft"));
        var again = h("button", "osd-btn osd-btn--quiet", "Start over", { type: "button" });
        again.addEventListener("click", function () { reset(); ta.focus(); scroll.scrollTop = 0; });
        foot.appendChild(again);
        card.appendChild(foot);
        flow.appendChild(card);
        resultCard = card;
        if (announce) {
          say("Refined prompt ready: " + d.added + " words added. Switch to Diff to compare.");
          card.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
          tabBtns[0].focus({ preventScroll: true });
        }
      }

      /* settings popover: changes labels only */
      var pop = h("div", "osd-ln-pop", null, { id: uid + "-set", role: "dialog", "aria-label": "Settings", hidden: "" });
      pop.appendChild(h("p", "osd-ln-pop-title", "Settings"));
      function prow(labelText, control, id) {
        var r = h("div", "osd-ln-pop-row");
        r.appendChild(h("label", null, labelText, { "for": id }));
        r.appendChild(control);
        pop.appendChild(r);
      }
      var mSel = h("select", "osd-field osd-ln-select", null, { id: uid + "-m" });
      ["GPT-4", "GPT-3.5 Turbo"].forEach(function (m) { mSel.appendChild(h("option", null, m, { value: m })); });
      prow("Model", mSel, uid + "-m");
      var tWrap = h("div", "osd-ln-temp");
      var tIn = h("input", null, null, { id: uid + "-t", type: "range", min: "0", max: "1", step: "0.1", value: "0.3" });
      var tOut = h("output", "osd-ln-temp-v", "0.3", { "for": uid + "-t" });
      tWrap.appendChild(tIn); tWrap.appendChild(tOut);
      prow("Temperature", tWrap, uid + "-t");
      var kSel = h("select", "osd-field osd-ln-select", null, { id: uid + "-k" });
      ["512", "1024", "2048"].forEach(function (k) { var o = h("option", null, k, { value: k }); if (k === "1024") o.selected = true; kSel.appendChild(o); });
      prow("Max tokens", kSel, uid + "-k");
      var sp = h("label", "osd-ln-check");
      var spIn = h("input", null, null, { type: "checkbox" });
      sp.appendChild(spIn); sp.appendChild(document.createTextNode(" Second refinement pass"));
      pop.appendChild(sp);
      pop.appendChild(h("p", "osd-ln-small osd-muted", "In the demo these only change labels. The app sends the prompt to the model you pick, with your own API key."));
      var doneBtn = h("button", "osd-btn", "Done", { type: "button" });
      pop.appendChild(doneBtn);
      root.appendChild(pop);

      function showStatus() {
        status.textContent = settings.model + " · temperature " + settings.temp.toFixed(1) + " · " + settings.tokens + " tokens · second pass " + (settings.second ? "on" : "off") + " · offline: no requests are made";
      }
      function update() {
        settings.model = mSel.value; settings.temp = parseFloat(tIn.value); settings.tokens = kSel.value; settings.second = spIn.checked;
        tOut.textContent = settings.temp.toFixed(1);
        showStatus();
        if (st.phase === "done" && resultCard) { var chip = resultCard.querySelector(".osd-ln-result-head .osd-chip"); chip.textContent = settings.model + (settings.second ? " · second pass" : ""); }
      }
      [mSel, tIn, kSel, spIn].forEach(function (c) { c.addEventListener("input", update); c.addEventListener("change", update); });

      function openPop() {
        pop.hidden = false;
        gear.setAttribute("aria-expanded", "true");
        mSel.focus();
      }
      function closePop(focusBack) {
        if (pop.hidden) return;
        pop.hidden = true;
        gear.setAttribute("aria-expanded", "false");
        if (focusBack) gear.focus();
      }
      gear.addEventListener("click", function () { if (pop.hidden) openPop(); else closePop(true); });
      doneBtn.addEventListener("click", function () { closePop(true); });
      pop.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePop(true); return; }
        if (e.key === "Tab") {
          var f = Array.prototype.filter.call(pop.querySelectorAll("select, input, button"), function (x) { return !x.disabled; });
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      });
      function outside(e) { if (!pop.hidden && !pop.contains(e.target) && !gear.contains(e.target)) closePop(false); }
      root.addEventListener("pointerdown", outside);

      showStatus();

      return function cleanup() {
        timers.forEach(clearTimeout);
        timers.length = 0;
      };
    }
  });
})();
