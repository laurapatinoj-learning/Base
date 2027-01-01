const P = (light, dark) => ({ light, dark });
const GROUND = P("#0B3A9E", "#06205A"), DEEP = P("#0B3A9E", "#06205A"), INK = "#FFFFFF", SOFT = "#FFFFFFD0";
const AQUA = "#5EE6FF", DARK = "#04245E", WELL = { color: INK, opacity: 0.14 };
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const goalOf = ctx => settingsOf(ctx).number;
const currencyOf = ctx => settingsOf(ctx).option.slice(0, 3);
const AMOUNTS = { COP: [2000, 10000, 50000], MXN: [20, 50, 200], ARS: [500, 2000, 10000], CLP: [1000, 5000, 20000], PEN: [2, 10, 50], USD: [1, 5, 20], EUR: [1, 5, 20] };
const CATS = [["Comida", "fork-knife"], ["Transporte", "car"], ["Otros", "wallet"]];
const HABITS = [["Ejercicio", "barbell"], ["Lectura", "book-open"], ["Skincare", "sparkle"], ["Meditar", "leaf"]];
const MEALS = [["Desayuno", "coffee"], ["Almuerzo", "fork-knife"], ["Cena", "moon"], ["Medicina", "pill"]];
const TABS = [["agua", "drop", "Agua"], ["gastos", "coins", "Gastos"], ["habitos", "check-circle", "Hábitos"], ["tareas", "list-checks", "Tareas"], ["comidas", "fork-knife", "Comidas y medicina"], ["yo", "bed", "Sueño y ánimo"]];

const dayKey = (ms, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ms));
const dayData = (ctx, back = 0) => ctx.state.log[dayKey(ctx.now - back * 86400000, ctx.timeZone)] ?? {};
const edit = ctx => {
  const key = dayKey(ctx.now, ctx.timeZone), log = ctx.state.log;
  log[key] ??= {};
  Object.keys(log).sort().slice(0, -35).forEach(k => delete log[k]);
  return log[key];
};
const glasses = (ctx, back) => dayData(ctx, back).w ?? 0;
const spentList = (ctx, back) => dayData(ctx, back).g ?? [];
const spent = (ctx, back) => spentList(ctx, back).reduce((sum, e) => sum + e.a, 0);
const money = (ctx, n) => new Intl.NumberFormat(ctx.locale, n >= 10000000 ? { style: "currency", currency: currencyOf(ctx), notation: "compact", maximumFractionDigits: 1 } : { style: "currency", currency: currencyOf(ctx), maximumFractionDigits: 0 }).format(n);
const short = (ctx, n) => new Intl.NumberFormat(ctx.locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);
const tasksOf = ctx => [...new Set(String(settingsOf(ctx).text).split(",").map(s => s.trim()).filter(Boolean))].slice(0, 4);

const t = (s, font = 15, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });

// El vaso: el nivel del agua es la parte de la meta que ya va.
const glass = (ctx, w, h) => {
  const p = Math.min(1, glasses(ctx) / goalOf(ctx)), y = 1 - p * 0.9, x = 0.16 * y;
  return ZStack({ width: w, height: h, label: "Vaso con " + glasses(ctx) + " de " + goalOf(ctx) },
    Path({ d: [["M", 0, 0], ["L", 1, 0], ["L", 0.84, 1], ["L", 0.16, 1], ["Z"]], fill: WELL, width: w, height: h }),
    p > 0 ? Path({ d: [["M", x, y], ["C", 0.35, y - 0.06, 0.65, y + 0.06, 1 - x, y], ["L", 0.84, 1], ["L", 0.16, 1], ["Z"]], fill: AQUA, width: w, height: h, accentable: true }) : null,
    Path({ d: [["M", 0, 0], ["L", 0.16, 1], ["L", 0.84, 1], ["L", 1, 0]], stroke: INK, lineWidth: 2.5, lineCap: "round", width: w, height: h }));
};

const addButton = (w, h = 40) => Button({ action: "add" }, HStack({ spacing: 6, width: w, height: h, background: AQUA, clip: "capsule" },
  Icon("plus", { font: 17, weight: "bold", color: DARK }), t("Vaso", 15, "bold", { color: DARK, padding: { trailing: 4 } })));
const undoButton = (ctx, w = 32) => Button({ action: "undo", hidden: glasses(ctx) === 0 },
  Icon("arrow-bend-up-left", { label: "Deshacer vaso", font: 17, color: INK, width: w, height: 32, background: WELL, clip: "capsule" }));
const count = (ctx, font) => t(glasses(ctx) + " de " + goalOf(ctx), font, "bold", { contentTransition: "numericText", minScale: 0.7 });
const waterLine = ctx => glasses(ctx) >= goalOf(ctx) ? "¡Meta lista!" : "Vasos de agua";

