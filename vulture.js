/* 两款秃鹫预留配置。平地、完好机体、60 步/秒；X 向右，Y 沿航向，单位米。 */
(function () {
  "use strict";
  const f = Math.fround;
  const strike = {vulture: true, upgrades: [], damage: 1500, durable: 1500, ap: 6, demo: 50,
    direct: {damage: 2000, durable: 2000, ap: [7, 7, 7, 7], demo: 50}};
  const presets = [
    {...strike, id: "vulture200", name: "秃鹫 200KG 轰炸", count: 25, huge: false,
      inner: 5.3, outer: 16, query: 20, impactBlast: null, delay: 0,
      note: "预留配置。沿投掷方向投下 25 枚，每枚撞击时触发一次普通爆炸。平地复算，未确认玩家开放。"},
    {...strike, id: "vulture500", name: "秃鹫 500KG 地毯轰炸", count: 6, huge: true,
      inner: 10, outer: 25, query: 35, delay: 0.8,
      impactBlast: {huge: false, inner: 1, outer: 3, query: 6, damage: 100, durable: 100, ap: 3, demo: 40},
      note: "预留配置。沿投掷方向投下 6 枚，每枚先撞击小爆，约 0.8 秒后巨型主爆。假定引信期间爆心不动。"}
  ];
  const byId = new Map(presets.map(p => [p.id, p]));
  const step = f(1 / 60), gravity = f(9.82);
  const drag = f(0.00014726216613780707);
  // 基准进场的投放参考点及求解器输出。全部弹共用参考点，逐弹重算发射方向和速度。
  const forward0 = -875.1875610351562, across0 = -0.00007665777229703963, up0 = 469.60394287109375;
  const baseSpeed = 98.21540832519531, baseTime = 10.29598331451416;
  const headingSin = f(-across0 / -forward0);

  function randomStream(seed) {
    let state = BigInt(seed >>> 0);
    function next() {
      state = BigInt.asUintN(64, state * 6364136223846793005n + 1442695040888963407n);
      return f(Number(state >> 32n)) * 2 ** -32;
    }
    next(); // 进场时已经用过一个值。
    return next;
  }
  function offsets(p) {
    const large = p.id === "vulture500";
    const radix = large ? 2 : 3;
    return Array.from({length: p.count}, (_, i) => {
      let rev = 0, factor = 1;
      for (let k = i; k > 0; k = Math.floor(k / radix)) {
        factor = f(factor / radix);
        rev = f(rev + f((k % radix) * factor));
      }
      const fraction = f(i / (p.count - 1));
      return {
        along: f(150 * f(fraction - 0.5)), across: f(f(rev - 0.5) * (large ? 5 : 30)),
        jitterA: large ? 1 : 2, jitterB: large ? 1 : 5,
        divisor: f(baseTime + f(f(1 - fraction) - fraction))
      };
    });
  }
  const layouts = new Map(presets.map(p => [p.id, offsets(p)]));

  // 沿用原机体投掷方向为 +X 的复放，以单精度积分到首次穿过地面，再将结果整体旋到 +Y。
  function touch(p, i, aimA, aimB, divisor, adjusted) {
    let a = forward0, b = across0, z = up0;
    const da = f(f(aimA - f(headingSin * aimB)) - a);
    const db = f(f(aimB + f(headingSin * aimA)) - b);
    const length = f(Math.sqrt(f(f(da * da) + f(db * db))));
    const releaseSpeed = f(baseSpeed + f(aimA / divisor));
    let va = f(f(da / length) * releaseSpeed), vb = f(f(db / length) * releaseSpeed), vz = 0;
    for (let j = 0; j < 900; j++) {
      const vv = f(f(f(va * va) + f(vb * vb)) + f(vz * vz));
      const v = f(Math.sqrt(vv)), force = f(f(vv * drag) / 0.5);
      const aa = f(f(-f(va / v) * force) * step);
      const ab = f(f(-f(vb / v) * force) * step);
      const az = f(f(f(-f(vz / v) * force) - gravity) * step);
      const nextA = f(a + f(f(va + 0.5 * aa) * step));
      const nextB = f(b + f(f(vb + 0.5 * ab) * step));
      const nextZ = f(z + f(f(vz + 0.5 * az) * step));
      va = f(va + aa);
      vb = f(vb + ab);
      vz = f(vz + az);
      if (nextZ <= 0) {
        const sub = z / (z - nextZ), flightTime = (j + sub) / 60;
        const speed = Math.hypot(va, vb, vz);
        // 常规直击取各弹离架速度为参照，可超过 1。保留逐步单精度运算。
        const v2 = f(f(f(va * va) + f(vb * vb)) + f(vz * vz));
        const ratio = f(f(Math.sqrt(v2)) / releaseSpeed);
        const squared = f(ratio * ratio);
        const conditionalSpeedFactor = f(squared + f(f(1 - squared) * 0.25));
        return {
          shot: i + 1, x: -(b + (nextB - b) * sub), y: a + (nextA - a) * sub, z: 0,
          aimX: -aimB, aimY: aimA, dir: [-vb / speed, va / speed, vz / speed],
          t: (78 + i) / 60 + flightTime, flightTime, releaseSpeed, speed,
          direct: p.direct, speedFactor: adjusted ? conditionalSpeedFactor : 1, conditionalSpeedFactor,
          explosive: true, blast: p, impactBlast: p.impactBlast, delay: p.delay
        };
      }
      a = nextA;
      b = nextB;
      z = nextZ;
    }
    throw new RangeError("投射超出平地复算窗口");
  }
  function sample(preset, seed = 1, options = {}) {
    const p = byId.get(preset?.id ?? preset);
    if (!p) return [];
    const random = randomStream(seed);
    const jitter = span => f(f(random() * (2 * span)) - span);
    const rows = layouts.get(p.id).map((loc, i) => {
      const along = f(f(jitter(loc.jitterA) + 95) + loc.along);
      const across = f(jitter(loc.jitterB) + loc.across);
      return touch(p, i, along, across, loc.divisor, options.speedAdjusted !== false);
    });
    rows.sort((a, b) => a.t - b.t);
    const start = rows[0].t;
    for (const row of rows) row.t -= start;
    return rows;
  }
  window.HD2Vulture = {presets, sample};
})();
