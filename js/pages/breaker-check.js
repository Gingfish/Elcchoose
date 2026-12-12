import { loadData, renderFooter, renderPageMeta, showError } from '/js/loader.js';
import { renderTable, fillSelect, initThemeToggle } from '/js/ui.js';
import { checkBreaker, describeTripZone } from '/js/calc/breaker.js';

const form = document.getElementById('calc-form');
const summary = document.getElementById('summary');
const table = document.getElementById('result-table');
const loadInput = document.getElementById('load-current');
const ratedInput = document.getElementById('rated-current');
const factorInput = document.getElementById('correction-factor');
const shortInput = document.getElementById('short-circuit');
const tripSelect = document.getElementById('trip');

const resultFields = [
  { key: 'metric', label: '项目', type: 'string', unit: null },
  { key: 'value', label: '数值', type: 'number', unit: null },
  { key: 'unit', label: '单位', type: 'string', unit: null },
];

initThemeToggle(document.getElementById('theme-toggle'));
renderFooter(document.getElementById('footer-meta'));
renderPageMeta(document.getElementById('page-updated'), 'GB/T 10963.1-2020 第8.6条');

let curveData;

/** 读取表单并刷新结果区。 */
function calculate() {
  try {
    const curve = curveData.rows.find((row) => row.trip === tripSelect.value);
    const result = checkBreaker({
      loadCurrent: Number(loadInput.value),
      ratedCurrent: Number(ratedInput.value),
      correctionFactor: factorInput.value === '' ? undefined : Number(factorInput.value),
      shortCircuitCurrent: Number(shortInput.value),
      curve,
    });
    const verdict = result.loadOk ? '负荷校验通过' : '修正后额定电流小于计算电流';
    summary.textContent = `${verdict} · ${describeTripZone(result.tripZone)}`;
    const rows = [
      { metric: '修正后额定电流', value: Number(result.correctedRating.toFixed(2)), unit: 'A' },
      { metric: '负荷率', value: Number(result.loadingRate.toFixed(3)), unit: '' },
      { metric: '瞬时脱扣下限', value: Number(result.magneticMin.toFixed(2)), unit: 'A' },
      { metric: '瞬时脱扣上限', value: Number(result.magneticMax.toFixed(2)), unit: 'A' },
      { metric: '预期短路电流', value: Number(shortInput.value) * 1000, unit: 'A' },
    ];
    renderTable(table, resultFields, rows);
  } catch (error) {
    summary.textContent = `计算失败：${error.message}`;
    renderTable(table, resultFields, []);
  }
}

try {
  curveData = await loadData('breaker_curve');
  fillSelect(tripSelect, curveData.rows.map((row) => row.trip), {
    label: (value) => {
      const item = curveData.rows.find((row) => row.trip === value);
      return `${value} 型（${item.min_multiple}~${item.max_multiple}×In）`;
    },
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    calculate();
  });
  calculate();
} catch (error) {
  showError(summary, error);
}
