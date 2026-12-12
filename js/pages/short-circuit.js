import { loadData, renderFooter, renderPageMeta, showError } from '/js/loader.js';
import { renderTable, fillSelect, initThemeToggle } from '/js/ui.js';
import { estimateShortCircuit } from '/js/calc/shortcircuit.js';

const form = document.getElementById('calc-form');
const summary = document.getElementById('summary');
const table = document.getElementById('result-table');
const capacitySelect = document.getElementById('capacity');
const voltageSelect = document.getElementById('voltage');
const ukInput = document.getElementById('uk');

const resultFields = [
  { key: 'metric', label: '项目', type: 'string', unit: null },
  { key: 'value', label: '数值', type: 'number', unit: null },
  { key: 'unit', label: '单位', type: 'string', unit: null },
];

initThemeToggle(document.getElementById('theme-toggle'));
renderFooter(document.getElementById('footer-meta'));
renderPageMeta(document.getElementById('page-updated'), 'GB/T 15544.1-2013 第4章');

let sizeData;
let voltageData;
let impedanceData;

/** 容量变化时按数据表带入短路阻抗。 */
function syncUk() {
  const item = impedanceData.rows.find((row) => row.capacity === Number(capacitySelect.value));
  if (item) ukInput.value = String(item.uk_percent);
}

/** 读取表单并刷新结果区。 */
function calculate() {
  try {
    const result = estimateShortCircuit(
      Number(capacitySelect.value),
      Number(voltageSelect.value),
      Number(ukInput.value),
    );
    summary.textContent = `三相短路电流 ${result.shortCircuitKa.toFixed(2)} kA`;
    const rows = [
      { metric: '额定电流 In', value: Number(result.ratedCurrentA.toFixed(2)), unit: 'A' },
      { metric: '短路阻抗标幺值', value: Number(result.ukPerUnit.toFixed(4)), unit: '' },
      { metric: '三相短路电流 Ik', value: Number(result.shortCircuitKa.toFixed(3)), unit: 'kA' },
    ];
    renderTable(table, resultFields, rows);
  } catch (error) {
    summary.textContent = `计算失败：${error.message}`;
    renderTable(table, resultFields, []);
  }
}

try {
  [sizeData, voltageData, impedanceData] = await Promise.all([
    loadData('transformer_sizes'),
    loadData('system_voltage'),
    loadData('transformer_impedance'),
  ]);
  fillSelect(capacitySelect, sizeData.rows.map((row) => row.capacity), {
    label: (value) => `${value} kVA`,
  });
  fillSelect(voltageSelect, voltageData.rows.map((row) => row.voltage), {
    label: (value) => `${value} kV`,
  });
  voltageSelect.value = String(voltageData.rows[0].voltage);
  capacitySelect.value = String(sizeData.rows[0].capacity);
  syncUk();
  capacitySelect.addEventListener('change', () => {
    syncUk();
    calculate();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    calculate();
  });
  calculate();
} catch (error) {
  showError(summary, error);
}
