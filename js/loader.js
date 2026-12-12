/** 统一数据加载：fetch、内存缓存、版本参数防缓存，以及页脚渲染。 */

const cache = new Map();
const DATA_BASE = new URL('../data/', import.meta.url).href;

/**
 * 加载 JSON 数据文件（带缓存）。
 * @param {string} name - data 目录下的文件名，不含 .json（如 cable_ampacity）
 * @returns {Promise<object>} 解析后的 JSON 对象
 */
export async function loadData(name) {
  if (cache.has(name)) return cache.get(name);
  const res = await fetch(`${DATA_BASE}${name}.json?v=${Date.now()}`);
  if (!res.ok) throw new Error(`加载 ${name}.json 失败: ${res.status}`);
  const json = await res.json();
  cache.set(name, json);
  return json;
}

/**
 * 读取 meta.json 并渲染页脚更新时间。
 * @param {HTMLElement} el - 页脚中承载文本的元素
 * @returns {Promise<void>}
 */
export async function renderFooter(el) {
  const meta = await loadData('meta');
  el.textContent = `数据更新于 ${meta.last_updated} · v${meta.site_version}`;
}

/**
 * 渲染工具页标题下的元信息（日期来自 meta.json，不在 HTML 中写死）。
 * @param {HTMLElement} el - 元信息元素
 * @param {string} basis - 依据的标准号
 * @returns {Promise<void>}
 */
export async function renderPageMeta(el, basis) {
  const meta = await loadData('meta');
  el.textContent = `数据更新于 ${meta.last_updated}${basis ? ` · 依据 ${basis}` : ''}`;
}

/**
 * 统一错误展示，避免各页面重复处理异常。
 * @param {HTMLElement} container - 展示错误的容器
 * @param {Error} error - 捕获到的异常
 */
export function showError(container, error) {
  container.textContent = `加载失败：${error.message}`;
  container.classList.add('result-error');
}
