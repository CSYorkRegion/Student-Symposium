// GT Side Bets: the par 3 pot with carryovers, who won each par 3, the $5 game winner, and tonight's money.
const P3 = 1, GAME = 5;   // dollars: each other player pays the winner
const PLAYERS = ["Slap Tickle", "Clark Kent", "AngyBirdies"], SHORT = ["Slap", "Clark", "Angy"];
const COURSES = [["Wisconsin Shores", [3, 6, 14, 17]], ["Neon Palms", [3, 6, 12, 17]], ["Trailing Pines", [3, 6, 9, 13, 17]], ["Caramel Coast", [3, 6, 11, 14, 17]], ["Puesta Del Sol", [3, 6, 13, 17]]];
const GROUND = "#040A06", WELL = "#14331F", INK = "#EEFAF1", GRAY = "#EEFAF1B3", MUTED = "#EEFAF18C", NEON = "#22E35A", GOLD = "#F5C63A", RED = "#FF7A6E";
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const g = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const cash = v => (v < 0 ? "−" : v > 0 ? "+" : "") + "$" + Math.abs(v);
const moneyColor = v => (v > 0 ? NEON : v < 0 ? RED : GRAY);

// The game now: who won each par 3, the pot, the money.
function game(s) {
  const holes = COURSES[s.course][1], net = [0, 0, 0], log = [];
  let pot = s.carryIn;
  s.res.forEach((r, k) => { pot++; log.push({ hole: holes[k], r, units: pot }); if (r >= 0) { for (let i = 0; i < 3; i++) net[i] += i === r ? pot * 2 * P3 : -pot * P3; pot = 0; } });
  if (s.win != null && s.win >= 0) for (let i = 0; i < 3; i++) net[i] += i === s.win ? GAME * 2 : -GAME;
  const next = s.res.length, phase = next < holes.length ? "p3" : s.win == null ? "game" : "done";
  const tonight = s.night.map((v, i) => v + net[i]);
  return { holes, net, log, pot, next, phase, units: pot + 1, hole: holes[next], tonight, n: s.games.length + 1 };
}
const snap = s => JSON.stringify({ course: s.course, res: s.res, win: s.win, carryIn: s.carryIn, night: s.night, games: s.games });
const keep = ctx => { ctx.state.undo = [...ctx.state.undo, snap(ctx.state)].slice(-10); };

