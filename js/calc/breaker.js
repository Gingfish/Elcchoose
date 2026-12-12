/** 断路器整定校验纯函数。 */

/**
 * 校验断路器负荷适配性与短路电流落入的瞬时脱扣区间。
 * 输入单位：loadCurrent A、ratedCurrent A、shortCircuitCurrent kA；输出电流单位为 A。
 * 依据：GB/T 16895.15-2002 中 Ib ≤ In ≤ Iz 的选择原则；GB/T 10963.1-2020 第8.6条
 *      过电流脱扣特性（脱扣倍数由 data/breaker_curve.json 提供）。
 * @param {object} params - 参数
 * @param {number} params.loadCurrent - 计算负荷电流 A
 * @param {number} params.ratedCurrent - 断路器额定电流 A
 * @param {number} [params.correctionFactor] - 环境/敷设修正系数（无量纲，默认 1 表示不修正）
 * @param {number} [params.shortCircuitCurrent] - 预期短路电流 kA
 * @param {{min_multiple: number, max_multiple: number}} params.curve - 脱扣曲线倍数
 * @returns {{correctedRating: number, loadingRate: number, magneticMin: number, magneticMax: number, loadOk: boolean, tripZone: 'below' | 'uncertain' | 'above'}}
 */
export function checkBreaker({ loadCurrent, ratedCurrent, correctionFactor = 1, shortCircuitCurrent = 0, curve }) {
  if (![loadCurrent, ratedCurrent, correctionFactor, shortCircuitCurrent].every(Number.isFinite)) {
    throw new TypeError('输入必须为有限数值');
  }
  if (loadCurrent < 0 || ratedCurrent <= 0 || correctionFactor <= 0 || shortCircuitCurrent < 0) {
    throw new RangeError('电流需 ≥ 0，额定电流与修正系数需 > 0');
  }
  if (!curve || !Number.isFinite(curve.min_multiple) || !Number.isFinite(curve.max_multiple)) {
    throw new TypeError('缺少脱扣曲线倍数');
  }

  const correctedRating = ratedCurrent * correctionFactor;
  const magneticMin = ratedCurrent * curve.min_multiple;
  const magneticMax = ratedCurrent * curve.max_multiple;
  const faultA = shortCircuitCurrent * 1000;
  const tripZone = faultA < magneticMin ? 'below' : faultA > magneticMax ? 'above' : 'uncertain';

  return {
    correctedRating,
    loadingRate: correctedRating === 0 ? Infinity : loadCurrent / correctedRating,
    magneticMin,
    magneticMax,
    loadOk: correctedRating >= loadCurrent,
    tripZone,
  };
}

/**
 * 将脱扣区间码转换为中文说明（仅 UI 文案，不参与计算）。
 * @param {'below' | 'uncertain' | 'above'} zone - 区间码
 * @returns {string}
 */
export function describeTripZone(zone) {
  return {
    below: '低于瞬时脱扣下限，不保证瞬时动作',
    uncertain: '位于瞬时脱扣区间内，动作值不保证',
    above: '高于瞬时脱扣上限，保证瞬时动作',
  }[zone] ?? '未知';
}
