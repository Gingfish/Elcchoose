import { loadData, renderFooter, renderPageMeta, showError } from '/js/loader.js';
import { renderTable, fillSelect, initThemeToggle } from '/js/ui.js';
import { lookupAmpacity, selectSection, uniqueValues } from '/js/calc/cable.js';

const form = document.getElementById('calc-form');
const summary = document.getElementById('summary');
const table = document.getElementById('result-table');
const materialSelect = document.getElementById('material');
const methodSelect = document.getElementById('method');
const coresSelect = document.getElementById('cores');
const sectionSelect = document.getElementById('section');
const requiredInput = document.getElementById('required-current');

initThemeToggle(document.getElementById('theme-toggle'));
renderFooter(document.getElementById('footer-meta'));
renderPageMeta(document.getElementById('page-updated'), 'GB/T 16895.15-2002 表52-C');

/** 读取表单并刷新结果区。 */
function calculate(rows) {
  const criteria = {
    material: materialSelect.value,
    method: methodSelect.value,
    cores: Number(coresSelect.value),
  };
  const section = sectionSelect.value === '' ? null : Number(sectionSelect.value);
  const matched = lookupAmpacity(rows, { ...criteria, section });
  const required = Number(requiredInput.value);

  const parts = [];
  if (section !== null) {
    parts.push(matched.length ? `${section} mm² 载流量 ${matched[0].ampacity} A` : '该条件下无匹配截面');
  }
  if (requiredInput.value !== '' && Number.isFinite(required)) {
    const picked = selectSection(rows, required, criteria);
    parts.push(picked ? `按 ${required} A 推荐截面 ${picked.section} mm²（${picked.ampacity} A）` : '现有截面均不满足计算电流');
  }
  summary.textContent = parts.join(' · ') || '请选择截面或输入计算电流';
  renderTable(table, data.fields, matched);
}

let data;
try {
  data = await loadData('cable_ampacity');
  fillSelect(materialSelect, uniqueValues(data.rows, 'material'));
  fillSelect(methodSelect, uniqueValues(data.rows, 'method'));
  fillSelect(coresSelect, uniqueValues(data.rows, 'cores'));
  fillSelect(sectionSelect, uniqueValues(data.rows, 'section'), {
    includeEmpty: true,
    label: (value) => `${value} mm²`,
  });
  sectionSelect.value = String(uniqueValues(data.rows, 'section')[0]);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    calculate(data.rows);
  });
  calculate(data.rows);
} catch (error) {
  showError(summary, error);
}
