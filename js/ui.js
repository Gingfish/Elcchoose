/** 共用 UI 模块：字段驱动的筛选器与表格、主题切换、SVG 图标。禁止 innerHTML。 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const THEME_KEY = 'lv-toolbox-theme';

const ICONS = {
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
  sun: ['M12 4V2', 'M12 22v-2', 'M4 12H2', 'M22 12h-2', 'M5.6 5.6 4.2 4.2', 'M19.8 19.8l-1.4-1.4', 'M18.4 5.6l1.4-1.4', 'M4.2 19.8l1.4-1.4', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8'],
  moon: ['M20 15.5A8.5 8.5 0 0 1 8.5 4a8.5 8.5 0 1 0 11.5 11.5'],
};

/**
 * 创建纯线条 SVG 图标，颜色继承 currentColor。
 * @param {keyof ICONS} name - 图标名
 * @param {number} size - 像素尺寸
 * @returns {SVGSVGElement}
 */
export function createIcon(name, size = 16) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICONS[name] ?? []) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

/**
 * 安全创建单元格文本，禁止 innerHTML。
 * @param {unknown} text - 单元格值
 * @returns {HTMLTableCellElement}
 */
export function createCell(text) {
  const td = document.createElement('td');
  td.textContent = text ?? '';
  return td;
}

/**
 * 根据 fields 元数据渲染表格（表头、单位、数字右对齐）。
 * @param {HTMLTableElement} tableEl - 目标 table 元素
 * @param {Array<object>} fields - 字段元数据数组
 * @param {Array<object>} rows - 数据行
 * @returns {HTMLTableElement}
 */