const hero = (ctx, w, h) => HStack({ spacing: 14, height: h, maxWidth: "infinity" },
  glass(ctx, w, h),
  VStack({ align: "leading", spacing: 2, ...LEFT }, t(waterLine(ctx), 15, "regular", { color: SOFT }), count(ctx, 34)),
  VStack({ spacing: 8, width: 92 }, addButton(92), undoButton(ctx, 92)));

const tabs = ctx => {
  const view = viewOf(ctx);
  return HStack({ spacing: 6, maxWidth: "infinity" }, TABS.map(([id, icon, name]) =>
    Button({ action: "view", args: { id } }, Icon(icon, { label: view === id ? name + ", abierta" : name, font: 17, weight: "semibold", style: view === id ? "fill" : "bold", color: view === id ? DARK : INK, maxWidth: "infinity", height: 32, background: view === id ? INK : WELL, cornerRadius: 10 }))));
};
const viewOf = ctx => ctx.state.view[ctx.family] ?? "agua";

// Casillas de 2 en 2: hábitos, tareas, comidas y medicina.
const ticked = (ctx, kind, name) => kind === "t" ? !!ctx.state.tasks[name] : !!dayData(ctx).d?.[kind + name];
const tile = (ctx, kind, name, icon, h) => {
  const on = ticked(ctx, kind, name);
  return Button({ action: "tick", args: { kind, name } }, HStack({ spacing: 8, height: h, maxWidth: "infinity", padding: { horizontal: 10 }, background: on ? AQUA : WELL, cornerRadius: 12, label: on ? "hecho" : "pendiente" },
    Icon(on ? "check-circle" : icon ?? "circle", { font: 20, style: on ? "fill" : "bold", color: on ? DARK : INK }),
    t(name, 15, "semibold", { color: on ? DARK : INK, maxWidth: "infinity", frameAlign: "leading" })));
};
const ticks = (ctx, kind, items, title, big) => {
  const h = big ? 52 : 36;
  const rows = [0, 2].filter(i => i < items.length).map(i => HStack({ spacing: 8 }, items.slice(i, i + 2).map(([name, icon]) => tile(ctx, kind, name, icon, h)), items.length === i + 1 ? Spacer({ minLength: 0 }) : null));
  const done = items.filter(([name]) => ticked(ctx, kind, name)).length;
  return VStack({ align: "leading", spacing: 8, maxWidth: "infinity" },
    big ? t(title + ": " + done + " de " + items.length, 15, "semibold", { color: SOFT }) : null, rows);
};

const spendButton = (ctx, a, cat, w, h) => Button({ action: "spend", args: { a, cat } },
  t("+" + short(ctx, a), 13, "semibold", { width: w, height: h, background: WELL, cornerRadius: 10, label: "Sumar " + money(ctx, a) + " en " + CATS[cat][0] }));
const spendPanel = (ctx, big) => {
  const list = AMOUNTS[currencyOf(ctx)];
  const head = HStack({ spacing: 8, height: 32 },
    t("Gastos hoy", 15, "regular", { color: SOFT }),
    t(money(ctx, spent(ctx)), 20, "bold", { privacy: true, contentTransition: "numericText", minScale: 0.65, ...LEFT }),
    Button({ action: "unspend", hidden: spentList(ctx).length === 0 }, Icon("arrow-bend-up-left", { label: "Deshacer gasto", font: 17, color: INK, width: 44, height: 32, background: WELL, clip: "capsule" })));
  const rows = big
    ? CATS.map(([name, icon], c) => HStack({ spacing: 6, height: 34 },
        HStack({ spacing: 6, ...LEFT }, Icon(icon, { font: 17, color: AQUA }), t(name, 13, "semibold")),
        list.map(a => spendButton(ctx, a, c, 60, 34))))
    : HStack({ spacing: 8 }, list.map(a => spendButton(ctx, a, 2, 95, 36)));
  return VStack({ spacing: big ? 8 : 12, maxWidth: "infinity" }, head, rows);
};

