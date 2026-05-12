---
title: Coffee Shop 排班系统 - 项目需求文档
created: 2026-05-10
updated: 2026-05-10
type: note
domain: Programming
status: active
tags:
  - "#domain/web-dev"
  - "#type/spec"
  - "#project/coffee-schedule"
---

> [!info] 文档用途
> 本文档作为项目的单一信息源（SSoT），供 Claude Code CLI 在本地项目目录中读取。
> 推荐做法：在本地项目根目录建一个 `CLAUDE.md` 软链接或副本，Claude Code 启动时会自动读取。

相关链接：[[USER]]

---

# 1. 项目背景

## 1.1 问题陈述

用户女朋友是一家咖啡店店长（Sork Hwa），每周需为 7 名员工编排下一周的排班表。当前工作流：

- **媒介**：用 WhatsApp 群消息直接打字发布
- **格式**：纯文本 + WhatsApp 加粗语法（`*text*`）
- **频率**：每周末出表，最迟周日发出
- **痛点**：
  - 没有结构化数据，无法统计工时
  - 没有可视化，难以快速发现配置缺口（如某天厨房只有 1 人）
  - 无法快速复用上周模板
  - 临时换班只能再发一条群消息覆盖
  - 无历史记录，无法回溯

## 1.2 用户画像

| 角色 | 姓名 | 描述 |
|------|------|------|
| 主用户（管理者） | Sork Hwa | 咖啡店店长，非技术背景，每周排班 |
| 间接用户（被排班） | 6 名员工 | 仅需查看自己的班次（v1 不做） |

## 1.3 业务事实

### 营业基础
- 营业时间：**8:00 AM – 8:00 PM**，7 天营业
- 一周从周一开始
- 员工实际到岗早于营业时间，用于备料、清洁、设备预热

### 人员名单（7 人，全 Full-Time）

| Role | 姓名 | 备注 |
|------|------|------|
| FRONT | Sork Hwa | 店长 |
| FRONT | Sin Yi | |
| FRONT | Zi Shan | |
| KITCHEN | Bryron | Kitchen Head |
| KITCHEN | Chen | |
| KITCHEN | Koko | |
| KITCHEN | Aye Aye | |

### 班次类型

| 代号 | 时段 | 跨度 | 含休息 | 实际工时 | OT |
|------|------|------|--------|---------|-----|
| FULL | 07:45 – 20:15 | 12.5h | 1h | 11.5h | 3.5h ⚠️ |
| EARLY | 07:45 – 16:45 | 9h | 1h | 8h | 0 |
| MID_A | 09:30 – 20:15 | 10.75h | 1h | 9.75h | 1.75h |
| MID_B | 10:00 – 20:15 | 10.25h | 1h | 9.25h | 1.25h |
| LATE | 11:15 – 20:15 | 9h | 1h | 8h | 0 |
| OFF | — | — | — | 0h | — |
| FLEX | 自定义 | — | 1h | 自动 | 自动 |

> [!warning] 待用户最终确认
> 用户初次提到「FULL 班含 4h OT」，按 7:45-20:15 推算实为 3.5h OT。
> 开发期先按 3.5h OT 占位，后续若用户确认是 4h，调整 FULL 时段或 OT 算法即可（修改一处常量）。

### 1h 休息规则
- 每个班次包含 1h 休息
- 时间不固定，员工根据忙碌情况自行安排
- **系统不需排进时间表**，仅在工时计算时减掉 1h

### 排班硬约束（从真实数据归纳）
- 每天恰好 6 人在岗 + 1 人 OFF
- 每个员工每周恰好 OFF 1 天
- 每天至少 2 人 FULL（保证开店收店）
- 周末（周五/六/日）通常 3 人 FULL
- 每天必须覆盖 07:45 开店 + 20:15 收班
- 同时段需 ≥2 前台 + ≥2 厨房（人手紧时灵活）

### 临时换班
- 现行：群里再发消息
- v1 范围：不做特殊功能，店长在工具里直接修改即可

---

# 2. 项目目标

