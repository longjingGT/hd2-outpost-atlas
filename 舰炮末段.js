/* 舰炮弹从炮口飞至标称点高度面的条件估算。距离米，时间秒，Z 向上。
   三款战备共用，标称点应已含弹幕散布。不能把飞行时间当成呼叫延迟。 */
(function () {
  "use strict";
  const f = Math.fround;
  const G = f(9.82), V = 400, tolerance = f(0.1);
  const mul = (a, b) => f(a * b);
  const diff = (a, b, c, d) => f(mul(a, b) - mul(c, d));
  const norm = (x, y, z) => f(Math.sqrt(f(f(mul(x, x) + mul(y, y)) + mul(z, z))));

  // 瞄准阶段先在等高平面估角。该阶段的试算步与真实飞行积分不同。
  function correction(r) {
    if (!r) return 0;
    let a = f(0.5 * f(Math.asin(f(mul(G, r) / (V * V)))));
    const vy0 = mul(V, f(Math.sin(a)));
    const dt = f(f(f(f(Math.sqrt(f(mul(vy0, vy0) + 2 * G))) + vy0) / G) / 150);
    const dv = mul(G, dt);
    let low = 0, high = f(Math.PI / 4), xLow = 0, xHigh = f(V * V / G);
    for (let pass = 0; pass < 8; pass++) {
      const stepX = mul(mul(V, f(Math.cos(a))), dt);
      let v = mul(V, f(Math.sin(a))), x = 0, z = 0, oldX = 0, oldZ = 0;
      for (let n = 0; n < 400 && (z > -tolerance || v >= 0) && x < f(r + tolerance); n++) {
        oldX = x;
        oldZ = z;
        x = f(x + stepX);
        z = f(z + mul(f(v + 0.5 * dv), dt));
        v = f(v - dv);
      }
      const run = f(x - oldX), rise = f(z - oldZ);
      const height = f(oldZ + mul(f(f(r - oldX) / run), rise));
      const range = f(oldX + mul(f(-oldZ / rise), run));
      if (Math.abs(height) <= tolerance || Math.abs(f(r - range)) <= tolerance) return a;
      if (height < 0) { low = a; xLow = range; }
      else { high = a; xHigh = Math.max(r, range); }
      const weight = mul(f(f(r - xLow) / f(xHigh - xLow)), f(0.95));
      a = f(low + mul(weight, f(high - low)));
    }
    return 0;
  }

  // R 为水平距离，H 为炮口高于瞄点的高度。可选 X/Y 给出同一世界坐标系的炮口至瞄点方向。
  function solve(R, H, X = 1, Y = 0) {
    if (![R, H, X, Y].every(Number.isFinite) || R < 0 || H <= 0 || R > 2100.001 || H > 3000.001) return null;
    const xy = Math.hypot(X, Y);
    if (!xy && R) return null;
    const c = xy ? X / xy : 1, s = xy ? Y / xy : 0;
    let x = f(R * c), y = f(R * s), z = -f(H);
    const r = norm(x, y, 0), length = norm(x, y, z);
    const a = correction(r);
    x = f(x / length); y = f(y / length); z = f(z / length);
    // 近乎垂直时引擎另选参考向量，此时落点随世界方位略有变化。
    const vertical = Math.abs(Math.abs(z) - 1) < f(1e-6);
    let i = vertical ? diff(y, y, z, x) : y;
    let j = vertical ? diff(z, z, x, y) : -x;
    let k = vertical ? diff(x, x, y, z) : 0;
    const n = norm(i, j, k);
    i = f(i / n); j = f(j / n); k = f(k / n);
    const cos = f(Math.cos(a)), sin = f(Math.sin(a));
    const dot = f(f(mul(y, j) + mul(x, i)) + mul(z, k));
    function rotate(v, cross, axis) {
      return mul(V, f(f(mul(cross, sin) + mul(v, cos)) + mul(mul(axis, dot), f(1 - cos))));
    }
    const x0 = rotate(x, diff(j, z, k, y), i);
    const y0 = rotate(y, diff(k, x, i, z), j);
    const vz0 = rotate(z, diff(i, y, j, x), k);
    const vx = x0 * c + y0 * s, vy = -x0 * s + y0 * c;
    const vz = -Math.sqrt(vz0 * vz0 + 2 * G * H);
    const t = 2 * H / (-vz - vz0);
    const speed = Math.hypot(vx, vy, vz);
    // 此处 x 表示朝目标方向，y 表示其左法向 (-s, c)。位移是相对于标称点的有符号偏差。
    return {vx, vy, vz, dx: vx * t - R, dy: vy * t, t, speed,
      ux: vx / speed, uy: vy / speed, uz: vz / speed, vz0, vertical};
  }

  window.HD2Orbital = {solve};
}());