const MOODS = [["smiley-sad", "Mal"], ["smiley-meh", "Normal"], ["smiley", "Bien"]];
const step = (icon, label, by, h) => Button({ action: "sleep", args: { by } }, Icon(icon, { label, font: 17, weight: "bold", color: INK, width: 48, height: h, background: WELL, clip: "capsule" }));
const mePanel = (ctx, big) => {
  const d = dayData(ctx), h = big ? 40 : 32;
  return VStack({ spacing: big ? 16 : 10, maxWidth: "infinity" },
    HStack({ spacing: 8, height: h },
      t("Sueño", 15, "regular", { color: SOFT }),
      t(d.s == null ? "–" : d.s.toLocaleString(ctx.locale) + " h", 20, "bold", { privacy: true, ...LEFT }),
      step("minus", "Menos sueño", -0.5, h), step("plus", "Más sueño", 0.5, h)),
    big ? t("¿Cómo te sientes hoy?", 15, "semibold", LEFT) : null,
    HStack({ spacing: 8 }, MOODS.map(([icon, name], i) => {
      const on = d.m === i;
      return Button({ action: "mood", args: { i } }, HStack({ spacing: 6, maxWidth: "infinity", height: big ? 48 : 32, background: on ? AQUA : WELL, cornerRadius: 10, privacy: true },
        Icon(icon, { font: 20, style: on ? "fill" : "bold", color: on ? DARK : INK }), t(name, 13, "semibold", { color: on ? DARK : INK })));
    })));
};

const week = (ctx, h) => HStack({ spacing: 0, maxWidth: "infinity" }, [6, 5, 4, 3, 2, 1, 0].map(back => {
  const n = glasses(ctx, back), name = new Intl.DateTimeFormat(ctx.locale, { weekday: "narrow", timeZone: ctx.timeZone }).format(new Date(ctx.now - back * 86400000));
  return VStack({ spacing: 6, maxWidth: "infinity" },
    ZStack({ align: "bottom", width: 18, height: h, clip: "capsule", label: n + " vasos" }, Rectangle({ fill: WELL }), Rectangle({ fill: AQUA, width: 18, height: h * Math.min(1, n / goalOf(ctx)) })),
    t(name, 13, back === 0 ? "bold" : "regular", { color: back === 0 ? INK : SOFT }));
}));

// Sin días anteriores no hay semana que mostrar: la meta, gota por gota.
const drops = ctx => {
  const goal = goalOf(ctx), rows = [];
  const columns = goal > 8 ? 8 : 4;
  for (let i = 0; i < goal; i += columns) rows.push(HStack({ spacing: 0, maxWidth: "infinity" }, Array.from({ length: columns }, (_, k) => i + k).map(n =>
    Icon("drop", { font: goal > 8 ? 28 : 38, style: n < glasses(ctx) ? "fill" : "bold", color: n < glasses(ctx) ? AQUA : INK, maxWidth: "infinity", hidden: n >= goal }))));
  return VStack({ align: "leading", spacing: 14, maxWidth: "infinity" },
    t(glasses(ctx) >= goal ? "Completaste la meta de hoy" : "Te faltan " + (goal - glasses(ctx)) + " para la meta", 15, "semibold", { color: SOFT }), rows,
    t("Tu semana aparece desde mañana", 13, "regular", { color: SOFT }));
};
const hasHistory = ctx => [1, 2, 3, 4, 5, 6].some(back => glasses(ctx, back) > 0);
const waterPanel = (ctx, big) => big
  ? hasHistory(ctx) ? VStack({ align: "leading", spacing: 12, maxWidth: "infinity" }, t("Tu semana de agua", 15, "semibold", { color: SOFT }), week(ctx, 126)) : drops(ctx)
  : HStack({ spacing: 14, height: 80, maxWidth: "infinity" }, glass(ctx, 56, 76),
      VStack({ align: "leading", spacing: 2, ...LEFT }, t(waterLine(ctx), 15, "regular", { color: SOFT }), count(ctx, 28)),
      VStack({ spacing: 8, width: 96 }, addButton(96), undoButton(ctx, 96)));

const panel = (ctx, big) => {
  const v = viewOf(ctx), tasks = tasksOf(ctx);
  if (v === "gastos") return spendPanel(ctx, big);
  if (v === "habitos") return ticks(ctx, "h", HABITS, "Hábitos", big);
  if (v === "comidas") return ticks(ctx, "c", MEALS, "Comidas y medicina", big);
  if (v === "yo") return mePanel(ctx, big);
  if (v === "tareas") return tasks.length ? ticks(ctx, "t", tasks.map(n => [n]), "Pendientes", big)
    : VStack({ spacing: 6, ...FULL }, Icon("list-checks", { font: 28, color: AQUA }), t("Tus tareas van en Editar widget", 15, "semibold"));
  return waterPanel(ctx, big);
};

const spendWeek = ctx => {
  const total = [0, 1, 2, 3, 4, 5, 6].reduce((s, back) => s + spent(ctx, back), 0);
  return VStack({ align: "leading", spacing: 10, maxWidth: "infinity" },
    HStack({ spacing: 8 }, t("Gastos en 7 días", 15, "regular", { color: SOFT, ...LEFT }), t(money(ctx, total), 20, "bold", { privacy: true, minScale: 0.65 })),
    CATS.map(([name, icon], c) => {
      const sum = [0, 1, 2, 3, 4, 5, 6].reduce((s, back) => s + spentList(ctx, back).filter(e => e.c === c).reduce((a, e) => a + e.a, 0), 0);
      return HStack({ spacing: 8 }, Icon(icon, { font: 17, color: AQUA }), t(name, 15, "regular", LEFT), t(money(ctx, sum), 15, "semibold", { privacy: true, monospacedDigit: true }));
    }));
};