## 2.1 核心目标

> 为店长提供一个**类飞书智能多维表格**的可视化排班工具，替代纯文字工作流，让排班从「写小作文」变成「点选填表」。

## 2.2 成功指标

| 维度 | MVP 完成的标志 |
|------|--------------|
| 功能 | 店长能在工具里编辑下一周排班并导出 PNG 发群 |
| 体验 | 编辑一周排班的总用时 < 当前文字编排用时 |
| 数据 | 每人当周工时（含 OT）自动统计、不再手算 |
| 部署 | 店长打开浏览器输入网址即可使用，无需安装 |

## 2.3 非目标（v1 明确不做）

- ❌ 员工自助查看 / 登录
- ❌ 工资计算
- ❌ 排班自动推荐 / 算法
- ❌ 微信小程序版本
- ❌ 多店铺支持
- ❌ 通知 / 提醒推送

---

# 3. 技术路径

## 3.1 选型

| 层 | 选型 | 理由 |
|----|------|------|
| 前端框架 | Next.js 14（App Router）+ TypeScript | 行业主流，简历价值高，AI 生成质量好 |
| 样式 | Tailwind CSS | vibe coding 友好，AI 写得规范 |
| UI 组件 | shadcn/ui | 现代风格，类飞书观感的快速路径 |
| 数据库 | Supabase（Postgres，免费档） | 真数据库，零运维 |
| 数据访问 | Supabase JS Client | 前端直连，无需自建 API |
| 部署 | Vercel（免费档） | Git push 自动部署，免费域名 `xxx.vercel.app` |
| 截图导出 | html-to-image | 把 DOM 节点导成 PNG |
| 版本控制 | Git + GitHub | 必备 |

## 3.2 不选什么及为什么

- ❌ Streamlit：生成不出类飞书的精致 UI
- ❌ 纯前端 + localStorage：换设备数据丢失，简历价值低
- ❌ 微信小程序：学习曲线陡，不适合首个 vibe-coding 项目
- ❌ Firebase：相对 Supabase，SQL 思维更通用，且 Supabase 在中文社区资料齐全

---

# 4. 架构设计

## 4.1 数据模型

```sql
-- 员工
create table staff (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  role        text not null check (role in ('FRONT','KITCHEN')),
  is_head     boolean default false,
  active      boolean default true,
  created_at  timestamptz default now()
);

-- 班次记录（一行 = 某员工某天的班）
create table shifts (
  id              uuid primary key default gen_random_uuid(),
  staff_id        uuid references staff(id) on delete cascade,
  date            date not null,
  shift_type      text not null check (
    shift_type in ('FULL','EARLY','MID_A','MID_B','LATE','OFF','FLEX')
  ),
  custom_start    time,         -- 仅 FLEX 用
  custom_end      time,         -- 仅 FLEX 用
  note            text,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now(),
  unique(staff_id, date)         -- 同一员工同一天只能一个班次
);

create index idx_shifts_date on shifts(date);
```

## 4.2 班次模板（代码常量，不入库）

```typescript
// lib/constants.ts
export const SHIFT_TYPES = {
  FULL:  { label: 'FULL',         start: '07:45', end: '20:15', work: 11.5, ot: 3.5  },
  EARLY: { label: '7:45-4:45',    start: '07:45', end: '16:45', work: 8,    ot: 0    },
  MID_A: { label: '9:30-8:15',    start: '09:30', end: '20:15', work: 9.75, ot: 1.75 },
  MID_B: { label: '10:00-8:15',   start: '10:00', end: '20:15', work: 9.25, ot: 1.25 },
  LATE:  { label: '11:15-8:15',   start: '11:15', end: '20:15', work: 8,    ot: 0    },
  OFF:   { label: 'OFF',          work: 0,    ot: 0    },
  FLEX:  { label: 'Custom',       work: null, ot: null }
} as const;
```

## 4.3 UI 视图

### 视图 A：Day-by-Slot（主编辑视图，类飞书 Calendar 视图）

