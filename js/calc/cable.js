/** 电缆载流量纯函数：不碰 DOM，数据来自 data/cable_ampacity.json。 */

/**
 * 按条件查询载流量记录。
 * 输入单位：section mm²，cores 芯；输出：匹配行数组（ampacity 单位 A）。
 * 依据：GB/T 16895.15-2002 表52-C（数值由数据文件提供，本函数不含业务数值）。
 * @param {Array<object>} rows - 载流量数据行
 * @param {{material?: string, section?: number, cores?: number, method?: string}} criteria - 查询条件
 * @returns {Array<object>}
 */
export function lookupAmpacity(rows, criteria = {}) {
  return rows.filter((row) => {
    if (criteria.material !== undefined && criteria.material !== '' && row.material !== criteria.material) return false;
    if (criteria.method !== undefined && criteria.method !== '' && row.method !== criteria.method) return false;
    if (criteria.cores !== undefined && criteria.cores !== '' && row.cores !== Number(criteria.cores)) return false;
    if (criteria.section !== undefined && criteria.section !== '' && row.section !== Number(criteria.section)) return false;
    return true;
  });
}

/**
 * 按所需载流量反向选取最小可用截面。
 * 输入单位：requiredCurrent A；输出：{ section: mm², ampacity: A }，无可用截面返回 null。
 * 依据：GB/T 16895.15-2002 表52-C，配合 GB/T 16895.15 中 Iz ≥ Ib 的选择原则。
 * @param {Array<object>} rows - 载流量数据行
 * @param {number} requiredCurrent - 计算电流 A
 * @param {{material?: string, cores?: number, method?: string}} criteria - 限定条件
 * @returns {{section: number, ampacity: number} | null}
 */
export function selectSection(rows, requiredCurrent, criteria = {}) {
  if (!Number.isFinite(requiredCurrent) || requiredCurrent < 0) return null;
  const candidates = lookupAmpacity(rows, criteria)
    .filter((row) => row.ampacity >= requiredCurrent)
    .sort((a, b) => a.section - b.section || a.ampacity - b.ampacity);
  if (candidates.length === 0) return null;
  const best = candidates[0];
  return { section: best.section, ampacity: best.ampacity };
}

/**
 * 从数据行中提取某字段的去重取值，供表单下拉使用。
 * @param {Array<object>} rows - 数据行
 * @param {string} key - 字段名
 * @returns {Array<string|number>}
 */
export function uniqueValues(rows, key) {
  return [...new Set(rows.map((row) => row[key]))].sort((a, b) => {
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'zh-CN');
  });
}
