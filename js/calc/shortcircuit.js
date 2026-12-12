/** 三相短路电流估算纯函数（无限大电源简化法）。 */

const SQRT3 = Math.sqrt(3); // 公式常数 √3，来源：三相正弦量线电压与相电压关系（IEC 60909-0 / GB/T 15544.1-2013 基本公式）

/**
 * 按变压器容量估算低压侧三相短路电流。
 * 公式：In = Sn / (√3 × U)，Ik = In / uk（uk 为标幺短路阻抗）。
 * 输入单位：capacityKva kVA、voltageKv kV、ukPercent %；输出：shortCircuitKa kA。
 * 依据：GB/T 15544.1-2013（IEC 60909-0）第4章短路电流计算简化法；
 *      忽略上游系统阻抗、变压器绕组电阻与电机反馈，结果偏保守偏大。
 * @param {number} capacityKva - 变压器额定容量 kVA
 * @param {number} voltageKv - 系统标称线电压 kV
 * @param {number} ukPercent - 短路阻抗百分数 %
 * @returns {{ratedCurrentA: number, shortCircuitKa: number, ukPerUnit: number}}
 */
export function estimateShortCircuit(capacityKva, voltageKv, ukPercent) {
  if (![capacityKva, voltageKv, ukPercent].every(Number.isFinite)) throw new TypeError('输入必须为有限数值');
  if (capacityKva <= 0 || voltageKv <= 0 || ukPercent <= 0 || ukPercent >= 100) {
    throw new RangeError('容量与电压需 > 0，短路阻抗需在 (0,100) 之间');
  }
  const ukPerUnit = ukPercent / 100;
  const ratedCurrentA = capacityKva / (SQRT3 * voltageKv);
  const shortCircuitKa = ratedCurrentA / ukPerUnit / 1000;
  return { ratedCurrentA, shortCircuitKa, ukPerUnit };
}