按天展示每个班次的"槽位"，店长点 `[+ Add Person]` 选员工加入。

```
┌─ Monday 11/5 ─────────────────────────┐
│ 🕖 FULL (07:45-20:15)    [+ Add]     │
│   • Aye Aye  [KITCHEN]  ⤬             │
│   • Chen     [KITCHEN]  ⤬             │
│ 🕖 EARLY (07:45-16:45)   [+ Add]     │
│   • Zi Shan  [FRONT]    ⤬             │
│   • Sin Yi   [FRONT]    ⤬             │
│ 🕘 MID_B (10:00-20:15)   [+ Add]     │
│   • Sork Hwa [FRONT]    ⤬             │
│ 🕚 LATE  (11:15-20:15)   [+ Add]     │
│   • Byron    [KITCHEN]  ⤬             │
│ 💤 OFF                   [+ Add]     │
│   • Koko     [KITCHEN]  ⤬             │
│ ─────────────────────────────────────│
│ 在岗: 前台 3 / 厨房 3                  │
└────────────────────────────────────────┘
```

### 视图 B：Matrix（员工 × 7 天，类飞书表格视图）

```
        Mon   Tue   Wed   Thu   Fri   Sat   Sun   工时
Sork Hwa MID_B EARLY EARLY EARLY OFF   MID_B FULL  ...
Sin Yi   EARLY EARLY EARLY LATE  FULL  EARLY OFF   ...
...
```

用于：周总览、PNG 导出基于此视图渲染。

### 视图 C：员工管理页

简单 CRUD：增删改员工，设置 role 和 is_head。

## 4.4 项目目录结构

```
coffee-schedule/
├── README.md
├── CLAUDE.md                    # ← 本 spec 的副本，给 Claude Code 看
├── package.json
├── .env.local                   # Supabase 密钥（不进 git）
├── .gitignore
├── app/
│   ├── layout.tsx
│   ├── page.tsx                 # 主页 = Day-by-Slot 视图
│   ├── matrix/page.tsx          # Matrix 周视图
│   └── staff/page.tsx           # 员工管理
├── components/
│   ├── DaySlotView.tsx
│   ├── MatrixView.tsx
│   ├── ShiftSlot.tsx
│   ├── PersonPicker.tsx
│   ├── StaffForm.tsx
│   ├── WeekNavigator.tsx
│   └── ExportButton.tsx
├── lib/
│   ├── supabase.ts
│   ├── constants.ts             # SHIFT_TYPES
│   ├── types.ts
│   └── utils/
│       ├── date.ts
│       └── hours.ts             # 工时/OT 计算
└── supabase/
    └── schema.sql
```

---

# 5. MVP 范围（P0 / P1 / P2）

## 5.1 P0（必须，第一版上线包含）

| # | 功能 | 验收标准 |
|---|------|---------|
| 1 | 员工 CRUD | 能增删改员工，role 必填 |
| 2 | Day-by-Slot 视图 | 7 天可切换，每天显示 6 个班次槽位 + OFF |
| 3 | 加人到班次 | 点 + 弹出员工列表，多选添加 |
| 4 | 移除人 | 点员工旁 ⤬ 移除 |
| 5 | FLEX 班次 | 选 FLEX 时弹出时间输入 |
| 6 | 每日在岗统计 | 显示前台 X / 厨房 Y |
| 7 | 每周工时合计 | 每人本周总工时 + OT，OT 高亮 |
| 8 | Matrix 周视图 | 与 Day 视图共享同一份数据 |
| 9 | PNG 导出 | 导出 Matrix 视图为图片 |
| 10 | 周导航 | 上一周 / 本周 / 下一周 |
| 11 | Vercel 部署 | 公网链接，店长能直接访问 |

## 5.2 P1（v2 再做）

- 复制上周排班作为本周模板
- 配置校验提醒（每日 6+1 人、每周 1 OFF、≥2 前台、≥2 厨房）
- 导出文本（WhatsApp 格式）作为 PNG 之外的备选
- 暗色主题

## 5.3 P2（v3 或不做）

