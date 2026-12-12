/** 本地签发授权码：JWT_SECRET=your-secret node scripts/sign-token.mjs '{"sub":"demo","plan":"pro"}' */

import { signToken } from '../functions/jwt.js';

const payload = JSON.parse(process.argv[2] ?? '{"sub":"demo","plan":"pro"}');
console.log(signToken(payload));
