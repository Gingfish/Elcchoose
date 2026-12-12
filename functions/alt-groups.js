/** 云函数：验签后返回替代组成员明细。公开 JSON 中永不出现以下明文。 */

import { createRequire } from 'node:module';
import { verifyToken } from './jwt.js';

const require = createRequire(import.meta.url);
const PRIVATE_GROUPS = require('./_private-groups.json');

/**
 * Vercel 风格 handler，本地 scripts/serve.mjs 通过适配器调用。
 * @param {object} req - 请求对象，需含 headers.authorization 与 query.group
 * @param {object} res - 响应对象，需实现 status/json/setHeader
 * @returns {object} res
 */
export default async function handler(req, res) {
  const token = req.headers?.authorization?.replace('Bearer ', '');
  if (!verifyToken(token)) return res.status(401).json({ error: 'unauthorized' });

  res.setHeader('Cache-Control', 'no-store');
  const group = req.query?.group;
  if (!group || !PRIVATE_GROUPS[group]) return res.status(404).json({ error: 'not found' });
  return res.json({ group, members: PRIVATE_GROUPS[group].members });
}
