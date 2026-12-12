/** HMAC-SHA256 JWT 签发与验签，对称密钥来自环境变量 JWT_SECRET，不落库。 */

import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decode(segment) {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
}

/**
 * 签发授权码（用户购买后由脚本或人工签发）。
 * @param {object} payload - 载荷，如 { sub, plan }
 * @param {string} [secret] - 对称密钥，默认读取 JWT_SECRET
 * @returns {string} JWT 字符串
 */
export function signToken(payload, secret = process.env.JWT_SECRET) {
  if (!secret) throw new Error('未配置 JWT_SECRET');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const body = encode({ ...payload, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS });
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

/**
 * 验签并检查有效期，失败一律返回 null。
 * @param {string} token - 待验证 JWT
 * @param {string} [secret] - 对称密钥，默认读取 JWT_SECRET
 * @returns {object | null} 载荷或 null
 */
export function verifyToken(token, secret = process.env.JWT_SECRET) {
  if (!token || !secret) return null;
  const segments = String(token).split('.');
  if (segments.length !== 3) return null;
  const [header, body, signature] = segments;
  const expected = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  try {
    const payload = decode(body);
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
