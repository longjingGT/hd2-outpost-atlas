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

  // 原版平地复放。列为触地时刻、触地位置及跨越地表步的末速，最后一行仅用于增载。
  const air = [
    [4.99337356, 15.208328, -6.984339, 124.020790, -0.847550, -103.674896],
    [4.82671987, 9.011961, 6.988218, 136.578537, 1.081367, -109.877266],
    [4.67108069, 2.535433, -6.990847, 149.663300, -1.420094, -117.781433],
    [4.54403816, -3.911545, 6.995089, 163.432617, 1.949598, -128.732574],
    [4.44392630, -10.664363, -6.997327, 175.253311, -2.849742, -144.848770],
    [4.37247476, -17.644181, 6.996253, 178.088333, 4.627185, -172.898865],
    [4.40121471, -0.037118, -0.002773, 175.858078, 13.138956, -195.649750]
  ];
  const cityAir = [
    [5.06210399, 14.296722, -6.978047, 106.333305, -0.728687, -112.270622],
    [4.87787668, 8.373440, 6.983145, 115.482002, 0.915307, -120.874344],
    [4.70684244, 2.109862, -6.986846, 124.254982, -1.175779, -131.791504],
    [4.56693666, -4.180862, 6.991958, 131.520767, 1.553582, -145.979233],
    [4.45778057, -10.816255, -6.994975, 135.106491, -2.146739, -166.152039],
    [4.38336236, -17.743496, 6.993999, 126.166405, 3.108807, -194.784470],
    [4.40347510, -0.087750, -0.005860, 115.893349, 7.738418, -217.174667]
  ];
  function airstrike(p, opts) {
    const path = opts.city ? cityAir : air;
    return path.slice(0, opts.extraBomb ? 7 : 6).map(([t, x, y, ...v], i) =>
      shot(p, i, x, y, t - path[5][0], norm(...v), Math.hypot(...v))).sort((a, b) => a.t - b.t);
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
    const drag = 0.5 * 1.2 * Math.PI * (0.023 / 2) ** 2 * 0.3 / 0.4;
    const speed = 1050 * Math.exp(-drag * range);
    const flight = (1050 / speed - 1) / (1050 * drag);
    return {aim, dy, h, range, speed, t: i * 0.015 + flight};
  });
  function strafe(p, rand) {
    return sweep.map(({aim, dy, h, range, speed, t}, i) => {
      // 普通等轴 10 mrad 全角。把视线法平面的偏移投到地面。
      const r = Math.tan(0.005 * rand() ** 2), a = 2 * Math.PI * rand();
      const u = r * Math.cos(a), v = r * Math.sin(a), z = h - v * dy;
      const x = h * range * u / z, y = aim + v * range * range / z;
      const explosive = i === 0 || i % 4 === 3;
      return shot(p, i, x, y, t - sweep[0].t, norm(x, dy + y - aim, -h), speed, explosive);
    });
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
    return p.id === "strafe" ? strafe(p, rand) : barrage(p, rand, options);
  }
  window.HD2Strikes = {presets, sample, optionsByKey, settings, configure};
})();
