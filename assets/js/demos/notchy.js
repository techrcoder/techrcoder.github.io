/* demos/notchy.js — owner: lane L9 demos-suite (RohanOS one-pass build). Kind: app.
   Listed in _data/os_demos.yml; loaded on first open. Made-up sample data only: nothing saved,
   no network, no real people. Contract: .claude/plans/rohanos-build.md ("Demo contract").

   A mock of Notchy, the notch surface: the top of a Mac screen with a black notch. A scripted
   sample day plays: the notch stays empty, grows into a rounded black shape with one card,
   then shrinks back to nothing. Controls under the screen: Play/Pause, Next card, Calls mode
   (cards wait, the notch stays quiet). One 1 s interval drives the script and the focus
   countdown; it stops while paused or while the page is hidden. Under reduced motion the
   shape swaps without animating. Every name is invented. */
(function () {
  "use strict";
  var OS = window.OS;
  if (!OS) return;
  var h = OS.util.h;
  var IDLE_S = 2;          // empty notch between cards

  // The sample day. tone sets the icon colour; actions are the card's buttons.
  var DAY = [
    { kind: "session", tone: "good", icon: "check", title: "Session finished", meta: "Claude Code · 2m",
      body: "sample-project: the settings screen is written and the tests pass.", seconds: 6,
      actions: [{ label: "Open", note: "Open would bring the finished session to the front." }] },
    { kind: "build", tone: "bad", icon: "cross", title: "Build failed", meta: "Demo app · just now",
      body: "2 errors in Sources/DemoApp/Settings.swift", seconds: 6,
      actions: [{ label: "Show log", note: "Show log would open the build output." }] },
    { kind: "meeting", tone: "accent", icon: "cal", title: "Meeting in 5 min", meta: "Calendar · 10:00",
      body: "Weekly sync", seconds: 7,
      actions: [{ label: "Join", primary: true, note: "Join would open the meeting link. Nothing opens in this demo." }, { label: "Later", note: "Snoozed. It comes back a minute before the start." }] },
    { kind: "focus", tone: "warm", icon: "timer", title: "Focus", meta: "Timer", countdown: 25 * 60, seconds: 7,
      actions: [{ label: "Stop", note: "Timer stopped." }] },
    { kind: "download", tone: "good", icon: "down", title: "Download complete", meta: "Downloads · 1.2 MB",
      body: "report.pdf", seconds: 5,
      actions: [{ label: "Show in Finder", note: "Show in Finder would reveal the file." }] },
    { kind: "confirm", tone: "macy", icon: "ask", title: "Macy wants to create a reminder", meta: "Macy · asks first",
      body: "“Send the sample deck to Alex” · tomorrow 9:00", seconds: 12, confirm: true,
      actions: [{ label: "Deny", deny: true }, { label: "Allow", primary: true, allow: true }] }
  ];

  var ICONS = {   // constant SVG strings, drawn in currentColor
    check: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 10.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 6.5l7 7M13.5 6.5l-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    cal: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="5" width="12" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 8.5h12M7.5 3.5v3M12.5 3.5v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    timer: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 8v3.2l2 1.3M8 3.5h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    down: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v8.5M6.5 9.5L10 13l3.5-3.5M5 16h10" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    ask: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.5l6 2.5v4c0 3.4-2.5 5.6-6 6.5-3.5-.9-6-3.1-6-6.5V6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 10l2 2 3-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7-4.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3.5" width="2.6" height="9" rx="1" fill="currentColor"/><rect x="9.4" y="3.5" width="2.6" height="9" rx="1" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5v9l6-4.5zM11 3.5h2v9h-2z" fill="currentColor"/></svg>',
    phone: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 2.5l2 .3.8 2.6-1.3 1a7.5 7.5 0 003 3l1-1.3 2.6.8.3 2c0 .7-.6 1.3-1.3 1.3A9.6 9.6 0 012.9 3.8c0-.7.6-1.3 1.3-1.3z" fill="currentColor"/></svg>'
  };

  function mmss(s) {
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function mount(host, ctx) {
    var reduced = !!(ctx && ctx.reduced) || OS.util.reduced();
    var timer = 0, playing = true, calls = false;
    var idx = -1;          // card index in DAY; -1 before the first
    var phase = "idle";    // "idle" (empty notch) or "card"
    var left = IDLE_S;     // seconds left in the current phase
    var countdown = 0;     // focus timer seconds
    var held = 0;          // cards that arrived during calls mode
    var resolving = false; // a card shows its outcome before it shrinks

    var root = h("div", "osd osd-notchy" + (reduced ? " nty-reduced" : ""));
    var screen = h("div", "nty-screen");
    root.appendChild(screen);

    var bar = h("div", "nty-menubar", null, { "aria-hidden": "true" });
    var l = h("div", "nty-mb-left");
    l.appendChild(h("span", "nty-mb-app", "Finder"));
    ["File", "Edit", "View", "Go"].forEach(function (w) { l.appendChild(h("span", "nty-mb-menu", w)); });
    bar.appendChild(l);
    var r = h("div", "nty-mb-right");
    r.appendChild(h("span", null, "Mon 9:55"));
    bar.appendChild(r);
    screen.appendChild(bar);

    // The notch: the black shape. Its card lives inside and fades in after the shape grows.
    var notch = h("div", "nty-notch", null, { role: "region", "aria-label": "Notch", "aria-roledescription": "notch surface" });
    var wing = h("span", "nty-wing", null, { "aria-hidden": "true" });
    notch.appendChild(wing);
    var card = h("div", "nty-card");
    notch.appendChild(card);
    screen.appendChild(notch);

    var desk = h("p", "nty-desk", "Nothing needs you. The notch draws nothing.");
    screen.appendChild(desk);

    // Controls
    var controls = h("div", "nty-controls", null, { role: "group", "aria-label": "Sample day controls" });
    var playBtn = h("button", "osd-btn nty-btn", null, { type: "button", "aria-pressed": "true" });
    var nextBtn = h("button", "osd-btn nty-btn", null, { type: "button" });
    nextBtn.innerHTML = ICONS.next;
    nextBtn.appendChild(h("span", null, "Next card"));
    var callsBtn = h("button", "osd-btn nty-btn nty-calls", null, { type: "button", "aria-pressed": "false" });
    callsBtn.innerHTML = ICONS.phone;
    callsBtn.appendChild(h("span", null, "Calls mode"));
    controls.appendChild(playBtn);
    controls.appendChild(nextBtn);
    controls.appendChild(callsBtn);
    var status = h("p", "nty-status", "", { "aria-live": "polite" });
    var foot = h("div", "nty-foot");
    foot.appendChild(controls);
    foot.appendChild(status);
    root.appendChild(foot);
    host.appendChild(root);

    function setPlayLabel() {
      playBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
      playBtn.appendChild(h("span", null, playing ? "Pause" : "Play"));
      playBtn.setAttribute("aria-pressed", String(playing));
    }

    // ---------- the shape ----------
    function grow() {
      notch.classList.add("is-open");
      // Measure the card at its open width so the height can transition from the notch size.
      var w = Math.min(520, screen.clientWidth - 24);
      notch.style.width = w + "px";
      card.style.width = w + "px";
      notch.style.height = Math.ceil(card.scrollHeight) + "px";
    }
    function shrink() {
      notch.classList.remove("is-open");
      notch.style.width = "";
      notch.style.height = "";
    }

    function buildCard(c) {
      OS.util.clear(card);
      card.className = "nty-card nty-card--" + c.kind;
      var head = h("div", "nty-card-head");
      var icon = h("span", "nty-icon nty-icon--" + c.tone);
      icon.innerHTML = ICONS[c.icon];
      head.appendChild(icon);
      head.appendChild(h("span", "nty-card-title", c.title));
      head.appendChild(h("span", "nty-card-meta", c.meta));
      card.appendChild(head);
      if (c.countdown) {
        var big = h("p", "nty-countdown", mmss(countdown), { "aria-label": "Focus timer" });
        card.appendChild(big);
      } else if (c.body) {
        card.appendChild(h("p", "nty-card-body", c.body));
      }
      var row = h("div", "nty-actions");
      c.actions.forEach(function (a) {
        var b = h("button", "nty-action" + (a.primary ? " nty-action--primary" : ""), a.label, { type: "button" });
        b.addEventListener("click", function () { act(c, a); });
        row.appendChild(b);
      });
      card.appendChild(row);
    }

    function showCard() {
      var c = DAY[idx];
      if (c.countdown) countdown = c.countdown;
      buildCard(c);
      desk.hidden = true;
      grow();
      var line = "Card " + (idx + 1) + " of " + DAY.length + ": " + c.title + (c.body ? ", " + c.body : "");
      status.textContent = /[.!?]$/.test(line) ? line : line + ".";
    }

    // A card's button: confirmations resolve in place; the rest dismiss with a short note.
    function act(c, a) {
      if (phase !== "card" || resolving) return;
      if (c.confirm) {
        resolving = true;
        var allowed = !!a.allow, hadFocus = card.contains(document.activeElement);
        OS.util.clear(card);
        var head = h("div", "nty-card-head");
        var icon = h("span", "nty-icon nty-icon--" + (allowed ? "good" : "muted"));
        icon.innerHTML = allowed ? ICONS.check : ICONS.cross;
        head.appendChild(icon);
        head.appendChild(h("span", "nty-card-title", allowed ? "Allowed" : "Denied"));
        head.appendChild(h("span", "nty-card-meta", "Macy"));
        card.appendChild(head);
        card.appendChild(h("p", "nty-card-body", allowed ? "Macy would create the reminder now. Nothing is created in this demo." : "Nothing was created. Macy reads a denial as final."));
        grow();
        if (hadFocus) nextBtn.focus();
        status.textContent = allowed ? "Allowed. In the app only a real click can answer Macy." : "Denied. Nothing was created.";
        left = 3;
        return;
      }
      status.textContent = a.note || "Dismissed.";
      endCard();
    }

    function endCard() {
      if (card.contains(document.activeElement)) nextBtn.focus();
      resolving = false;
      phase = "idle";
      left = IDLE_S;
      shrink();
      if (idx >= DAY.length - 1) {
        desk.hidden = false;
        desk.textContent = "That was the sample day. Next card starts it again.";
      }
    }

    function nextCard() {
      idx = (idx + 1) % DAY.length;
      if (calls) {
        held++;
        phase = "idle";
        left = DAY[idx].seconds;
        status.textContent = "Calls mode: " + DAY[idx].title + " is waiting. " + held + " held until the call ends.";
        wing.textContent = String(held);
        return;
      }
      desk.hidden = true;
      phase = "card";
      left = DAY[idx].seconds;
      showCard();
    }

    // ---------- clock ----------
    function tick() {
      if (phase === "card" && DAY[idx].countdown && !resolving && countdown > 0) {
        countdown--;
        var big = card.querySelector(".nty-countdown");
        if (big) big.textContent = mmss(countdown);
      }
      left--;
      if (left > 0) return;
      if (phase === "card") {
        if (DAY[idx].confirm && !resolving) {
          status.textContent = "No answer, so it expired. Nothing was created.";
        }
        endCard();
      } else {
        if (idx >= DAY.length - 1 && !calls) { idx = -1; desk.textContent = "Nothing needs you. The notch draws nothing."; }
        nextCard();
      }
    }
    function start() { if (!timer && playing && document.visibilityState !== "hidden") timer = setInterval(tick, 1000); }
    function stop() { if (timer) { clearInterval(timer); timer = 0; } }
    function onVisibility() { if (document.visibilityState === "hidden") stop(); else start(); }
    document.addEventListener("visibilitychange", onVisibility);

    playBtn.addEventListener("click", function () {
      playing = !playing;
      setPlayLabel();
      if (playing) start(); else stop();
      status.textContent = playing ? "Playing the sample day." : "Paused. Next card still steps through.";
    });
    nextBtn.addEventListener("click", function () {
      if (phase === "card") { resolving = false; shrink(); }
      if (idx >= DAY.length - 1) idx = -1;
      nextCard();
      if (timer) { stop(); start(); }   // a full second for the new card
    });
    callsBtn.addEventListener("click", function () {
      calls = !calls;
      callsBtn.setAttribute("aria-pressed", String(calls));
      root.classList.toggle("is-calls", calls);
      if (calls) {
        if (phase === "card") { held++; endCard(); }
        wing.textContent = held ? String(held) : "";
        desk.hidden = false;
        desk.textContent = "On a call. Notchy stays quiet; cards wait until it ends.";
        status.textContent = "Calls mode on. Cards are held.";
      } else {
        var n = held;
        held = 0;
        wing.textContent = "";
        desk.textContent = "Nothing needs you. The notch draws nothing.";
        status.textContent = "Calls mode off." + (n ? " " + n + " held card" + (n === 1 ? "" : "s") + " would show now, one at a time." : "");
        phase = "idle";
        left = 1;
      }
    });

    // Re-fit an open card when the window resizes.
    var ro = window.ResizeObserver ? new ResizeObserver(function () { if (notch.classList.contains("is-open")) grow(); }) : null;
    if (ro) ro.observe(screen);

    setPlayLabel();
    status.textContent = "The sample day starts in a moment.";
    start();

    return function cleanup() {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      if (ro) ro.disconnect();
    };
  }

  OS.registerDemo("notchy", { kind: "app", mount: mount });
})();
