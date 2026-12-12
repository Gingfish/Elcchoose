import { loadData, renderFooter, renderPageMeta, showError } from '/js/loader.js';
import { renderTable, renderFilters, applyFilters, renderSourceRegistry, initThemeToggle } from '/js/ui.js';
import { setupPaywall } from '/js/paywall.js';

const partName = document.body.dataset.part;
const sourceList = document.getElementById('source-list');
const filtersEl = document.getElementById('filters');
const table = document.getElementById('parts-table');
const countEl = document.getElementById('part-count');

initThemeToggle(document.getElementById('theme-toggle'));
renderFooter(document.getElementById('footer-meta'));

/** 生成表格扩展字段：只展示替代组数量，不暴露成员。 */
function buildDisplayRows(data) {
  return data.rows.map((row) => {
    const group = row.alt_group ? data.alt_groups[row.alt_group] : null;
    return {
      ...row,
      alt_notice: group
        ? `存在 1 个跨品牌替代组（含 ${group.member_count} 个成员，付费查看）`
        : '—',
    };
  });
}

try {
  const data = await loadData(partName);
  renderPageMeta(document.getElementById('page-updated'), data.category);
  renderSourceRegistry(sourceList, data);

  const tableFields = [
    ...data.fields,
    { key: 'alt_notice', label: '替代组', type: 'string', unit: null },
  ];
  const displayRows = buildDisplayRows(data);

  renderFilters(filtersEl, data.fields, data.rows, (filters) => {
    const filtered = applyFilters(displayRows, filters);
    renderTable(table, tableFields, filtered);
    countEl.textContent = `共 ${displayRows.length} 条记录，当前显示 ${filtered.length} 条。`;
  });

  setupPaywall(document.getElementById('paywall'), data.alt_groups);
  renderTable(table, tableFields, displayRows);
  countEl.textContent = `共 ${displayRows.length} 条记录，当前显示 ${displayRows.length} 条。`;
} catch (error) {
  countEl.textContent = `加载失败：${error.message}`;
  showError(sourceList, error);
}
