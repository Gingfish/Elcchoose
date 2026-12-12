/** JSON Schema 校验入口：优先使用 ajv；未安装依赖时使用内置 draft-07 子集校验器。 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'data');
const schemaDir = join(dataDir, 'schema');

let Ajv = null;
try {
  const module = await import('ajv');
  Ajv = module.default;
} catch {
  Ajv = null;
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

function resolveRef(ref, rootSchema) {
  if (!ref.startsWith('#/')) throw new Error(`暂不支持的外部引用: ${ref}`);
  return ref.slice(2).split('/').reduce((node, key) => node[key], rootSchema);
}

function typeOk(type, value) {
  switch (type) {
    case 'object': return value !== null && typeof value === 'object' && !Array.isArray(value);
    case 'array': return Array.isArray(value);
    case 'integer': return Number.isInteger(value);
    case 'number': return typeof value === 'number' && Number.isFinite(value);
    case 'string': return typeof value === 'string';
    case 'boolean': return typeof value === 'boolean';
    case 'null': return value === null;
    default: return true;
  }
}

/** 内置校验器：覆盖本项目 schema 使用的 draft-07 关键字。 */
function validateSubset(schema, data, path, rootSchema, errors) {
  if (schema.$ref) {
    validateSubset(resolveRef(schema.$ref, rootSchema), data, path, rootSchema, errors);
    return;
  }
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((type) => typeOk(type, data))) {
      errors.push(`${path}: 类型应为 ${types.join(' | ')}`);
      return;
    }
  }
  if (schema.enum && !schema.enum.includes(data)) errors.push(`${path}: 不在允许值 ${schema.enum.join('/')} 中`);
  if (typeof schema.minLength === 'number' && typeof data === 'string' && data.length < schema.minLength) {
    errors.push(`${path}: 长度小于 ${schema.minLength}`);
  }
  if (schema.pattern && typeof data === 'string' && !new RegExp(schema.pattern).test(data)) {
    errors.push(`${path}: 不匹配 ${schema.pattern}`);
  }
  if (typeof schema.minimum === 'number' && data < schema.minimum) errors.push(`${path}: 小于 ${schema.minimum}`);
  if (typeof schema.exclusiveMinimum === 'number' && data <= schema.exclusiveMinimum) {
    errors.push(`${path}: 不大于 ${schema.exclusiveMinimum}`);
  }
  if (typeof schema.maximum === 'number' && data > schema.maximum) errors.push(`${path}: 大于 ${schema.maximum}`);

  if (Array.isArray(data)) {
    if (typeof schema.minItems === 'number' && data.length < schema.minItems) {
      errors.push(`${path}: 少于 ${schema.minItems} 项`);
    }
    if (schema.items) data.forEach((item, index) => validateSubset(schema.items, item, `${path}[${index}]`, rootSchema, errors));
  }

  if (typeOk('object', data)) {
    if (typeof schema.minProperties === 'number' && Object.keys(data).length < schema.minProperties) {
      errors.push(`${path}: 少于 ${schema.minProperties} 个属性`);
    }
    for (const key of schema.required ?? []) {
      if (!(key in data)) errors.push(`${path}.${key}: 缺少必填字段`);
    }
    for (const [key, value] of Object.entries(data)) {
      const childPath = `${path}.${key}`;
      if (schema.properties?.[key]) {
        validateSubset(schema.properties[key], value, childPath, rootSchema, errors);
      } else if (schema.additionalProperties === false) {
        errors.push(`${childPath}: 不允许的额外字段`);
      } else if (typeof schema.additionalProperties === 'object') {
        validateSubset(schema.additionalProperties, value, childPath, rootSchema, errors);
      }
    }
    if (schema.not) {
      const probe = [];
      validateSubset(schema.not, data, path, rootSchema, probe);
      if (probe.length === 0) errors.push(`${path}: 命中禁止的结构（如替代组成员明文）`);
    }
  }
}

function validateOne(name, ajv) {
  const dataPath = join(dataDir, name);
  const base = name.replace(/\.json$/, '');
  const schemaPath = join(schemaDir, `${base}.schema.json`);
  if (!existsSync(schemaPath)) return [`${name}: 缺少 Schema: data/schema/${base}.schema.json`];
  const data = readJson(dataPath);
  const schema = readJson(schemaPath);
  if (ajv) {
    const validate = ajv.compile(schema);
    if (validate(data)) return [];
    return (validate.errors ?? []).map((error) => `${name}: ${error.instancePath || '$'} ${error.message}`);
  }
  const errors = [];
  validateSubset(schema, data, '$', schema, errors);
  return errors.map((error) => `${name}: ${error}`);
}

const files = readdirSync(dataDir).filter((file) => file.endsWith('.json')).sort();
const ajv = Ajv ? new Ajv({ allErrors: true, strict: false }) : null;
const errors = [];

for (const file of files) errors.push(...validateOne(file, ajv));

const meta = readJson(join(dataDir, 'meta.json'));
for (const [name, info] of Object.entries(meta.data_files)) {
  const path = join(dataDir, name);
  if (!existsSync(path)) {
    errors.push(`meta.json: data_files.${name} 指向不存在的文件`);
    continue;
  }
  const data = readJson(path);
  if (!Array.isArray(data.rows) || data.rows.length !== info.rows) {
    errors.push(`meta.json: ${name} rows=${info.rows}，实际 ${data.rows?.length ?? 'N/A'}`);
  }
}
for (const file of files.filter((file) => file !== 'meta.json')) {
  if (!(file in meta.data_files)) errors.push(`meta.json: 缺少 ${file} 的登记`);
}

console.log(`校验器: ${ajv ? 'ajv' : '内置子集（未安装 ajv）'}`);
console.log(`校验文件: ${files.length} 个 JSON`);
if (errors.length) {
  console.error(`校验失败（${errors.length} 项）：`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log('校验通过：Schema、meta 行数与文件登记一致。');
