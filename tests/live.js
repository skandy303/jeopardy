// Plays a whole game on the live site: `node live.js host CODE` on one machine,
// `node live.js players CODE Ana,Bo` on others. Everything goes over the real internet.
const { chromium } = require("playwright");
const [, , role, code, who = ""] = process.argv, SITE = "https://skandy303.github.io/jeopardy/", TOTAL = 7, WAIT = 150000;
const wait = ms => new Promise(r => setTimeout(r, ms)), start = Date.now(), log = (...a) => console.log("LIVE", ((Date.now() - start) / 1000).toFixed(1) + "s", ...a);
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (u, w, h) => { const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); p.on("pageerror", e => errs.push(e.message)); p.on("console", m => /error|fail/i.test(m.text()) && log("console:", m.text().slice(0, 200)));
    p.on("websocket", w => { log("matchmaking socket", w.url().split("?")[0]); w.on("close", () => log("matchmaking socket closed")); });
    await p.addInitScript(() => { const R = window.RTCPeerConnection; window.__pcs = []; window.RTCPeerConnection = class extends R { constructor(...a) { super(...a); const x = { pc: this, errs: [] }; window.__pcs.push(x); this.addEventListener("icecandidateerror", e => x.errs.push(e.url + " " + e.errorCode + " " + e.errorText)); } }; });
    await p.goto(u); return p; };
  // How each connection went: its state, which kinds of address each side offered, and the route that won
  const report = p => p.evaluate(async () => { const out = []; for (const { pc, errs } of window.__pcs.slice(-3)) { const s = [...(await pc.getStats()).values()], kinds = t => [...new Set(s.filter(x => x.type === t).map(x => x.candidateType + "/" + x.protocol))].join(" "), w = s.find(x => x.type === "candidate-pair" && x.nominated && x.state === "succeeded"), f = i => s.find(x => x.id === i)?.candidateType; out.push(pc.connectionState + " | mine: " + kinds("local-candidate") + " | theirs: " + kinds("remote-candidate") + (w ? " | route: " + f(w.localCandidateId) + " to " + f(w.remoteCandidateId) : "") + (errs.length ? " | " + [...new Set(errs)].slice(0, 4).join("; ") : "")); } return out.join("\n   ") || "no connection attempted"; });
  if (role === "host") {
    const p = await open(SITE, 1200, 850); await p.evaluate(c => localStorage.setItem("bb-code", JSON.stringify(c)), code); await p.reload();
    await p.click("text=Host a game"); log("site loaded, hosting", await p.innerText(".code"));
    const st = () => p.evaluate(() => JSON.parse(localStorage.getItem("bb-db-live/state")));
    const until = async (f, m, t = 60000) => { const e = Date.now() + t; for (;;) { const s = await st(); if (s && f(s)) return s; if (Date.now() > e) throw Error("timed out: " + m + ", phase " + s?.phase); await wait(60); } };
    let s = await until(s => Object.keys(s.players).length === TOTAL, "7 players joining", WAIT + 60000).catch(async e => { log("host page says:", (await p.innerText("main")).replace(/\n+/g, " / ").slice(-400), "\n  ", await report(p)); throw e; }); log("all joined:", Object.values(s.players).map(x => x.name).join(", "));
    await p.click('button:text-is("Shuffle")'); await p.click("text=Start the game");
    const led = {}, wins = {}; Object.keys(s.players).forEach(i => (led[i] = 0));
    for (let k = 0; k < 30; k++) {
      s = await until(s => ["clue", "answer"].includes(s.phase), "a player picking clue " + (k + 1)); // whoever has control picks on their own phone
      if (s.phase === "clue") { await p.click("text=Open the buzzers"); s = await until(s => s.phase === "answer", "a buzz"); }
      if (k % 4 === 3 && !s.cur.wild) { const w = s.who; await p.click("text=Wrong, −"); led[w] -= s.cur.val; s = await until(x => x.phase === "answer" && x.who !== w, "a second buzz"); }
      await p.click("text=Right, +"); led[s.who] += s.cur.val; const n = s.players[s.who].name; wins[n] = (wins[n] || 0) + 1;
      s = await until(s => s.phase === "reveal", "the answer"); for (const i in led) if (s.players[i].score !== led[i]) throw Error("score mismatch on clue " + (k + 1));
      if (k === 9) { await p.reload(); await p.waitForSelector("text=Back to the board"); await p.waitForFunction(() => document.querySelectorAll(".p:not(.off)").length === 7, null, { timeout: 90000 }); log("host refreshed mid-game, all 7 reconnected"); }
      if (k < 29) await p.click("text=Back to the board");
    }
    log("30 clues played, every score correct. Buzz wins:", JSON.stringify(wins));
    await p.click("text=Go to the final"); s = await until(s => s.phase === "fbet", "final"); const n = s.fin.ids.length;
    await until(s => Object.keys(s.fin.bet).length === n, "final bets"); await p.click("text=Show the final clue"); await until(s => Object.keys(s.fin.ans).length === n, "final answers"); await p.click("text=Time's up, judge");
    while (await p.locator("[data-do=fok]").count()) { await p.locator("[data-do=fok]").first().click(); await wait(100); }
    s = await until(s => s.phase === "over", "the end"); log("final round done with", n, "finalists:", Object.values(s.players).map(x => x.name + " " + x.score).join(", ")); await wait(12000);
  } else {
    const names = who.split(","), done = [];
    await Promise.all(names.map(async name => {
      const p = await open(SITE + "?game=" + code, 390, 780); await p.fill("#nick", name); await p.click('button:text-is("Join")');
      for (const end = Date.now() + WAIT; ; ) { if (await p.locator("text=You're in!").count()) break; if (Date.now() > end) { log(name, "never got in. Page says:", (await p.innerText("main")).replace(/\n+/g, " / ").slice(0, 250), "\n  ", await report(p)); throw Error(name + " could not join"); } await wait(500); }
      log(name, "joined.", await report(p));
      for (const end = Date.now() + 480000; Date.now() < end; await wait(120)) {
        const act = await p.evaluate(() => {
          const q = s => document.querySelector(s), send = (f, v) => { f.querySelector("input").value = v; f.requestSubmit(); };
          if (/wins!|a tie!/.test(document.body.innerText)) return "over";
          const z = q("[data-buzz]:not([disabled])"); if (z) z.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
          const t = document.querySelectorAll("button.tile:not([disabled])"); if (t.length) t[Math.floor(Math.random() * t.length)].click();
          const m = q("[data-form=mybet]"), f = q("[data-form=myfb]"), a = q("[data-form=myfa]");
          if (m) send(m, 500); if (f) send(f, 100); if (a && !/You said/.test(document.body.innerText)) send(a, "What is a test?");
        });
        if (act === "over") { done.push(name); break; }
      }
    }));
    if (done.length !== names.length) throw Error("only these saw the end: " + done); log("all saw the final result:", done.join(", "));
  }
  if (errs.length) throw Error("page errors: " + errs.join(" | ")); log("PASS"); process.exit(0);
})().catch(e => { log("FAIL", String(e).slice(0, 400)); process.exit(1); });