export function renderTable(tableEl, fields, rows) {
  tableEl.textContent = '';

  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  for (const field of fields) {
    const th = document.createElement('th');
    th.textContent = field.label ?? field.key;
    if (field.unit) {
      const unit = document.createElement('span');
      unit.className = 'unit';
      unit.textContent = `(${field.unit})`;
      th.appendChild(unit);
    }
    if (field.type === 'number') th.classList.add('num');
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);
  tableEl.appendChild(thead);

  const tbody = document.createElement('tbody');
  if (rows.length === 0) {
    const tr = document.createElement('tr');
    const td = createCell('暂无数据');
    td.colSpan = fields.length;
    tr.appendChild(td);
    tbody.appendChild(tr);
  } else {
    for (const row of rows) {
      const tr = document.createElement('tr');
      for (const field of fields) {
        const td = createCell(row[field.key]);
        if (field.type === 'number') td.classList.add('num');
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
  }
  tableEl.appendChild(tbody);
  return tableEl;
}

/**
 * 根据筛选条件过滤数据行。字符串字段精确匹配，number 字段支持 {min, max}。
 * @param {Array<object>} rows - 原始行
 * @param {Record<string, string | {min?: number, max?: number}>} filters - 过滤条件
 * @returns {Array<object>}
 */
export function applyFilters(rows, filters) {
  return rows.filter((row) => Object.entries(filters).every(([key, value]) => {
    const actual = row[key];
    if (value && typeof value === 'object') {
      const numeric = Number(actual);
      if (Number.isNaN(numeric)) return false;
      if (value.min !== undefined && numeric < value.min) return false;
      if (value.max !== undefined && numeric > value.max) return false;
      return true;
    }
    return value === undefined || value === '' || String(actual) === String(value);
  }));
}

/**
 * 根据 fields 定义渲染筛选器：基数小于 20 的 string 字段生成下拉，number 字段生成区间输入。
 * @param {HTMLElement} container - 筛选器容器
 * @param {Array<object>} fields - 字段元数据
 * @param {Array<object>} rows - 全量数据行（用于生成下拉选项）
 * @param {Function} onChange - 筛选变化回调，参数为过滤条件对象
 * @returns {void}
 */
export function renderFilters(container, fields, rows, onChange) {
  container.textContent = '';
  const state = {};

  const notify = () => {
    const active = {};
    for (const [key, value] of Object.entries(state)) {
      if (value && typeof value === 'object') {
        if (value.min !== undefined || value.max !== undefined) active[key] = { ...value };
      } else if (value !== '' && value !== undefined) {
        active[key] = value;
      }
    }
    onChange(active);
  };

  for (const field of fields) {
    if (field.type === 'string') {
      const values = [...new Set(rows.map((row) => row[field.key]).filter((v) => v !== undefined && v !== null))];
      if (values.length === 0 || values.length >= 20) continue;
      const item = document.createElement('div');
      item.className = 'filter-item';
      const label = document.createElement('label');
      label.textContent = field.label ?? field.key;
      const select = document.createElement('select');
      const all = document.createElement('option');
      all.value = '';
      all.textContent = '全部';
      select.appendChild(all);
      for (const value of values.sort()) {
        const option = document.createElement('option');
        option.value = String(value);
        option.textContent = String(value);
        select.appendChild(option);
      }
      select.addEventListener('change', () => {
        state[field.key] = select.value;
        notify();
      });
      item.append(label, select);
      container.appendChild(item);
    } else if (field.type === 'number') {
      const item = document.createElement('div');
      item.className = 'filter-item';
      const label = document.createElement('label');
      label.textContent = field.label ?? field.key;
      const range = document.createElement('div');
      range.className = 'filter-range';
      const min = document.createElement('input');
      min.type = 'number';
      min.placeholder = '最小';
      min.setAttribute('aria-label', `${field.label ?? field.key}最小值`);
      const max = document.createElement('input');
      max.type = 'number';
      max.placeholder = '最大';
      max.setAttribute('aria-label', `${field.label ?? field.key}最大值`);
      state[field.key] = {};
      const update = () => {
        const next = {};
        if (min.value !== '') next.min = Number(min.value);
        if (max.value !== '') next.max = Number(max.value);
        state[field.key] = next;
        notify();
      };
      min.addEventListener('input', update);
      max.addEventListener('input', update);
      range.append(min, max);
      item.append(label, range);
      container.appendChild(item);
    }
  }

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'btn-ghost';
  reset.textContent = '重置';
  reset.addEventListener('click', () => {
    for (const input of container.querySelectorAll('input')) input.value = '';
    for (const select of container.querySelectorAll('select')) select.value = '';
    for (const key of Object.keys(state)) state[key] = {};
    notify();
  });
  container.appendChild(reset);
}

/**
 * 用数据中的去重取值填充下拉框（不在 JS 中硬编码业务选项）。
 * @param {HTMLSelectElement} select - 目标下拉框
 * @param {Array<string|number>} values - 选项取值
 * @param {{includeEmpty?: boolean, label?: Function}} options - 附加选项
 * @returns {void}
 */
export function fillSelect(select, values, options = {}) {
  select.textContent = '';
  if (options.includeEmpty) {
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = '全部';
    select.appendChild(empty);
  }
  for (const value of values) {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = options.label ? options.label(value) : String(value);
    select.appendChild(option);
  }
}

/**
 * 渲染参数库的数据来源清单（品牌、样本、页码）。
 * @param {HTMLElement} container - 容器
 * @param {object} data - 含 source_registry 的数据对象
 * @returns {void}
 */
export function renderSourceRegistry(container, data) {
  const target = container;
  target.textContent = '';
  const heading = document.createElement('span');
  heading.textContent = '数据来源：';
  target.appendChild(heading);
  const sources = data.source_registry ?? [];
  if (sources.length === 0) {
    target.appendChild(document.createTextNode(data.source ?? '未标注'));
    return;
  }
  sources.forEach((source, index) => {
    if (index > 0) target.appendChild(document.createTextNode('；'));
    target.appendChild(document.createTextNode(`${source.brand} · ${source.doc} 第 ${source.page} 页`));
  });
}

/**
 * 生成替代组的免费层提示（只显示数量，不显示成员）。
 * @param {object} group - alt_groups 中的条目
 * @returns {HTMLElement}
 */
export function renderAltGroupNotice(group) {
  const span = document.createElement('span');
  span.className = 'lock-note';
  span.appendChild(createIcon('lock'));
  span.appendChild(document.createTextNode(`含 ${group.member_count} 个成员，付费查看`));
  return span;
}

/**
 * 初始化亮/暗主题切换按钮，持久化到 localStorage。
 * @param {HTMLButtonElement} button - 切换按钮
 * @returns {void}
 */
export function initThemeToggle(button) {
  const saved = localStorage.getItem(THEME_KEY);
  const apply = () => {
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.dataset.theme = saved;
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = saved === 'dark' || (saved !== 'light' && prefersDark);
    button.textContent = '';
    button.appendChild(createIcon(isDark ? 'sun' : 'moon', 20));
    button.setAttribute('aria-label', isDark ? '切换到亮色模式' : '切换到暗色模式');
    button.title = isDark ? '切换到亮色模式' : '切换到暗色模式';
  };

  apply();
  button.addEventListener('click', () => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = saved === 'dark' || (saved !== 'light' && prefersDark);
    const next = isDark ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    location.reload();
  });
}
