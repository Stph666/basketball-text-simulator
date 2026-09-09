# 篮球文字模拟器 · Basketball Text Simulator

<details open>
<summary>🇨🇳 <b>简体中文</b>（点击标题可折叠）</summary>

<br>

> 纯前端篮球生涯文字模拟游戏。创建你的球员，从高中一路打到退役——逐年推进生涯、应对随机事件、征战赛季赛事、积累财富与荣誉，最终结算一段独一无二的篮球人生。

## 游戏内容

- **双出身 × 双路线**：中国（校园 / 青训）或美国（高中 → NCAA）开局，最终走向 CBA / NBA / 欧洲联赛。
- **随机事件系统**：训练自律、比赛抉择、商业机会、伤病风险等。事件按生涯阶段与赛季分层抽取，每个选择都有成功与失败的叙事反馈。
- **赛季赛事体系**：
  - 美高：州锦标赛 + AAU 俱乐部联赛（每年必打）+ 麦当劳全明星 / Nike 篮球峰会 / 乔丹经典赛（按评级选拔）；评星体系支持非链式跳级，打出代表作即可升星。
  - 国内：省锦标赛门票 → 耐高 CHBL 连环赛制（基层 → 分区 → 附加 → 全国八强 → 总决赛，输一场即淘汰）→ 耐高全明星。
- **生涯经营**：训练重心分配、房产 / 投资 / 奢侈品资产、合同谈判、自由市场。
- **生涯档案**：每段生涯自动入档，可回看总结卡海报、复制随机种子。

## 技术栈

React + TypeScript + Vite + Zustand。

**纯前端、无后端**：所有逻辑在浏览器运行，存档使用浏览器本地存储，断网也能玩。

## 快速开始

需要 Node.js 20.19+ 或 22.12+（Vite 的要求）。

```bash
npm install      # 安装依赖
npm run dev      # 启动开发服务器
npm run build    # 构建产物到 dist/
npm run lint     # 代码检查
npm test         # 类型检查 + 全部回归套件
```

## 部署

```bash
npm run build
```

产物在 `dist/`，是纯静态文件，可直接托管到任意静态服务（Vercel / Netlify / Cloudflare Pages / Nginx 等）。

> 部署到**子路径**（例如 GitHub Pages 的 `https://<用户名>.github.io/<仓库名>/`）时，需要在 `vite.config.ts` 里补上对应的 `base` 配置，否则静态资源会 404。

## 无界面回归

不启动网页也能验证游戏逻辑——项目自带回归套件和批量生涯模拟器：

```bash
npm test                                        # 一键跑类型检查 + 全部回归套件
npx tsx src/scripts/validate-events.ts          # 事件数据静态校验
npx tsx src/scripts/simulator/BatchRunner.ts    # 批量模拟生涯，产出 CSV / JSON
npx tsx src/scripts/simulator/ChblCheck.ts      # 单跑某一个套件
```

## 项目结构

```
src/
  types/        类型定义
  config/       本地数据：球队 / 大学 / 事件库 / 图标 / 更新日志
  utils/        纯函数逻辑层：赛季推进 / 事件结算 / 赛事引擎 / 成长 / 选秀 / 遗产结算
  store/        Zustand 状态层（薄封装）+ 本地持久化
  components/   UI 层：主菜单 / 创建球员 / 生涯主界面 / 退役 / 档案 / 总结卡
  scripts/      无界面测试床：模拟器脚本 + 事件校验
public/assets/  队徽、奖杯、音效等静态资源
```

## 说明

- 无任何第三方服务依赖，不收集数据，构建后完全离线可玩。
- 游戏内容为架空叙事，不涉及真实球队与球员名称。

</details>

<details>
<summary>🇺🇸 <b>English</b>（click to expand）</summary>

<br>

> A pure frontend basketball career text simulation game. Create your player and play from high school all the way to retirement — advance season by season, face random events, compete in tournaments, accumulate wealth and honors, and finally settle a one-of-a-kind basketball life.

## Game Content

- **Two backgrounds × two paths**: Start in China (campus / youth academy) or the US (high school → NCAA), and eventually reach the CBA / NBA / EuroLeague.
- **Random event system**: Training discipline, in-game decisions, business opportunities, injury risks. Events are drawn by career stage and season, and every choice has narrative feedback for both success and failure.
- **Season competition system**:
  - US high school: state championship + AAU club league (played every year) + McDonald's All-American / Nike Hoop Summit / Jordan Classic (selected by rating); the star rating system supports non-linear promotion — a standout performance can promote you directly.
  - China: provincial tournament qualifier → CHBL high school league (preliminary → regional → play-in → national top 8 → finals, **one loss and you're out**) → CHBL All-Star.
- **Career management**: training focus allocation, real estate / investment / luxury assets, contract negotiation, free agency.
- **Career archive**: every career is archived automatically, with a summary card poster to revisit and a random seed to copy.

## Tech Stack

React + TypeScript + Vite + Zustand.

**Pure frontend, no backend**: all logic runs in the browser, saves are kept in browser local storage, and it works offline.

## Getting Started

Requires Node.js 20.19+ or 22.12+ (required by Vite).

```bash
npm install      # install dependencies
npm run dev      # start the dev server
npm run build    # build output to dist/
npm run lint     # lint
npm test         # type check + all regression suites
```

## Deployment

```bash
npm run build
```

The output in `dist/` is fully static and can be hosted on any static service (Vercel / Netlify / Cloudflare Pages / Nginx, etc.).

> When deploying to a **subpath** (e.g. GitHub Pages at `https://<username>.github.io/<repo>/`), add the matching `base` option in `vite.config.ts`, otherwise static assets will 404.

## Headless Regression

Game logic can be verified without launching a browser — the project ships with regression suites and a batch career simulator:

```bash
npm test                                        # type check + all regression suites
npx tsx src/scripts/validate-events.ts          # static validation for event data
npx tsx src/scripts/simulator/BatchRunner.ts    # batch simulate careers, output CSV / JSON
npx tsx src/scripts/simulator/ChblCheck.ts      # run a single suite
```

## Project Structure

```
src/
  types/        type definitions
  config/       local data: teams / colleges / event library / icons / changelog
  utils/        pure function logic: season advance / event resolution / competition engine / growth / draft / legacy
  store/        Zustand state layer (thin wrapper) + local persistence
  components/   UI: main menu / player creation / career hub / retirement / archive / summary card
  scripts/      headless test bed: simulator scripts + event validation
public/assets/  static assets: team logos, trophies, audio
```

## Notes

- No third-party service dependencies, no data collection, fully playable offline after building.
- All game content is fictional and contains no real team or player names.

</details>
