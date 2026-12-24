/* demos/asky.js. Kind: app. Listed in _data/os_demos.yml; loaded on first open.
   Made-up sample data only: scripted answers, no model, nothing saved, no network, no real people.

   A mock of Asky's window: pick a sample question, watch the lookup, then open the steps to see
   which note was read. One answer is wrong on purpose, to show the check. The sidebar holds the
   sample notes the answers come from. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;
  var h = OS.util.h;

  var NOTES = {
    pottery: { title: "Pottery", place: "Hobbies", lines: ["Class moved to Saturday, January 16 at 10:00 AM. Bring an apron.", "Glaze the blue bowl next time."] },
    camp: { title: "Joshua Tree", place: "Trips", lines: ["Campsite is $25 a night, two nights booked.", "Pack the small stove and extra water."] },
    voice: { title: "How I write", place: "Writing", lines: ["Short and friendly in texts. Say the plan first.", "No long sign-offs."] }
  };

  var ASKS = [
    { q: "When is my pottery class?", steps: [["Searched your notes for \u201cpottery class\u201d", "pottery"]],
      a: "Your pottery class is on Saturday, January 16 at 10:00 AM. Bring an apron.", from: ["pottery", 0] },
    { q: "How much is the campsite?", steps: [["Searched your notes for \u201ccampsite cost\u201d", "camp"]],
      a: "The campsite is $35 a night.", warn: "Not in your notes: 35. Check before using it.", from: ["camp", 0] },
    { q: "Draft a text to Maya about pottery", steps: [["Searched your notes for \u201cpottery\u201d", "pottery"], ["Read how you write", "voice"]],
      a: "Hey Maya! Pottery moved to Saturday, January 16 at 10. Want to grab lunch after?", draft: true },
    { q: "Hi there, how are you doing", steps: [], a: "I'm doing well, thanks for asking! How are you?" }
  ];

  function mount(host) {
    var timers = [], busy = false;
    var slow = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    function later(fn, ms) { timers.push(setTimeout(fn, slow ? ms : 0)); }

    var root = h("div", "osd osd-asky"), mac = h("div", "osd-mac");
    root.appendChild(mac);

    var side = h("div", "osd-sidebar", null, { role: "group", "aria-label": "Sample notes" }), noteBtns = {};
    side.appendChild(h("p", "osd-sidebar-heading", "Sample notes"));
    Object.keys(NOTES).forEach(function (id) {
      var b = h("button", "osd-side-item", NOTES[id].title, { type: "button", "aria-pressed": "false" });
      b.addEventListener("click", function () { showNote(b.getAttribute("aria-pressed") === "true" ? null : id); });
      noteBtns[id] = b;
      side.appendChild(b);
    });
    mac.appendChild(side);

    var main = h("div", "osd-main"), bar = h("div", "osd-toolbar");
    bar.appendChild(h("h3", "osd-toolbar-title", "Asky"));
    bar.appendChild(h("span", "osd-chip", "Qwen3.5 4B, scripted here"));
    main.appendChild(bar);

    var paper = h("section", "aky-note", null, { "aria-label": "Note" });
    paper.hidden = true;
    main.appendChild(paper);

    var log = h("div", "osd-scroll aky-log", null, { role: "log", "aria-label": "Chat", tabindex: "0" });
    var hello = h("div", "aky-empty");
    hello.appendChild(h("p", "aky-empty-title", "Ask your notes"));
    hello.appendChild(h("p", "osd-muted", "Pick a question below. The second answer has a mistake in it."));
    log.appendChild(hello);
    main.appendChild(log);

    var asks = h("div", "aky-asks", null, { role: "group", "aria-label": "Sample questions" });
    ASKS.forEach(function (item) {
      var b = h("button", "aky-ask", item.q, { type: "button" });
      b.addEventListener("click", function () { ask(item); });
      asks.appendChild(b);
    });
    main.appendChild(asks);
    mac.appendChild(main);
    host.appendChild(root);

    function showNote(id) {
      Object.keys(noteBtns).forEach(function (k) { noteBtns[k].setAttribute("aria-pressed", String(k === id)); });
      var atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      OS.util.clear(paper);
      paper.hidden = !id;
      if (!id) return;
      paper.appendChild(h("p", "aky-note-title", NOTES[id].title + " \u00b7 " + NOTES[id].place));
      NOTES[id].lines.forEach(function (line) { paper.appendChild(h("p", "aky-note-line", line)); });
      if (atEnd) toEnd();   // the note takes height from the chat; keep the latest answer in view
    }

    function toEnd() { log.scrollTop = log.scrollHeight; }

    function setBusy(on) {
      busy = on;
      asks.classList.toggle("is-busy", on);
      Array.prototype.forEach.call(asks.children, function (b) { b.setAttribute("aria-disabled", String(on)); });
    }

    function ask(item) {
      if (busy) return;
      setBusy(true);
      if (hello.parentNode) log.removeChild(hello);
      var turn = h("div", "aky-turn");
      turn.appendChild(h("p", "aky-q", item.q));
      var wait = h("p", "aky-wait", "Thinking");
      turn.appendChild(wait);
      log.appendChild(turn);
      toEnd();
      item.steps.forEach(function (s, i) { later(function () { wait.textContent = s[0]; toEnd(); }, 600 + i * 800); });
      later(function () {
        turn.removeChild(wait);
        answer(turn, item);
        setBusy(false);
        toEnd();
      }, 1000 + item.steps.length * 800);
    }

    function answer(turn, item) {
      if (item.steps.length) turn.appendChild(stepsView(item));
      turn.appendChild(h("p", item.draft ? "aky-a aky-draft" : "aky-a", item.a));
      if (item.warn) turn.appendChild(h("p", "aky-warn", "\u26a0\ufe0e " + item.warn));
      if (item.from) {
        var note = NOTES[item.from[0]];
        var quote = h("button", "aky-quote", null, { type: "button", "aria-label": "Open the note " + note.title });
        quote.appendChild(h("span", null, note.lines[item.from[1]]));
        quote.appendChild(h("span", "aky-quote-from", note.title));
        quote.addEventListener("click", function () { showNote(item.from[0]); });
        turn.appendChild(quote);
      }
    }

    function stepsView(item) {
      var box = h("div", "aky-steps");
      var label = item.steps.length === 1 ? item.steps[0][0] + ", read 1 note" : item.steps.length + " steps";
      var toggle = h("button", "aky-toggle", label, { type: "button", "aria-expanded": "false" });
      var list = h("ul", "aky-files");
      list.hidden = true;
      item.steps.forEach(function (s) {
        var li = h("li"), open = h("button", "aky-file", NOTES[s[1]].title + " \u00b7 " + NOTES[s[1]].place, { type: "button" });
        li.appendChild(h("span", "osd-muted", s[0]));
        open.addEventListener("click", function () { showNote(s[1]); });
        li.appendChild(open);
        list.appendChild(li);
      });
      toggle.addEventListener("click", function () {
        list.hidden = !list.hidden;
        toggle.setAttribute("aria-expanded", String(!list.hidden));
      });
      box.appendChild(toggle);
      box.appendChild(list);
      return box;
    }

    return function cleanup() { timers.forEach(clearTimeout); };
  }

  OS.registerDemo("asky", { kind: "app", mount: mount });
})();
