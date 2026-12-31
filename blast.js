/* 单次主爆，单位为米。传入已选接触点到爆心的三维距离。 */
(function () {
  "use strict";
  const presets = [
    {id: "eagle500", name: "飞鹰 500kg 炸弹", huge: true, inner: 10, outer: 25, query: 35, demo: 50, ap: 6, damage: 1500, durable: 1500},
    {id: "vulture", name: "秃鹫迷你核打击", huge: true, inner: 17, outer: 25, query: 45, demo: 60, ap: 10, damage: 10000, durable: 10000},
    {id: "stone", name: "石焚器", huge: true, inner: 40, outer: 40, query: 75, demo: 60, ap: 10, damage: 10000, durable: 10000},
    {id: "ultimatum", name: "最后通牒", huge: false, inner: 2, outer: 12, query: 25, demo: 40, ap: 6, damage: 2000, durable: 2000}
  ];
  const f = Math.fround;
  const valid = x => Number.isFinite(x) && x >= 0;
  const product = (x, y) => f(f(x) * f(y));

  function scale(blast, distance) {
    if (!blast || !valid(distance)) return 0;
    // 直击由调用方预先确认碰撞，并提供已按撞击速度调整的数值。
    if (blast.direct === true) return 1;
    if (!valid(blast.inner) || !valid(blast.outer) || blast.outer < blast.inner) return 0;
    const inner = f(blast.inner);
    const width = Math.max(f(0.01), f(f(blast.outer) - inner));
    const u = Math.min(1, Math.max(0, f(f(f(distance) - inner) / width)));
    return f(1 - (blast.huge ? f(u * u) : f(Math.sqrt(u))));
  }

  function hit(blast, target, distance, blocked = false) {
    const t = target || {};
    const result = {
      damage: 0, demo: 0, ap: 0, factor: 0, armorFactor: null, hpLoss: null,
      demolished: false, byDamage: false, byDemo: false, damageKnown: true,
      uncertain: false, blocked: blocked === true, reason: ""
    };
    if (!blast || !valid(distance) || ![blast.demo, blast.ap, blast.damage, blast.durable].every(valid) ||
        (blast.direct !== true && (!valid(blast.inner) || !valid(blast.outer) || blast.outer < blast.inner))) {
      return Object.assign(result, {reason: "参数待核实", uncertain: true, damageKnown: false});
    }
    if (result.blocked) {
      result.reason = "接触被遮挡";
      return result;
    }

    const factor = scale(blast, distance);
    result.factor = factor;
    if (factor <= 0) {
      result.reason = "超出主爆有效范围";
      return result;
    }
    result.ap = factor < 1 ? Math.max(2, f(blast.ap - 1)) : blast.ap;
    result.demo = Math.trunc(product(blast.demo, factor));
    const hasDemo = t.usesDemo !== false && valid(t.threshold);
    const hasHP = t.usesHealth !== false && valid(t.hp) && t.hp > 0;
    result.byDemo = hasDemo && result.demo > 0 && result.demo >= t.threshold;

    // 装甲只修正血量通路。缺资料与无血量通路分开。
    const multiplier = blast.direct === true ? t.directMultiplier : t.explosionMultiplier;
    const modifier = multiplier === undefined ? 1 : multiplier;
    const equal = blast.damage === blast.durable;
    const knownMix = equal || (valid(t.durability) && t.durability <= 1);
    if (t.usesHealth !== false) {
      if (valid(t.armor)) {
        const delta = f(result.ap - f(t.armor));
        result.armorFactor = delta >= 1 ? 1 : delta >= 0 ? f(0.65) : 0;
      }
      if (result.armorFactor === 0 || modifier === 0) {
        result.damage = 0;
      } else if (result.armorFactor === null || !valid(modifier) || !knownMix) {
        result.damageKnown = false;
      } else {
        const mix = knownMix && valid(t.durability) && t.durability <= 1 ? f(t.durability) : 0;
        const base = f(product(blast.damage, f(1 - mix)) + product(blast.durable, mix));
        result.damage = Math.floor(product(product(product(base, factor), result.armorFactor), modifier));
      }
      if (hasHP && result.damageKnown) {
        result.hpLoss = Math.min(result.damage, t.hp);
        result.byDamage = result.damage >= t.hp;
      }
    }
    result.demolished = result.byDemo || result.byDamage;
    const unknownDemo = !hasDemo && t.usesDemo !== false && result.demo > 0;
    const unknownHP = t.usesHealth !== false && (!result.damageKnown || (!hasHP && result.damage > 0));
    result.uncertain = !result.demolished && (unknownDemo || unknownHP);
    if (result.byDemo && result.byDamage) result.reason = "拆毁和伤害均达标";
    else if (result.byDemo) result.reason = "达到拆毁门槛";
    else if (result.byDamage) result.reason = "耗尽目标血量";
    else if (result.uncertain) result.reason = "目标数据不全";
    else if (result.armorFactor === 0) result.reason = hasDemo ? "未穿甲，拆毁力不足" : "穿甲不足";
    else if (hasDemo && hasHP) result.reason = "拆毁力和伤害均不足";
    else if (hasDemo) result.reason = "拆毁力不足";
    else if (hasHP) result.reason = "伤害不足";
    else result.reason = "无适用判定";
    return result;
  }

  window.HD2Blast = {presets, hit, scale};
}());