widget = {
  layout: 2,
  initialState: { course: 0, res: [], win: null, carryIn: 0, night: [0, 0, 0], games: [], undo: [], armed: 0 },
  actions: {
    p3(ctx, a) { if (game(ctx.state).phase !== "p3") return; keep(ctx); ctx.state.res = [...ctx.state.res, a.p]; },
    pick(ctx, a) { if (game(ctx.state).phase === "p3") return; keep(ctx); ctx.state.win = a.p; },
    finish(ctx) {
      const s = ctx.state, G = game(s); if (G.phase !== "done") return; keep(ctx);
      s.night = G.tonight; s.games = [{ n: G.n, c: s.course, w: s.win, net: G.net, at: ctx.now }, ...s.games].slice(0, 20);
      s.carryIn = G.pot; s.res = []; s.win = null;
    },
    undo(ctx) { const s = ctx.state, u = s.undo[s.undo.length - 1]; if (!u) return; const rest = s.undo.slice(0, -1); Object.assign(s, JSON.parse(u)); s.undo = rest; },
    course(ctx) { const s = ctx.state; if (s.res.length || s.win != null) return; keep(ctx); s.course = (s.course + 1) % COURSES.length; },
    night(ctx) {
      const s = ctx.state; if (!(s.armed > ctx.now)) { s.armed = ctx.now + 15000; return; }
      keep(ctx); Object.assign(s, { night: [0, 0, 0], games: [], carryIn: 0, res: [], win: null, armed: 0 });
    },
  },
  leftOut: { small: ["course", "night"], medium: ["course", "night"] },

  render(ctx) {
    const s = ctx.state, f = ctx.family, G = game(s), W = ctx.width - 40, wide = f === "extraWide";
    const winner = s.win != null && s.win >= 0 ? s.win : null;
    // The hero: what rides on the next shot.
    const label = G.phase === "p3" ? "Hole " + G.hole + " · par 3" : G.phase === "game" ? "Game " + G.n + " winner" : "Game " + G.n;
    const value = G.phase === "p3" ? "$" + G.units * P3 : G.phase === "game" ? "$" + GAME : winner != null ? SHORT[winner] + " wins" : "Push";
    const unit = G.phase === "done" ? "" : "each";
    const sub = G.phase === "p3" ? (G.units > 1 ? "+" + (G.units - 1) + " carried" : (G.next + 1) + " of " + G.holes.length)
      : G.phase === "game" ? "Low score wins" : winner != null ? cash(G.net[winner]) + " game" : "No game $";
    const heroValue = (font) => HStack({ spacing: 6, align: "baseline" }, t(value, font, "bold", { color: GOLD, contentTransition: "numericText", accentable: true }), unit ? g(unit, 15) : null);
    const undo = at => Button({ action: "undo", hidden: !s.undo.length }, Icon("arrow-bend-up-left", { label: "Undo", font: 17, weight: "semibold", color: GRAY, width: 32, height: 32, frameAlign: at }));

    // A choice: a player, or carry / tie. Tall ones show tonight's money too.
    const choice = (i, w, h, tall) => {
      const carry = i === 3, act = G.phase === "p3" ? "p3" : "pick", p = carry ? -1 : i;
      const name = carry ? (G.phase === "p3" ? "Carry" : "Tie") : SHORT[i];
      const line = carry ? (G.phase === "p3" ? "nobody" : "push") : cash(G.tonight[i]);
      return Button({ action: act, args: { p } }, VStack({ spacing: 2, width: w, height: h, background: carry ? { color: INK, opacity: 0.08 } : WELL, cornerRadius: 10, border: { color: { color: carry ? INK : NEON, opacity: carry ? 0.25 : 0.55 }, width: 1 } },
        t(name, 15, "semibold", { color: carry ? GRAY : INK }), tall ? g(line, 13, { color: carry ? MUTED : moneyColor(G.tonight[i]) }) : null));
    };
    const grid = (w, h, tall) => { const cw = (w - 8) / 2, ch = (h - 8) / 2;
      return VStack({ spacing: 8, width: w, height: h }, HStack({ spacing: 8 }, choice(0, cw, ch, tall), choice(1, cw, ch, tall)), HStack({ spacing: 8 }, choice(2, cw, ch, tall), choice(3, cw, ch, tall))); };
    const next = (w, h) => Button({ action: "finish" }, HStack({ spacing: 6, width: w, height: h, background: NEON, cornerRadius: 12 }, Icon("arrow-right", { font: 17, weight: "semibold", color: GROUND }), t("Next game", 15, "semibold", { color: GROUND })));
    const newNight = w => Button({ action: "night" }, t(s.armed > ctx.now ? "Tap again to clear tonight" : "New night", 15, "semibold", { color: GRAY, width: w, height: 32, border: { color: { color: INK, opacity: 0.2 }, width: 1 }, cornerRadius: 12 }));
    // Tonight: each player's money so far.
    const tonight = (w, h) => HStack({ spacing: 8, width: w, height: h }, [0, 1, 2].map(i => VStack({ align: "leading", spacing: 2, maxWidth: "infinity" },
      g(SHORT[i], 13), t(cash(G.tonight[i]), 15, "bold", { color: moneyColor(G.tonight[i]), contentTransition: "numericText" }))));
    // The par 3s of the course as pin tiles: winner, carry, the next one, still to come.
    const track = (w, h) => { const n = G.holes.length, tw = (w - 6 * (n - 1)) / n;
      return HStack({ spacing: 6, width: w, height: h }, G.holes.map((hole, k) => { const r = s.res[k], done = k < s.res.length, now = k === G.next && G.phase === "p3";
        const mark = done ? (r >= 0 ? t(SHORT[r], 13, "semibold", { color: NEON }) : Icon("arrow-right", { font: 17, color: MUTED, label: "Carried" })) : now ? Icon("flag", { font: 17, style: "fill", color: GOLD, label: "Next" }) : null;
        return VStack({ spacing: 4, width: tw, height: h, background: now ? { color: GOLD, opacity: 0.14 } : { color: INK, opacity: 0.06 }, cornerRadius: 10 },
          g(String(hole), 15, { color: now ? INK : GRAY }), mark); })); };
    const courseLine = (w) => { const free = !s.res.length && s.win == null, name = COURSES[s.course][0];
      return Button({ action: "course", hidden: !free }, HStack({ spacing: 6, width: w, height: 32 }, Icon("flag", { font: 17, color: NEON }), t(name, 17, "semibold", LEFT), Icon("caret-right", { font: 17, color: GRAY, label: "Change course" }))); };
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: NEON, color: INK, lineGap: 3, padding: 4, ...FULL };

    if (f === "small") {
      const done = G.phase === "done";
      const top = HStack({ spacing: 4, height: 36, width: W },
        G.phase === "p3" ? HStack({ spacing: 4, ...LEFT }, Icon("flag", { font: 17, style: "fill", color: GOLD, label: "Hole" }), g(String(G.hole), 15)) : g(G.phase === "game" ? "Game" : "Over", 13, LEFT),
        t("$" + (G.phase === "p3" ? G.units * P3 : GAME), 28, "bold", { color: GOLD, contentTransition: "numericText", accentable: true, hidden: done }), undo("trailing"));
      if (!done) return VStack({ ...root, spacing: 6 }, top, grid(W, 74, false), Spacer({ minLength: 0 }));
      return VStack({ ...root, spacing: 6 }, top, t(winner != null ? SHORT[winner] + " wins" : "Push", 20, "bold", { color: GOLD, ...LEFT }), Spacer({ minLength: 0 }), next(W, 36));
    }
    if (f === "medium") {
      const left = VStack({ align: "leading", spacing: 2, width: 118, maxHeight: "infinity" }, t(label, 15, "semibold", { minScale: 0.87 }), heroValue(G.phase === "done" ? 20 : 34), g(sub, 15, { minScale: 0.85 }), Spacer({ minLength: 0 }), undo("leading"));
      const rw = W - 118 - 16, right = G.phase !== "done" ? grid(rw, 122, false)
        : VStack({ spacing: 8, width: rw, height: 122 }, tonight(rw, 40), Spacer({ minLength: 0 }), next(rw, 40));
      return HStack({ ...root, spacing: 16 }, left, right);
    }
    // Large and up: course, hero, the par 3 track, the choices, tonight.
    const col = (w) => [
      HStack({ spacing: 8, height: 32, width: w }, courseLine(w - 40), undo("trailing")),
      VStack({ align: "leading", spacing: 2, width: w, padding: { top: 8 } }, g(label + (G.phase === "p3" && G.units > 1 ? " · " + count(G.units - 1, "carry", "carries") : ""), 15), heroValue(34)),
      VStack({ padding: { top: 8 } }, track(w, 44)),
      VStack({ padding: { top: 8 } }, G.phase !== "done" ? grid(w, 88, false) : VStack({ spacing: 8, width: w, height: 88 }, next(w, 44), newNight(w))),
    ];
    const tonightBlock = (w) => VStack({ align: "leading", spacing: 4, width: w, padding: { top: 8 } }, HStack({ width: w }, g("Tonight", 13, LEFT), g(s.games.length ? count(s.games.length, "game") + " done" : "First game", 13)), tonight(w, 36));
    const gameRow = h => gm => HStack({ spacing: 8, height: h, maxWidth: "infinity" },
      VStack({ align: "leading", spacing: 2, maxWidth: "infinity" }, t("Game " + gm.n + " · " + (gm.w >= 0 && gm.w != null ? SHORT[gm.w] + " won" : "push"), 15, "semibold"), g(COURSES[gm.c][0], 13)),
      HStack({ spacing: 8, fixedSize: true }, gm.net.map((v, i) => t(SHORT[i][0] + " " + cash(v), 13, "semibold", { color: moneyColor(v), monospacedDigit: true }))));
    const history = (w, rowH) => s.games.length
      ? List({ id: "games", spacing: 0 }, Header({ height: 32 }, t("Games tonight", 17, "semibold", { ...LEFT, minScale: 0.8 })), s.games.map(gameRow(rowH)))
      : VStack({ align: "leading", spacing: 6, width: w, padding: { top: 12 } }, t("The rules", 17, "semibold"), g("$" + GAME + " to the game winner from each player", 15), g("$" + P3 + " a par 3: on the green, closest, sink it", 15), g("Nobody does it? It carries to the next one", 15));
    if (f === "large") return VStack({ ...root, spacing: 0 }, col(W), Spacer({ minLength: 0 }), tonightBlock(W));
    if (wide) { const cw = (W - 32) / 2;
      return HStack({ ...root, spacing: 32, align: "top" }, VStack({ spacing: 0, width: cw, maxHeight: "infinity" }, col(cw), Spacer({ minLength: 0 })),
        VStack({ spacing: 0, width: cw, maxHeight: "infinity" }, s.games.length ? [tonightBlock(cw), VStack({ padding: { top: 8 }, ...FULL }, history(cw, 48))] : [history(cw, 48), Spacer({ minLength: 0 }), tonightBlock(cw)])); }
    return VStack({ ...root, spacing: 0 }, col(W), s.games.length ? [tonightBlock(W), VStack({ padding: { top: 12 }, ...FULL }, history(W, 48))] : [history(W, 48), Spacer({ minLength: 0 }), tonightBlock(W)]);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const G = game(ctx.state); return VStack({ spacing: 0 }, Text(G.phase === "p3" ? "Par 3" : "Game", { font: 13, color: "secondary", lineLimit: 1 }), Text("$" + (G.phase === "p3" ? G.units * P3 : GAME), { font: 20, weight: "bold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const G = game(ctx.state), lead = [0, 1, 2].reduce((a, i) => (G.tonight[i] > G.tonight[a] ? i : a), 0);
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(G.phase === "p3" ? "Par 3 · hole " + G.hole : "Game " + G.n, { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(G.phase === "p3" ? "$" + G.units * P3 + " each riding" : G.phase === "game" ? "Pick the winner" : "Game over", { font: 15, lineLimit: 1 }),
        Text(G.tonight[lead] > 0 ? SHORT[lead] + " " + cash(G.tonight[lead]) + " tonight" : "All even tonight", { font: 15, color: "secondary", lineLimit: 1 })); },
    inline: ctx => { const G = game(ctx.state); return Text(G.phase === "p3" ? "Hole " + G.hole + " par 3: $" + G.units * P3 : "Game " + G.n + ": $" + GAME); },
  },
};
function count(n, one, many = one + "s") { return n + " " + (+n === 1 ? one : many); }
