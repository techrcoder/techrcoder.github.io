/* demos/macy.js — owner: lane L10 demos-scripts (RohanOS one-pass build). Kind: script.
   Listed in _data/os_demos.yml; loaded on first open. Made-up sample data only: nothing saved,
   no network, no real people. Contract: .claude/plans/rohanos-build.md ("Demo contract").

   A replayed MCP session over stdio: initialize, tools/list, one read call, one side-effect
   call that waits for approval. Tool names come from Macy's README tool families. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;

  // Break text into lines of at most `cols` characters. Words longer than a line are cut to fill
  // it. Every line after the first starts with `indent`.
  function wrap(text, cols, indent) {
    var pad = indent || "", lines = [], cur = "";
    function room() { return lines.length ? cols - pad.length : cols; }
    function flush() { lines.push((lines.length ? pad : "") + cur); cur = ""; }
    text.split(" ").forEach(function (word) {
      if (cur && (cur + " " + word).length <= room()) { cur += " " + word; return; }
      if (cur && word.length <= room()) flush();
      while ((cur ? cur.length + 1 : 0) + word.length > room()) {
        var take = room() - (cur ? cur.length + 1 : 0);
        if (take < 1) { flush(); continue; }
        cur += (cur ? " " : "") + word.slice(0, take);
        word = word.slice(take);
        flush();
      }
      cur += (cur ? " " : "") + word;
    });
    if (cur.trim()) flush();
    return lines;
  }

  function tone(list, t) {
    return list.map(function (text) { return { text: text, tone: t }; });
  }

  function toolRows(phone) {
    var rows = [
      ["reminders_list", "list Reminders"],
      ["reminder_add", "add a reminder (asks first)"],
      ["notes_search", "search Notes"],
      ["calendar_events", "read Calendar events"],
      ["files_search", "find files"],
      ["brain_search", "search the second brain (read-only)"],
      ["clipboard_get", "read the clipboard"],
      ["window_capture", "capture one window"]
    ];
    return phone ? rows.slice(0, 5) : rows;
  }

  function table(rows, cols, phone) {
    var width = rows.reduce(function (m, r) { return Math.max(m, r[0].length); }, 0) + 2;
    return rows.map(function (r) {
      var line = "  " + r[0] + new Array(width - r[0].length + 1).join(" ") + r[1];
      return phone && line.length > cols ? line.slice(0, cols - 1) + "…" : line;
    });
  }

  OS.registerScript("macy", {
    usage: "run macy [--fast]",
    run: function (io, args) {
      var stopped = false;
      var quick = io.reduced || (args || []).indexOf("--fast") !== -1;
      var phone = io.host === "phone";
      var cols = Math.max(24, io.cols || 72);

      function pause(ms, fn) {
        if (quick) fn(); else io.after(ms, function () { if (!stopped) fn(); });
      }
      function block(list, done) {
        io.lines(list, function () { if (!stopped && done) done(); });
      }
      function json(label, text) {
        var first = wrap(label + " " + text, cols, "  ");
        return tone(first, "dim");
      }

      function intro() {
        block([{ text: "$ macy --stdio", tone: "accent" }]
          .concat(json("->", '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"clientInfo":{"name":"claude"},…}}'))
          .concat(json("<-", '{"jsonrpc":"2.0","id":1,"result":{"serverInfo":{"name":"macy"},"capabilities":{"tools":{}}}}')),
          function () { pause(500, listTools); });
      }

      function listTools() {
        var head = [{ text: "-> tools/list", tone: "dim" }, { text: "<- 26 built-in tools, a few shown:", tone: "dim" }];
        block(head.concat(table(toolRows(phone), cols, phone)), function () { pause(500, readCall); });
      }

      function readCall() {
        block([
          { text: "", tone: "dim" },
        ].concat(tone(wrap("-> tools/call reminders_list {\"limit\":3}", cols, "  "), "label")).concat([
          "  1. Buy printer paper",
          "  2. Return library book",
          "  3. Call the dentist",
          { text: "  audit: logged (read, no side effect)", tone: "ok" }
        ]), function () { pause(600, sideEffect); });
      }

      function sideEffect() {
        block([
          { text: "", tone: "dim" },
        ].concat(tone(wrap("-> tools/call reminder_add {\"title\":\"Water the plants\",\"due\":\"tomorrow\"}", cols, "  "), "label"))
        .concat(tone(wrap("Macy is asking for approval (on the real Mac this is a card in Notchy)", cols, "  "), "warn")),
        function () {
          io.ask("  Allow? [y/N] ", function (answer) {
            if (stopped) return;
            if (/^y(es)?$/i.test(answer)) {
              block([
                { text: "  created: Water the plants (due tomorrow)", tone: "ok" },
                { text: "  audit: logged (reminder_add, approved)", tone: "ok" }
              ], closing);
            } else {
              block([
                { text: "  denied: nothing was changed", tone: "err" },
                { text: "  audit: logged (reminder_add, denied)", tone: "ok" }
              ], closing);
            }
          });
        });
      }

      function closing() {
        var note = "Shown: a read call, an approval-gated write, and an audit line for each. All of it is sample data; nothing was saved.";
        block([{ text: "", tone: "dim" }].concat(tone(wrap(note, cols), "dim")), function () { io.end(); });
      }

      intro();
      return function stop() { stopped = true; };
    }
  });
})();