- 拖拽换班
- 员工自助查看（公开链接 + 仅显示自己）
- 请假 / 不可用预录入
- 多店铺

---

# 6. 行动计划（4 周）

## Week 1：地基（环境 + 部署 + Hello World）

**目标**：把空壳项目部署到 Vercel，访问域名能看到 hello。

- [ ] 装 Node.js 20+、pnpm（或 npm）
- [ ] 用 `create-next-app` 起项目，启用 TS + Tailwind + App Router
- [ ] `git init` + 推 GitHub
- [ ] 接 Vercel，验证自动部署
- [ ] 注册 Supabase，建空项目，把 URL + anon key 填入 `.env.local`
- [ ] 装 shadcn/ui，跑通一个 Button 组件

**Week 1 第一句 Prompt（给 Claude CLI）**：
> 我要在当前目录开一个 Next.js 14 项目，用 TypeScript、Tailwind、App Router、ESLint、src 目录结构。请：(1) 用 create-next-app 起项目；(2) 装 shadcn/ui 并初始化；(3) 给我一个能跑的 hello 页面。完成后告诉我下一步要做什么。

## Week 2：UI 骨架（Day 视图 + Matrix 视图，数据写死）

**目标**：UI 都能看，但数据是 mock 的。

- [ ] 实现 `DaySlotView`：硬编码一天的 6 槽位 + OFF
- [ ] 实现 `MatrixView`：员工 × 7 天表格
- [ ] 实现 `WeekNavigator`：左右切换周
- [ ] 实现 `PersonPicker`：弹窗多选员工
- [ ] 用 mock data 验证两个视图都显示正常

## Week 3：接 Supabase（数据持久化）

**目标**：数据真存数据库，刷新不丢。

- [ ] 跑 `supabase/schema.sql` 建表
- [ ] 实现 staff CRUD 页面
- [ ] 把 DaySlotView / MatrixView 改成读真实数据
- [ ] 实现"加人到班次"写入 `shifts` 表
- [ ] 实现"移除人"删除记录
- [ ] 实现 FLEX 班次（custom_start/custom_end）

## Week 4：工时统计 + 导出 + 交付

**目标**：店长可以真用，并发 PNG 给员工。

- [ ] 实现 `lib/utils/hours.ts`：每人每周工时 + OT 计算
- [ ] Matrix 视图右侧加工时列
- [ ] Day 视图底部加在岗统计
- [ ] 装 `html-to-image`，做 PNG 导出按钮
- [ ] 给店长试用，收 3 条反馈
- [ ] 修反馈、再部署

## 交付后（持续）

- 写 `decisions.md` 记录每个技术选择和原因（面试讲故事用）
- 把 P1 功能逐个加进去
- 整理项目 README + 截图 + 部署链接 → 加到简历

---

# 7. 关键约束 / 给 Claude CLI 的工作准则

> [!important] 给 Claude CLI 的指令
> 1. 我是 vibe-coding 新手，每一步**解释你在做什么、为什么这样做**
> 2. **不要超出当前 Week 的范围**做事，超出的功能记录在 TODO，不要先写
> 3. 改动较多时，**先描述方案让我确认**，再动代码
> 4. 涉及环境变量 / 密钥时，**只让我填，不要把密钥写进代码**
> 5. 每个 Week 结束时，让我做一次提交（git commit），并起合理的 message
> 6. 数据模型和班次常量是本文档第 4 节定义的，**不要私自更改**，要改就跟我商量

---

# 8. 待确认问题（开发期可继续推进）

- [ ] FULL 班 OT 是 3.5h 还是 4h？（影响 SHIFT_TYPES.FULL.ot 一处常量）
- [ ] 排班生效后是否需要"已发布 / 草稿"状态区分？（v1 假设直接生效）
- [ ] 是否需要中英文切换？（v1 默认英文 UI）

---

# 9. 文档版本

| 日期 | 版本 | 变更 |
|------|------|------|
| 2026-05-10 | v1.0 | 初版，基于与店长的访谈 + 真实排班样本 |
