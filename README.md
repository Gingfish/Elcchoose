# 低压配电工具站

纯静态站点：原生 HTML + ES Module + 原生 DOM API，业务数据全部存放于 `/data/*.json`，不接数据库、不引入前端框架与 CDN 脚本。

## 目录结构

```
/
├── index.html                 首页（工具与参数库入口）
├── tools/                     计算工具页
│   ├── cable-ampacity.html    电缆载流量查询与选型
│   ├── transformer.html       变压器容量估算
│   ├── breaker-check.html     断路器整定校验
│   └── short-circuit.html     短路电流估算
├── parts/                     参数库页
│   ├── mcb.html               微型断路器
│   ├── contactor.html         接触器
│   └── relay.html             继电器
├── data/                      JSON 数据与 JSON Schema
│   ├── meta.json              数据版本与行数总表
│   ├── schema/                每个数据文件对应一个 schema
│   └── *.json
├── js/
│   ├── loader.js              fetch + 缓存 + 页脚渲染
│   ├── ui.js                  字段驱动的筛选器/表格渲染 + 主题切换
│   ├── paywall.js             授权码与替代组明细请求
│   ├── calc/                  纯函数计算逻辑（可 node --test 单测）
│   └── pages/                 各页面装配逻辑（只做取输入、调函数、渲染）
├── css/style.css              全站样式（手写，无框架）
├── scripts/
│   ├── serve.mjs              本地静态服务器（含 /api 转发）
│   ├── validate.mjs           JSON Schema 校验
│   ├── build.mjs              静态检查
│   ├── xlsx2json.mjs          Excel/CSV → JSON 转换与 meta 回填
│   └── sign-token.mjs         本地签发授权码
├── functions/
│   ├── alt-groups.js          替代组明细云函数
│   └── jwt.js                 HMAC-SHA256 签发与验签
└── test/calc.test.mjs         计算纯函数单测
```

## 本地运行

```bash
npm install          # 可选：安装 ajv / xlsx；未安装时校验脚本使用内置子集校验器
npm run dev          # 默认 http://localhost:8080
```

所有页面必须用 HTTP 服务访问（ES Module 不支持 `file://` 直接打开）。若 8080 被占用：`PORT=8090 npm run dev`。

## 验收命令

```bash
npm run validate     # 校验 /data 下每个 JSON 与其 Schema，并核对 meta.json 行数
npm run build        # 静态检查：页面结构、禁用样式、引用文件存在性、计算函数 JSDoc
npm test             # node --test 覆盖 js/calc 纯函数边界值
```

三项全部通过后才可提交。数据变更与代码变更分开提交，例如：

```text
data: 更新 mcb.json 正泰NXB系列 32条
feat: 新增短路电流工具
```

## 数据维护

- 所有业务数值只在 `data/*.json` 中出现；HTML/JS 不硬编码载流量、系数、型号。
- 每个 JSON 顶层必须有 `version`、`source`；`source` 写到标准号+条款，或品牌样本文件名+页码。
- 每个 JSON 在 `data/schema/` 下有同名 schema；`alt_groups` 禁止出现 `members` 明文。
- `scripts/xlsx2json.mjs` 读取 Excel（需 `npm install`）或 CSV，按 `alt_group` 归并，输出公开 JSON 并同步回填 `meta.json` 的 `updated` 与 `rows`：

```bash
node scripts/xlsx2json.mjs data/raw/mcb.csv mcb --version 2026-12-12
```

字段映射表在脚本顶部 `FIELD_MAP`，可按品类扩展。

> 仓库内数据为按开发文档结构整理的**示例数据**，用于跑通查询与校验流程。投产前须用现行标准原文与制造厂样本逐项复核并替换，尤其载流量、需用系数、脱扣曲线与替代组映射。

## 付费替代组

- 公开 JSON 仅含 `member_count`、`members_hash`、`verified_by`，不含成员明文。
- 完整成员存于 `functions/_private-groups.json`（下划线前缀，Jekyll 不会发布；本地服务器也禁止静态访问），云函数验签后返回，`Cache-Control: no-store`。
- 本地签发授权码（无数据库、对称密钥签 JWT）：

```bash
JWT_SECRET=your-secret node scripts/sign-token.mjs '{"sub":"demo","plan":"pro"}'
```

启动服务时设置同一 `JWT_SECRET`；未设置时 `/api/alt-groups` 直接返回 401。前端把授权码存于 `localStorage`，在参数库页输入后解锁明细。

## 部署

GitHub Pages 直接发布仓库，访问地址为 `https://<用户>.github.io/<仓库>/`：HTML/CSS/JS/JSON 全部使用相对路径，无需配置 `baseurl`；不要添加 `.nojekyll`，否则下划线开头的私有文件会被静态发布。GitHub Pages 只提供静态文件，没有云函数，付费明细接口不可用，前端会给出提示；如需开启付费链路，须另配后端并把 `js/paywall.js` 中的 `API_URL` 指向该服务。Vercel / Cloudflare Pages 可将 `functions/alt-groups.js` 映射为 `/api/alt-groups`。JSON 不设强缓存，`loader.js` 已带 `?v=` 时间戳。统计可选 Umami / Plausible，仅记录 PV。

## 免责声明

结果仅供设计参考，最终选型以设备样本与现行规范为准。
