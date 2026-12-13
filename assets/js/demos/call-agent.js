/* demos/call-agent.js — owner: lane L10 demos-scripts (RohanOS one-pass build). Kind: script.
   Listed in _data/os_demos.yml; loaded on first open. Made-up sample data only: nothing saved,
   no network, no real people. Contract: .claude/plans/rohanos-build.md ("Demo contract").

   A simulated mock interview (like `scripts/dev.sh --sim`): transcript lines with timestamps,
   live cue cards, then a post-call summary. Invented roles and generic questions only. */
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

  // A cue card drawn with box characters, at most 44 wide.
  function cueBox(text, cols) {
    var inner = Math.min(44, cols - 4);
    var rows = wrap(text, inner);
    var out = ["┌─ cue " + new Array(inner - 3).join("─") + "┐"];
    rows.forEach(function (r) { out.push("│ " + r + new Array(inner - r.length + 1).join(" ") + " │"); });
    out.push("└" + new Array(inner + 3).join("─") + "┘");
    return tone(out, "accent");
  }

  var SCRIPT = [
    { at: "00:04", who: "Interviewer", say: "Walk me through your resume." },
    { at: "00:21", who: "You", say: "I studied business and built a few apps on the side, so I will start with the one I am proudest of." },
    { cue: "Lead with the project, then the result.", ask: false },
    { at: "01:10", who: "Interviewer", say: "Why this team?" },
    { at: "01:18", who: "You", say: "The work is close to what I enjoy, and I like how the team shares what it learns." },
    { cue: "Keep it under 90 seconds.", ask: true },
    { at: "02:05", who: "Interviewer", say: "Tell me about a project you built." },
    { at: "02:15", who: "You", say: "I made a small tool that checks files for me. It saved time on a weekly chore." },
    { cue: "Name the problem, what you chose, and one lesson.", ask: true }
  ];

  OS.registerScript("call-agent", {
    usage: "run call-agent [--fast]",
    run: function (io, args) {
      var stopped = false;
      var quick = io.reduced || (args || []).indexOf("--fast") !== -1;
      var cols = Math.max(24, io.cols || 72);

      function pause(ms, fn) {
        if (quick) fn(); else io.after(ms, function () { if (!stopped) fn(); });
      }
      function block(list, done) {
        io.lines(list, function () { if (!stopped && done) done(); });
      }

      function transcript(item) {
        var head = "[" + item.at + "] " + item.who + ": ";
        var lines = wrap(head + item.say, cols, "        ");
        return tone(lines, item.who === "You" ? "label" : undefined);
      }

      function step(i) {
        if (i >= SCRIPT.length) return summary();
        var item = SCRIPT[i];
        var go = function () { pause(700, function () { step(i + 1); }); };
        if (item.cue) {
          if (!item.ask) return block(cueBox(item.cue, cols), go);
          return io.ask("Show the next cue? [Y/n] ", function (answer) {
            if (stopped) return;
            if (/^n/i.test(answer)) block([{ text: "(cue skipped)", tone: "dim" }], go);
            else block(cueBox(item.cue, cols), go);
          });
        }
        block(transcript(item), go);
      }

      function indented(text) {
        return wrap(text, cols - 2).map(function (l) { return "  " + l; });
      }

      function summary() {
        var rows = [
          { text: "", tone: "dim" },
          { text: "── Post-call summary (sample) ──", tone: "label" },
          "Takeaways"
        ];
        ["Open with the project, then the result.",
         "Keep each answer under 90 seconds.",
         "End answers with one lesson learned."].forEach(function (t) {
          rows = rows.concat(wrap("- " + t, cols, "  "));
        });
        rows.push("Promise");
        rows = rows.concat(wrap("- Send a short follow-up note by Friday.", cols, "  "));
        rows.push("Thank-you draft");
        rows = rows.concat(indented("Dear interviewer,"))
          .concat(indented("Thank you for the conversation today. I enjoyed hearing how the team works."));
        rows = rows.concat(tone(wrap("All of this is simulated: invented questions, no real call, no scores.", cols), "dim"));
        block(rows, function () { io.end(); });
      }

      var phone = io.host === "phone";
      block([
        { text: "$ call-agent --sim", tone: "accent" },
        { text: "Simulated call. Fixture data, nothing is recorded.", tone: "dim" }
      ].concat(phone ? [] : [{ text: "Practice interview, role: Interviewer / You", tone: "dim" }]), function () {
        pause(500, function () { step(0); });
      });
      return function stop() { stopped = true; };
    }
  });
})();
