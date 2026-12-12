/** 静态检查入口：页面结构、禁用样式、引用完整性、计算函数注释与数据 Schema 配套。 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const read = (relative) => readFileSync(join(root, relative), 'utf8');

function walk(relative) {
  const absolute = join(root, relative);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const child = `${relative}/${entry.name}`;
    return entry.isDirectory() ? walk(child) : [child];
  });
}

const toolPages = ['tools/cable-ampacity.html', 'tools/transformer.html', 'tools/breaker-check.html', 'tools/short-circuit.html'];
const partPages = ['parts/mcb.html', 'parts/contactor.html', 'parts/relay.html'];
const htmlFiles = ['index.html', ...toolPages, ...partPages];

for (const file of htmlFiles) {
  if (!existsSync(join(root, file))) {
    errors.push(`${file}: 文件缺失`);
    continue;
  }
  const html = read(file);
  for (const marker of ['<h1', 'class="disclaimer"', '<script type="module"']) {
    if (!html.includes(marker)) errors.push(`${file}: 缺少 ${marker}`);
  }
  if (!html.includes('结果仅供设计参考，最终选型以设备样本与现行规范为准。')) {
    errors.push(`${file}: 免责声明文案缺失或不完整`);
  }
  if (toolPages.includes(file)) {
    for (const marker of ['id="result"', 'id="basis"', 'id="notes"']) {
      if (!html.includes(marker)) errors.push(`${file}: 工具页结构缺少 ${marker}`);
    }
  }
  if (partPages.includes(file)) {
    for (const marker of ['id="source-list"', 'id="filters"', 'id="parts-table"', 'id="paywall"']) {
      if (!html.includes(marker)) errors.push(`${file}: 参数库页结构缺少 ${marker}`);
    }
  }
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const ref = match[1];
    if (!ref || ref.startsWith('#') || /^[a-z]+:/i.test(ref)) continue;
    const target = resolve(root, dirname(file), ref);
    if (!existsSync(target)) errors.push(`${file}: 引用文件不存在 ${ref}`);
  }
}

const css = read('css/style.css');
for (const forbidden of ['box-shadow', 'linear-gradient', 'radial-gradient']) {
  if (css.includes(forbidden)) errors.push(`css/style.css: 禁止使用 ${forbidden}`);
}
if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u.test(css)) {
  errors.push('css/style.css: 禁止使用 emoji 字符');
}
if (!css.includes('--radius: 12px')) errors.push('css/style.css: 圆角变量必须为 12px');

for (const file of walk('js').filter((path) => path.endsWith('.js'))) {
  if (/\.innerHTML\s*=/.test(read(file))) errors.push(`${file}: 禁止使用 innerHTML 赋值`);
}

for (const file of walk('js/calc').filter((path) => path.endsWith('.js'))) {
  const source = read(file);
  if (!source.includes('/**') || !source.includes('@param')) errors.push(`${file}: 计算函数缺少 JSDoc 注释`);
}

for (const file of walk('data').filter((path) => path.endsWith('.json') && !path.includes('/schema/'))) {
  const name = file.split('/').pop();
  const schema = `data/schema/${name.replace(/\.json$/, '')}.schema.json`;
  if (!existsSync(join(root, schema))) errors.push(`${file}: 缺少配套 Schema ${schema}`);
  const json = JSON.parse(read(file));
  if (!json.version || !json.source) errors.push(`${file}: 缺少 version 或 source 顶层字段`);
}

for (const file of ['package.json', 'README.md', 'scripts/xlsx2json.mjs', 'scripts/validate.mjs', 'functions/alt-groups.js']) {
  if (!existsSync(join(root, file))) errors.push(`${file}: 文件缺失`);
}

if (errors.length) {
  console.error(`静态检查失败（${errors.length} 项）：`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`静态检查通过：${htmlFiles.length} 个页面、${walk('js').length} 个 JS 模块、${walk('data/schema').length} 个 Schema。`);