widget = {
  layout: 2,
  initialState: { log: {}, tasks: {}, view: {} },
  refreshMinutes: 720,
  settings: {
    number: { title: "Meta de vasos", type: "number", min: 1, max: 16, step: 1, default: 8 },
    text: { title: "Tareas (con comas)", type: "text", default: "" },
    option: { title: "Moneda", type: "list", choices: ["COP", "MXN", "ARS", "CLP", "PEN", "USD", "EUR"], default: "COP" },
  },
  timeline(ctx) { const d = new Date(ctx.now); return [1, 2, 3].map(i => ({ at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime() + 1000, state: {} })); },
  actions: {
    add(ctx) { const d = edit(ctx); d.w = Math.min(99, (d.w ?? 0) + 1); },
    undo(ctx) { const d = edit(ctx); if (d.w > 0) d.w -= 1; },
    view(ctx, args) { ctx.state.view[ctx.family] = args.id; },
    spend(ctx, args) { const d = edit(ctx); d.g = [...(d.g ?? []), { a: args.a, c: args.cat }].slice(-40); },
    unspend(ctx) { const d = edit(ctx); d.g = (d.g ?? []).slice(0, -1); },
    tick(ctx, args) {
      if (args.kind === "t") { ctx.state.tasks[args.name] = !ctx.state.tasks[args.name]; return; }
      const d = edit(ctx), key = args.kind + args.name;
      d.d = { ...d.d, [key]: !d.d?.[key] };
    },
    sleep(ctx, args) { const d = edit(ctx); d.s = d.s == null ? 7 : Math.max(0, Math.min(16, d.s + args.by)); },
    mood(ctx, args) { const d = edit(ctx); d.m = d.m === args.i ? null : args.i; },
  },
  leftOut: { small: ["view", "tick", "spend", "unspend", "sleep", "mood"] },
  render(ctx) {
    const f = ctx.family, root = { containerBackground: { linear: [GROUND, DEEP] }, design: "rounded", tint: AQUA, color: INK, padding: 4, ...FULL };
    if (f === "small") return VStack({ ...root, spacing: 0 },
      HStack({ spacing: 10, maxWidth: "infinity" }, glass(ctx, 34, 48), t(glasses(ctx), 34, "bold", { contentTransition: "numericText", ...LEFT })),
      t("de " + goalOf(ctx) + " vasos", 15, "regular", { color: SOFT, padding: { top: 4 }, ...LEFT }),
      Spacer({ minLength: 8 }),
      HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 } }, undoButton(ctx, 32), addButton(90)));
    if (f === "medium") return VStack({ ...root, spacing: 8 }, tabs(ctx), ZStack({ height: 82, maxWidth: "infinity" }, panel(ctx, false)));
    const left = [hero(ctx, 66, 88)];
    const right = [tabs(ctx), ZStack({ align: "top", height: 178, maxWidth: "infinity" }, panel(ctx, true))];
    if (f === "large") return VStack({ ...root, spacing: 10 }, left, right);
    if (f === "extraLarge") return VStack({ ...root, spacing: 10 }, left, right, Spacer({ minLength: 8 }), spendWeek(ctx));
    return HStack({ ...root, spacing: 32, align: "top" },
      VStack({ spacing: 16, maxWidth: "infinity" }, left, Spacer({ minLength: 8 }), spendWeek(ctx)),
      VStack({ spacing: 12, maxWidth: "infinity" }, right, Spacer({ minLength: 0 })));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: Math.min(glasses(ctx), goalOf(ctx)), max: goalOf(ctx), valueLabel: String(glasses(ctx)), label: "Agua", style: "circularCapacity" }),
    rectangular: ctx => VStack({ align: "leading", spacing: 3, ...LEFT },
      HStack({ spacing: 4 }, Icon("drop", { font: 14, style: "fill" }), Text("Agua", { font: 15, weight: "semibold" })),
      Text(glasses(ctx) + " de " + goalOf(ctx) + " vasos", { font: 15, lineLimit: 1 }),
      Progress({ value: Math.min(glasses(ctx), goalOf(ctx)), total: goalOf(ctx) })),
    inline: ctx => Text("Agua: " + glasses(ctx) + " de " + goalOf(ctx)),
  },
  control: ctx => ({ title: "Sumar vaso", value: glasses(ctx) + " de " + goalOf(ctx), icon: "drop", action: "add" }),
};
