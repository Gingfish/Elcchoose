/** 变压器容量估算纯函数。 */

/**
 * 变压器容量估算。
 * 公式：S = P × Kd / cosφ，向上取最近标准容量。
 * 依据：12SDX101-2 图集 负荷计算章节；标准容量序列由 data/transformer_sizes.json 提供。
 * @param {number} pKw - 有功负荷 kW
 * @param {number} kd - 需用系数 0~1（无量纲，取自数据文件）
 * @param {number} cosPhi - 功率因数 0~1（无量纲，取自数据文件）
 * @param {number[]} stdSizes - 标准容量序列 kVA
 * @returns {{sCalc: number, sSelected: number, overRange: boolean}}
 */
export function estimateTransformer(pKw, kd, cosPhi, stdSizes) {
  if (![pKw, kd, cosPhi].every(Number.isFinite)) throw new TypeError('输入必须为有限数值');
  if (pKw < 0 || kd < 0 || kd > 1 || cosPhi <= 0 || cosPhi > 1) {
    throw new RangeError('pKw 需 ≥ 0，kd 需在 0~1，cosφ 需在 (0,1]');
  }
  const sizes = [...stdSizes].sort((a, b) => a - b);
  if (sizes.length === 0) throw new RangeError('标准容量序列不能为空');

  const sCalc = (pKw * kd) / cosPhi;
  const sSelected = sizes.find((size) => size >= sCalc) ?? sizes[sizes.length - 1];
  return { sCalc, sSelected, overRange: sSelected < sCalc };
}
