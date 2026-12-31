/* Build 27243501，局部坐标米、时间秒。平地案例和条件限制见《模拟说明》。 */
(function () {
  "use strict";
  const f = Math.fround;
  const blank = {inner: 0, outer: 0, query: 0, damage: 0, durable: 0, ap: 0, demo: 0, huge: false};
  const shell = {inner: 4, outer: 12, query: 18, damage: 1500, durable: 1500, ap: 6, demo: 50, huge: false,
    direct: {ap: [8, 7, 6, 6], damage: 4000, durable: 4000, demo: 50, reference: 400},
    period: 1.5, gap: 3, upgrades: ["extraSalvo", "tightSpread", "bigger", "shrapnel"]};
  const presets = [
    {id: "eagle", name: "飞鹰空袭", inner: 5, outer: 10, query: 14, demo: 40, ap: 5, damage: 800, durable: 800, huge: false,
      direct: {ap: [7, 7, 7, 7], damage: 1500, durable: 1500, demo: 40, reference: 500},
      upgrades: ["extraBomb"], count: 6, fixed: true,
      note: "基础 6 枚交错投放。增载后第 7 枚瞄向信标附近。城区投弹模式只切换进场和投弹时序，单枚威力相同。"},
    {id: "strafe", name: "飞鹰机枪扫射", inner: 2.5, outer: 5, query: 6.5, demo: 30, ap: 3, damage: 350, durable: 350, huge: false,
      direct: {ap: [5, 5, 4, 0], damage: 350, durable: 200, demo: 30, reference: 1050},
      upgrades: [], count: 100, estimated: true,
      note: "按 1.5 秒和标称射速估算 100 发，满匣弹序下 26 发带主爆。瞄线已复放，实际出弹数、散布和碰撞未实测。"},
    {...shell, id: "380", name: "轨道 380 毫米高爆弹幕", width: 36, count: 15,
      note: "基础散布沿地图双轴各 ±36 米。舰位影响入射和截获，散布角按图页朝向独立设置。"},
    {...shell, id: "120", name: "轨道 120 毫米高爆弹幕", width: 27, count: 15, inner: 3.3, outer: 10, query: 11,
      damage: 1200, durable: 1200, ap: 5, period: 0.75, gap: 2,
      direct: {ap: [7, 7, 6, 6], damage: 3500, durable: 3500, demo: 50, reference: 400},
      note: "基础散布沿地图双轴各 ±27 米。舰位影响入射和截获，散布角按图页朝向独立设置。"},
    {...shell, id: "walking", name: "轨道游走弹幕", width: 25, count: 15, advance: 3, upgrades: ["extraSalvo", "bigger", "shrapnel"],
      note: "中心沿设定方向每秒推进 3 米。散布半宽 25 米，满升级时仍为 25 米。"}
  ];
  const optionsByKey = {extraBomb: "额外一枚", extraSalvo: "额外一轮", tightSpread: "散布 ×0.85", bigger: "双圈 ×1.1", shrapnel: "内圈 ×1.5"};
  if (window.HD2Vulture) presets.push(...window.HD2Vulture.presets);
  const byId = new Map(presets.map(p => [p.id, p]));
  // 原版表是基值。只对当前弹种允许的升级逐项计算，重复切换不叠乘。
  function settings(full = true) {
    return Object.fromEntries(Object.keys(optionsByKey).map(k => [k, full]));
  }
  function configure(preset, opts = {}) {
    const b = byId.get(String(preset?.id ?? preset));
    if (!b?.width) return b;
    const multiply = opts.bigger ? f(1.1) : 1;
    const inner = f(f(f(b.inner) * multiply) * (opts.shrapnel ? 1.5 : 1));
    const outer = f(f(b.outer) * multiply);
    const spread = f(f(opts.tightSpread && b.upgrades.includes("tightSpread") ? 0.85 : 1) * b.width);
    return {...b, inner, outer, spread, count: opts.extraSalvo ? 18 : 15};
  }
  const norm = (x, y, z) => {
    const n = Math.hypot(x, y, z);
    return [x / n, y / n, z / n];
  };
  // 32 位输入带符号扩到 64 位。高 32 位按单精度转为单位区间数。
  function generator(seed) {
    let s = BigInt(seed | 0);
    return function () {
      s = BigInt.asUintN(64, s * 6364136223846793005n + 1442695040888963407n);
      return f(Number(s >> 32n)) * 2 ** -32;
    };
  }
  function shot(p, i, x, y, t, dir, speed, explosive = true) {
    const r = Math.min(1, speed / p.direct.reference);
    return {x, y, z: 0, t, shot: i + 1, explosive, blast: explosive ? p : blank,
      direct: p.direct, dir, speed, speedFactor: 0.25 + 0.75 * r * r};
  }

  // 用原程序复放的离架位置和速度计算普通区及城区的飞行，按平地穿越顺序排列。
  function airstrike(p, opts) {
    const launch = opts.city ? window.HD2EagleLaunch.cityAir : window.HD2EagleLaunch.air;
    const out = launch.slice(0, opts.extraBomb ? 7 : 6).map(({p:origin, v, t}, i) => {
      const tr = window.HD2Air.fly("eagle", origin, v, opts.band);
      return {...shot(p, i, tr.x, tr.y, t + tr.flightTime, tr.dir, tr.speed), ...tr};
    }).sort((a,b) => a.t - b.t);
    const t0 = out[0].t;
    for (const q of out) q.t -= t0;
    return out;
  }

  // 扫射只取得了飞行及瞄准线。以下将标称节奏、枪口对准和普通散布组合成条件模型。
  // 每隔十个更新步采样飞机纵坐标与高度，步间插值。末段取实际第 90 步。
  const course = [
    [-598.9000, 476.9792], [-560.0717, 445.4774], [-521.2416, 413.9779],
    [-482.3934, 382.5006], [-443.5029, 351.0756], [-404.5340, 319.7479],
    [-365.4308, 288.5881], [-326.0954, 257.7223], [-286.3343, 227.4075],
    [-245.8340, 198.0900]
  ];
  const sweep = Array.from({length: 100}, (_, i) => {
    const step = i * 0.9, n = Math.floor(step / 10), w = step / 10 - n;
    const plane = course[n].map((v, k) => v + (course[n + 1][k] - v) * w);
    // 第一个射击步使用前一轮保存的信标中心。后续沿平滑瞄线前进。
    const aim = step < 1 ? step * (2 / 3) : (step - 5 + 5 * (5 / 6) ** (step - 1)) * (2 / 3);
    const dy = aim - plane[0], h = plane[1], range = Math.hypot(dy, h);
    return {aim, dy, h, range, t: i * 0.015};
  });
  function strafe(p, rand, opts) {
    const out = sweep.map(({aim, dy, h, range, t}, i) => {
      const r = Math.tan(0.005 * rand() ** 2), a = 2 * Math.PI * rand();
      const u = r * Math.cos(a), v = r * Math.sin(a);
      // 取原瞄线及其垂直平面的角散布，离开枪口后按弹体重力、质量和空气阻力逐步积分。
      const dir = norm(range * u, dy + v * h, -h + v * dy);
      const tr = window.HD2Air.fly("strafe", [0, aim - dy, h], dir.map(n => f(n * 1050)), opts.band);
      const explosive = i === 0 || i % 4 === 3;
      return {...shot(p, i, tr.x, tr.y, t + tr.flightTime, tr.dir, tr.speed, explosive), ...tr};
    }).sort((a,b) => a.t - b.t);
    const t0 = out[0].t;
    for (const q of out) q.t -= t0;
    return out;
  }

  // 同轮发射与齐射间隔分别倒计时，跨轮准备步本身不发射。
  const clocks = new Map();
  function schedule(p, dt, delay, salvos) {
    const id = [p.id, dt, delay, salvos].join("/");
    if (clocks.has(id)) return clocks.get(id);
    const frames = [];
    let t = delay, active = !delay, cy = 0, n = 0;
    const delta = f((p.advance || 0) * dt);
    for (let frame = 1; n < 3 * salvos; frame++) {
      cy = f(cy + delta);
      t = f(t - dt);
      if (t > 0) continue;
      if (!active) {active = true; t = 0; continue;}
      frames.push({cy, frame});
      n++;
      active = n % 3 !== 0;
      t = active ? p.period : p.gap;
    }
    if (clocks.size >= 64) clocks.clear();
    clocks.set(id, frames);
    return frames;
  }
  function barrage(p, rand, opts) {
    const width = p.spread;
    const roll = -(opts.patternDeg || 0) * Math.PI / 180;
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const angle = Number.isFinite(opts.angle) ? opts.angle : 0;
    const c = Math.cos(angle), s = Math.sin(angle);
    const delay = Number.isFinite(opts.startDelay) ? f(Math.min(60, Math.max(0, opts.startDelay))) : 0;
    const dt = f(Number.isFinite(opts.dt) && opts.dt >= 1 / 2000 && opts.dt <= 1 ? opts.dt : 1 / 60);
    const frames = schedule(p, dt, delay, opts.extraSalvo ? 6 : 5);
    const offset = () => f(f(f(2 * rand()) - 1) * width);
    return frames.map(({cy, frame}, i) => {
      if (i % 3 === 0 && (i > 0 || delay)) {rand(); rand(); rand();}
      rand(); rand();
      const dx = offset(), dy = offset();
      // 旋转表示世界散布轴相对图页的投影。保留相同种子与独立的游走中心。
      const a = cr * dx - sr * dy, b = sr * dx + cr * dy;
      rand();
      // 玩家转向只改变推进方向。散布仍与地图轴对齐，故先逆旋转。
      const x = c * a + s * b, y = f(cy + c * b - s * a);
      const hit = shot(p, i, x, y, (frame - frames[0].frame) * dt, [0, 0, -1], 400);
      hit.salvo = 1 + Math.floor(i / 3);
      hit.frame = frame;
      hit.centerY = cy;
      return hit;
    });
  }

  function sample(preset, seed = 1, options = {}) {
    const p = configure(preset, options);
    if (!p) return [];
    if (p.vulture) return window.HD2Vulture.sample(p, seed, options);
    if (p.id === "eagle") return airstrike(p, options);
    const rand = generator(seed);
    return p.id === "strafe" ? strafe(p, rand, options) : barrage(p, rand, options);
  }
  window.HD2Strikes = {presets, sample, optionsByKey, settings, configure};
})();
