/** 付费墙前端：授权码存 localStorage，验签后由云函数返回替代组明细。 */

import { createIcon } from './ui.js';

const API_URL = new URL('../api/alt-groups', import.meta.url).href;
const TOKEN_KEY = 'lv-toolbox-token';

/**
 * 读取本地授权码。
 * @returns {string}
 */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? '';
}

/**
 * 保存或清除授权码。
 * @param {string} token - JWT 授权码，空串表示清除
 */
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

/**
 * 向云函数请求替代组成员明细。
 * @param {string} group - 替代组 ID
 * @param {string} token - 授权码
 * @returns {Promise<string[]>} 成员型号列表
 */
export async function fetchMembers(group, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${API_URL}?group=${encodeURIComponent(group)}`, { headers });
  if (res.status === 401) throw new Error('授权码无效或已过期');
  if (res.status === 404) throw new Error('当前静态托管未启用授权接口');
  if (!res.ok) throw new Error(`请求失败：${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(json.error);
  return Array.isArray(json.members) ? json.members : [];
}

/**
 * 生成免费层可见的替代组提示，不含成员明细。
 * @param {object} group - alt_groups 条目
 * @returns {HTMLElement}
 */
export function createGroupNotice(group) {
  const span = document.createElement('span');
  span.className = 'lock-note';
  span.appendChild(createIcon('lock'));
  span.appendChild(document.createTextNode(`存在 1 个跨品牌替代组，含 ${group.member_count} 个成员，付费查看`));
  return span;
}

/**
 * 在容器中装配授权码输入与明细展示。
 * @param {HTMLElement} container - 容器
 * @param {Record<string, object>} groups - 公开数据中的 alt_groups
 * @returns {void}
 */
export function setupPaywall(container, groups) {
  container.textContent = '';
  const title = document.createElement('h2');
  title.textContent = '替代组明细';
  const hint = document.createElement('p');
  hint.className = 'note';
  hint.appendChild(createIcon('lock', 14));
  hint.appendChild(document.createTextNode(' 免费可见替代组数量；输入授权码后查看跨品牌成员明细。'));

  const form = document.createElement('form');
  form.className = 'paywall-form';
  const groupField = document.createElement('div');
  groupField.className = 'field';
  const groupLabel = document.createElement('label');
  groupLabel.textContent = '替代组';
  const groupSelect = document.createElement('select');
  for (const [id, group] of Object.entries(groups)) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = `${id} · ${group.desc}`;
    groupSelect.appendChild(option);
  }
  groupField.append(groupLabel, groupSelect);

  const tokenField = document.createElement('div');
  tokenField.className = 'field';
  const tokenLabel = document.createElement('label');
  tokenLabel.textContent = '授权码';
  const tokenInput = document.createElement('input');
  tokenInput.type = 'password';
  tokenInput.placeholder = '购买后获取的 JWT';
  tokenInput.value = getToken();
  tokenField.append(tokenLabel, tokenInput);

  const actions = document.createElement('div');
  actions.className = 'form-actions';
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'btn-primary';
  submit.textContent = '解锁';
  actions.appendChild(submit);
  form.append(groupField, tokenField, actions);

  const status = document.createElement('p');
  status.className = 'paywall-status';
  const result = document.createElement('div');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.className = 'paywall-status';
    status.textContent = '校验中…';
    result.textContent = '';
    try {
      setToken(tokenInput.value.trim());
      const members = await fetchMembers(groupSelect.value, getToken());
      status.textContent = `已解锁 ${members.length} 个成员`;
      const table = document.createElement('table');
      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      const th = document.createElement('th');
      th.textContent = '替代型号';
      headRow.appendChild(th);
      thead.appendChild(headRow);
      const tbody = document.createElement('tbody');
      for (const member of members) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.textContent = member;
        tr.appendChild(td);
        tbody.appendChild(tr);
      }
      table.append(thead, tbody);
      result.appendChild(table);
    } catch (error) {
      status.className = 'paywall-status error';
      status.textContent = error.message;
    }
  });

  container.append(title, hint, form, status, result);
}
