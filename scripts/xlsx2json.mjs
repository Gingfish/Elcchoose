/** Excel/CSV → 公开 JSON：字段映射、类型转换、替代组归并、meta 回填。
 * 用法：node scripts/xlsx2json.mjs data/raw/mcb.csv mcb --version 2026-12-12
 * 替代组跨品牌映射必须人工核对后写入 functions/_private-groups.json，脚本只做归并，不自动生成映射。
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIELD_MAP = {
  品牌: 'brand', 系列: 'series', 型号: 'model', 极数: 'poles',
  额定电流: 'current', 分断能力: 'breaking', 脱扣曲线: 'trip', 替代组: 'alt_group',
  约定发热电流: 'rated_current', 线圈电压: 'coil_voltage', 辅助触点: 'aux_contact',
  触点形式: 'contact_form', 触点容量: 'contact_current',
  导体材质: 'material', 材质: 'material', 截面: 'section', 芯数: 'cores',
  敷设方式: 'method', 载流量: 'ampacity', 标称线电压: 'voltage',
  额定容量: 'capacity', 短路阻抗: 'uk_percent', 取值: 'value',
};
const NUMERIC_KEYS = new Set([
  'poles', 'current', 'breaking', 'rated_current', 'contact_current',
  'section', 'cores', 'ampacity', 'voltage', 'capacity', 'uk_percent', 'value',
]);

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(cell.trim());
      cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1;
      row.push(cell.trim());
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some((value) => value !== '')) rows.push(row);
  return rows;
}

async function readTable(filePath) {
  const extension = extname(filePath).toLowerCase();
  if (extension === '.csv') return parseCsv(readFileSync(filePath, 'utf8'));
  if (extension === '.xlsx' || extension === '.xls') {
    let XLSX;
    try {
      XLSX = (await import('xlsx')).default;
    } catch {
      throw new Error('读取 Excel 需要 npm install（xlsx 依赖）');
    }
    const workbook = XLSX.readFile(filePath);
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' })
      .map((row) => row.map((cell) => String(cell).trim()));
  }
  throw new Error(`不支持的输入格式: ${extension}`);
}

const [, , inputArg, nameArg, versionFlag] = process.argv;
if (!inputArg || !nameArg) {
  console.error('用法: node scripts/xlsx2json.mjs <input.csv|xlsx> <data-name> [--version YYYY-MM-DD]');
  process.exit(1);
}

const publicPath = resolve(root, `data/${nameArg}.json`);
const privatePath = resolve(root, 'functions/_private-groups.json');
const metaPath = resolve(root, 'data/meta.json');
if (!existsSync(publicPath)) throw new Error(`目标数据文件不存在: data/${nameArg}.json`);
if (!existsSync(privatePath)) throw new Error('缺少 functions/_private-groups.json');

const publicData = JSON.parse(readFileSync(publicPath, 'utf8'));
const privateGroups = JSON.parse(readFileSync(privatePath, 'utf8'));
const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
const version = versionFlag === '--version' ? process.argv[4 + 1] : new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(version ?? '')) throw new Error('version 需为 YYYY-MM-DD');

const table = await readTable(resolve(process.cwd(), inputArg));
const [header, ...body] = table;
const allowedKeys = new Set(publicData.fields.map((field) => field.key));
const columns = header.map((label) => ({ label, key: FIELD_MAP[label] ?? label }));

const rows = body.map((cells) => {
  const row = {};
  columns.forEach(({ key }, index) => {
    if (!allowedKeys.has(key)) return;
    const raw = cells[index] ?? '';
    row[key] = NUMERIC_KEYS.has(key) ? Number(raw) : String(raw);
  });
  return row;
});

const usedGroups = [...new Set(rows.map((row) => row.alt_group).filter(Boolean))];
const altGroups = { ...(publicData.alt_groups ?? {}) };
for (const group of usedGroups) {
  if (!privateGroups[group]) {
    throw new Error(`替代组 ${group} 未在 functions/_private-groups.json 中人工登记，拒绝自动生成跨品牌映射`);
  }
  const members = privateGroups[group].members;
  const metaEntry = altGroups[group];
  if (!metaEntry?.verified_by) throw new Error(`替代组 ${group} 缺少 verified_by 人工核对记录`);
  altGroups[group] = {
    ...metaEntry,
    member_count: members.length,
    members_hash: `sha256:${createHash('sha256').update(JSON.stringify(members)).digest('hex')}`,
  };
}

const output = { ...publicData, version, rows, ...(publicData.alt_groups ? { alt_groups: altGroups } : {}) };
writeFileSync(publicPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
meta.data_files[`${nameArg}.json`] = { updated: version, rows: rows.length };
meta.last_updated = Object.values(meta.data_files).map((item) => item.updated).sort().at(-1);
writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');

console.log(`已更新 data/${nameArg}.json：${rows.length} 行，${usedGroups.length} 个替代组；meta.json 已回填。`);
