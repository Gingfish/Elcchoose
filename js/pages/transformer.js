import { loadData, renderFooter, renderPageMeta, showError } from '/js/loader.js';
import { renderTable, fillSelect, initThemeToggle } from '/js/ui.js';
import { estimateTransformer } from '/js/calc/transformer.js';

const form = document.getElementById('calc-form');
const summary = document.getElementById('summary');
const table = document.getElementById('result-table');
const powerInput = document.getElementById('active-power');
const kdSelect = document.getElementById('demand-factor');
const cosSelect = document.getElementById('power-factor');

const resultFields = [
  { key: 'metric', label: '项目', type: 'string', unit: null },
  { key: 'value', label: '数值', type: 'number', unit: 'kVA' },
];

initThemeToggle(document.getElementById('theme-toggle'));
renderFooter(document.getElementById('footer-meta'));
renderPageMeta(document.getElementById('page-updated'), '12SDX101-2 负荷计算章节');

let coeffData;
let sizeData;
let stdSizes;

/** 读取表单并刷新结果区。 */
function calculate() {
  try {
    const result = estimateTransformer(
      Number(powerInput.value),
      Number(kdSelect.value),
      Number(cosSelect.value),
      stdSizes,
    );
    summary.textContent = `推荐容量 ${result.sSelected} kVA`;
    const rows = [
      { metric: '计算容量 S', value: Number(result.sCalc.toFixed(2)) },
      { metric: '选定标准容量', value: result.sSelected },
      { metric: '超出标准序列', value: result.overRange ? 1 : 0 },
    ];
    renderTable(table, resultFields, rows);
  } catch (error) {
    summary.textContent = `计算失败：${error.message}`;
    renderTable(table, resultFields, []);
  }
}

try {
  [coeffData, sizeData] = await Promise.all([
    loadData('transformer_coeff'),
    loadData('transformer_sizes'),
  ]);
  fillSelect(kdSelect, coeffData.rows.filter((row) => row.group === 'kd').map((row) => row.value), {
    label: (value) => {
      const item = coeffData.rows.find((row) => row.group === 'kd' && row.value === value);
      return `${item.name}（${value}）`;
    },
  });
  fillSelect(cosSelect, coeffData.rows.filter((row) => row.group === 'cos_phi').map((row) => row.value), {
    label: (value) => {
      const item = coeffData.rows.find((row) => row.group === 'cos_phi' && row.value === value);
      return `${item.name}（${value}）`;
    },
  });
  stdSizes = sizeData.rows.map((row) => row.capacity);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    calculate();
  });
  calculate();
} catch (error) {
  showError(summary, error);
}
