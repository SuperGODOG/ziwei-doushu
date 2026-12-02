<div align="center">

<img src="assets/ziwei-banner.png" alt="紫微斗数 AI 解盘技能" width="100%" style="max-width: 860px; border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.15);" />

# 🔮 紫微斗数 AI 解盘引擎 (Zi Wei Dou Shu AI Agent Skill)

### *工业级确定性排盘内核 · 维基文库 8.6 万字原典存底 · 零幻觉结构化解盘*

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-blue.svg?style=flat-square" alt="License" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-%3E%3D18.0.0-339933.svg?style=flat-square&logo=node.js" alt="Node Version" /></a>
  <a href="https://github.com/SylarLong/iztro"><img src="https://img.shields.io/badge/Engine-iztro%20v2.5+-FF6B6B.svg?style=flat-square" alt="Engine" /></a>
  <a href="#-目录与知识库架构"><img src="https://img.shields.io/badge/Classics-86%2C304%20Chars%20(Wiki)-orange.svg?style=flat-square" alt="Classics" /></a>
  <a href="#-目录与知识库架构"><img src="https://img.shields.io/badge/References-14%20Modules%20(168%20Matrix)-4BC51D.svg?style=flat-square" alt="Knowledge Base" /></a>
  <a href="#-系统工程架构-architecture"><img src="https://img.shields.io/badge/Anti--Hallucination-HARD--GATE%20100%25-9cf.svg?style=flat-square" alt="Zero Hallucination" /></a>
  <a href="#2-作为-agent-skill-接入各大-ai-平台"><img src="https://img.shields.io/badge/Platform-Antigravity%20%7C%20Claude%20Code%20%7C%20Cursor%20%7C%20Hermes-8A2BE2.svg?style=flat-square" alt="Platform" /></a>
  <a href="https://github.com/SuperGODOG/ziwei-doushu/pulls"><img src="https://img.shields.io/badge/PRs-Welcome-brightgreen.svg?style=flat-square" alt="PRs Welcome" /></a>
</p>

[✨ 核心特性](#-核心硬核特性-features) · [⚡ 快速上手](#-极速上手-quick-start) · [📜 权威底本核验](#-权威典籍真伪核验说明-truthfulness-proof) · [🧪 测试覆盖](#-自动化测试验证-testing)

</div>

---

> 💡 **定位声明**：本项目不仅是一份专供大模型（Claude 3.7 / GPT-4o / DeepSeek / Gemini 等）调用的**高阶 Agent Skill**，更是一套集成了 **iztro 本地确定性排盘引擎** 与 **明代《紫微斗数全书》全三卷纯文本权威证据链** 的全栈闭环系统。
> 彻底解决传统 AI 算命“**排盘需跳转第三方断头路**”与“**缺乏事实底本虚空编造幻觉**”两大工业级痛点。

---

## ⚡ 3 秒看懂：终端排盘实机演示

无需打开任何浏览器或第三方网站，在项目根目录下输入生辰，秒级输出专业排盘数据：

```bash
# 输入公历生辰与时辰（支持 0-23 整数小时、HH:MM 或 地支“早子/子/丑/.../亥/晚子”）
# 可选附加 --year <年份> 或 --horoscope <YYYY-MM-DD> 同步输出大限/流年/小限/流月与四化
node scripts/chart.js --solar "1995-10-24" --time "寅" --gender "男" --year 2026 --format markdown
```

<details open>
<summary><b>🔥 点击展开：查看秒级生成的标准命盘终端实况</b></summary>

```markdown
### 紫微斗数排盘结果

- **公历**：1995-10-24 (寅时)
- **农历**：一九九五年九月初一
- **八字干支**：乙亥 丙戌 戊子 甲寅
- **基本命格**：水二局 | 命主：廉贞 | 身主：天机
- **来因宫**：父母 (乙酉)
- **生年四化**：禄[天机·官禄] 权[天梁·命宫] 科[紫微·仆役] 忌[太阴·财帛]
- **排盘口径**：正月初一换年 | 晚子时(23:00-24:00)归次日安星 | 闰月分半(≤15归本月/>15归下月) | 未校正真太阳时

| 宫位 | 宫干地支 | 长生 | 主星 (亮度/四化) | 辅煞星曜 (亮度/四化) | 重要杂曜 | 大限区间 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 迁移 | 戊寅 | 病 | 空宫 | 右弼 陀罗[陷] | 孤辰 | 62-71岁 |
| 疾厄 | 己卯 | 衰 | 天府[得] | 禄存 | 天使 | 52-61岁 |
| 财帛 | 庚辰 | 帝旺 | 太阴[陷](忌) | 擎羊[庙] | 红鸾 | 42-51岁 |
| 子女 | 辛巳 | 临官 | 廉贞[陷] 贪狼[陷] | 天马 | 天刑 | 32-41岁 |
| 夫妻 | 壬午 | 冠带 | 巨门[旺] | 文曲[陷] | 截路 | 22-31岁 |
| 兄弟 | 癸未 | 沐浴 | 天相[得] | - | 华盖 空亡 | 12-21岁 |
| 命宫 **[命宫]** | 甲申 | 长生 | 天同[旺] 天梁[陷](权) | 文昌[得] 天钺 | - | 2-11岁 |
| 父母 [来因] | 乙酉 | 养 | 武曲[利] 七杀[旺] | 地空 | 天姚 旬空 | 112-121岁 |
| 福德 | 丙戌 | 胎 | 太阳[不] | - | 天喜 寡宿 | 102-111岁 |
| 田宅 | 丁亥 | 绝 | 空宫 | 火星[利] | - | 92-101岁 |
| 官禄 **[身宫]** | 戊子 | 墓 | 天机[庙](禄) | 左辅 天魁 铃星[陷] | 咸池 | 82-91岁 |
| 仆役 | 己丑 | 死 | 紫微[庙](科) 破军[旺] | 地劫 | 天伤 | 72-81岁 |

#### 运限推算（目标：2026年 | 虚岁 32 岁）

- **当前大限**：落本命子女 [宫干支 辛巳，32-41岁] | 四化：禄[巨门·夫妻] 权[太阳·福德] 科[文曲·夫妻] 忌[文昌·命宫]
  - 大限重点宫职：大限夫妻→本命疾厄(己卯) | 大限财帛→本命仆役(己丑) | 大限疾厄→本命官禄(戊子) | 大限官禄→本命父母(乙酉)
- **流年太岁**：丙午年 → 落本命夫妻 [宫干支 壬午] | 四化：禄[天同·命宫] 权[天机·官禄/生年禄] 科[文昌·命宫] 忌[廉贞·子女]
  - 流年重点宫职：流年夫妻→本命财帛(庚辰) | 流年财帛→本命迁移(戊寅) | 流年疾厄→本命仆役(己丑) | 流年官禄→本命福德(丙戌)
- **当年小限**：落本命命宫 [宫干支 甲申]
```
</details>

---

## 🌟 核心硬核特性 (Features)

<div align="center">

| 特性 | 传统 AI 解盘 Prompt / GPTs | 本项目 (`ziwei-doushu`) |
| :--- | :--- | :--- |
| **排盘体验** | ❌ 无法排盘，勒令用户前往第三方网站排好后贴回 | ✅ **本地封装 iztro 引擎**，提供 CLI 与 API，秒级排盘 |
| **知识真实性** | ❌ 大模型训练集记忆，书名、赋文、断语大量幻觉 | ✅ **物理存底明代《紫微斗数全书》全三卷 8.6 万字原典** |
| **星曜亮度表** | ❌ 简略或缺失，频繁出现“亮度未知”或前后矛盾 | ✅ **补齐 14 主星在 12 地支全部 168 个绝对亮度矩阵** |
| **防幻觉机制** | ❌ 仅靠 Prompt 软约束，长文本下迅速遗忘 | ✅ **`<HARD-GATE>` 物理强路由**，不读 reference 不答 |
| **流派架构** | ❌ 杂糅无章，将凶煞当吉化，断语信口开河 | ✅ **三合 70% + 钦天 5% + 河洛 10% + 飞星 15%** 权重分立 |
| **实占细节纠偏** | ❌ 夫妻宫见辅弼误判大吉、破军火星误判既济 | ✅ **严格纠正实占铁律**（辅弼单星婚变、正统流年斗君算法） |

</div>

---

## 🏛️ 系统工程架构 (Architecture)

本项目采用**“确定性排盘 ➔ 原典证据库 ➔ 物理门禁路由 ➔ 结构化解盘”**的透明可审计链路：

```mermaid
flowchart TD
    subgraph Input ["1. 用户输入端"]
        U1["用户生辰 (公历/农历 + 时辰 + 性别)"]
        U2["已有命盘数据 (文本/JSON)"]
    end

    subgraph Engine ["2. 确定性排盘层 - iztro 内核"]
        U1 --> Script["scripts/chart.js<br/>封装 iztro 开源排盘引擎"]
        Script --> AstrolabeJSON["结构化命盘 JSON<br/>十二宫 / 星曜绝对亮度 / 生年四化 / 来因宫 / 大限"]
        U2 --> AstrolabeJSON
    end

    subgraph Evidence ["3. 权威事实依据层 - source_books/"]
        RawWiki["维基文库明代《紫微斗数全书》<br/>三卷 8.6 万字原典纯文本存底"]
        IztroSpec["iztro 官方星曜映射数据<br/>14 主星在 12 宫 168 个绝对亮度"]
        QintianSpec["华山钦天门四化体系<br/>六内我宫自立 / 六外他宫他荫"]
    end

    subgraph Knowledge ["4. 结构化规则知识库 - references/"]
        Refs["14 大核心专题规则模块<br/>• shisi-zhuixing.md (168绝对亮度矩阵)<br/>• geju.md (附带原典赋文出处证据链)<br/>• sihua.md (来因宫自立他立人事定位)<br/>• hunyin.md (夫妻宫左右单星婚变纠偏)<br/>• daxian-liunian.md (正统流年斗君诀)"]
    end

    RawWiki --> Refs
    IztroSpec --> Refs
    QintianSpec --> Refs

    subgraph Core ["5. Agent 推演与防幻觉中枢"]
        AstrolabeJSON --> Gate["HARD-GATE 物理强制门禁"]
        Gate -->|"按问题领域检索"| ReadDoc["物理调阅对应 reference 规则<br/>严禁未经阅读凭空推演"]
        Refs -.-> ReadDoc
        ReadDoc --> Pipeline["五步综合解盘工作流<br/>1. 命身三方四正基盘 (70%)<br/>2. 星曜综合互动 (吉煞生克)<br/>3. 格局三层纯度核验 (必备/破格)<br/>4. 时空运势推算 (大限/斗君)<br/>5. 钦天/河洛交叉验证 (30%)"]
        Pipeline --> FinalReport["零幻觉、字字有据的专业解盘报告"]
    end
```

---

## 📁 目录与知识库架构

```text
ziwei-doushu/
├── SKILL.md                    ← 技能中枢：工作流指令 + 决策路由 + 输出规范
├── README.md                   ← 本说明文件（含 SEO 结构化元数据）
├── SEO_TOPICS.md               ← 搜索引擎收录优化与 GitHub 标签设置指南
├── package.json                ← 依赖声明 (iztro)
├── .github/workflows/
│   ├── ci.yml                  ← 自动化完整性与排盘冒烟测试工作流
│   └── pages.yml               ← MkDocs 文档站点构建与发布工作流
├── scripts/
│   ├── chart.js                ← 工业级前置排盘脚本 (公历/农历/早晚子时/长生/流年运限)
│   ├── extract_refs.js         ← 按命盘动态切片检索脚本 (单次调用出盘+命中规则切片，省 60%-75% Token)
│   ├── build_references.py     ← 168 主星绝对亮度矩阵生成脚本
│   ├── test_integrity.py       ← 自动化集成测试套件 (排盘、切片、数理与跨文件一致性校验)
│   └── seo_ping.sh             ← 搜索引擎主动 Ping 抓取通知脚本
├── source_books/               ← 权威古籍原文纯文本（维基文库官方 API 下载存底）
│   ├── quanshu_juan1.txt       ← 卷一：罗序、太微赋、形性赋、星垣论、诸星问答论
│   ├── quanshu_juan2.txt       ← 卷二：安身命例、十二宫位安星诀、诸星得垣失度表
│   └── quanshu_juan3.txt       ← 卷三：谈星要论、人命入格格诀、大限小限运限
└── references/                 ← 结构化知识库（解盘时按需物理检索）
    ├── shier-gong.md           十二宫位详解（含空宫借对、羊陀夹忌必夹禄存）
    ├── shisi-zhuixing.md       十四主星详解（14主星在12地支 168 绝对亮度阵列）
    ├── fuzhu-xing.md           辅曜吉曜（左右、昌曲、魁钺、禄马）
    ├── sha-xing.md             六煞星（羊陀火铃空劫、生克制化）
    ├── sihua.md                四化飞星（天干四化表、来因宫六内自立六外他立）
    ├── geju.md                 格局分析（赋文原典出处、剔除伪破格）
    ├── daxian-liunian.md       大限流年推算（正统流年斗君算法）
    ├── hunyin.md               婚姻感情专题（夫妻宫辅弼单星二婚警示）
    ├── shiye-caifu.md          事业财富专题（财帛/官禄/田宅财库）
    ├── jiankang.md             疾厄健康专题（星曜五行病灶与运势应期）
    ├── heluo-guaxiang.md       河洛卦象分析（一六共宗、六条线、气数位）
    ├── qintian-sihua.md        钦天四化分析（体用向心离心自化）
    ├── wuxing-shengke.md       五行生克分析（纠正破军火星水火既济伪说）
    └── xingqing-mingli.md      正星星情论与历代名人命例
```

---

## 🚀 极速上手 (Quick Start)

### 1. 独立使用：本地直接排盘

克隆项目并安装依赖：

```bash
git clone https://github.com/SuperGODOG/ziwei-doushu.git
cd ziwei-doushu
npm install

# 1. 命令行排盘 (支持公历/农历、23点晚子时、--year/--horoscope 运限推算)
node scripts/chart.js --solar "1995-10-24" --time "寅" --gender "男" --year 2026 --format markdown

# 2. 一步排盘 + 按命盘动态切片抽取命中规则（Agent 高效模式）
node scripts/extract_refs.js --solar "1995-10-24" --time "寅" --gender "男" --year 2026 --topic shiye

# 3. 导出纯 JSON（供第三方系统或 Agent 解析）
node scripts/chart.js --solar "1995-10-24" --time "14:30" --gender "男" --format json

# 4. 查看完整参数支持（含 --time-index、--leap、--horoscope）
node scripts/chart.js --help
```

### 2. 作为 Agent Skill 接入各大 AI 平台

> 💡 **提示**：克隆为 Skill 后，请在对应目录执行一次 `npm install` 安装排盘引擎依赖，即可完全免配置运行。

#### 🟢 Google Antigravity CLI / Gemini CLI
```bash
# 全局安装（所有工作区通用）
git clone https://github.com/SuperGODOG/ziwei-doushu.git ~/.gemini/config/skills/ziwei-doushu
cd ~/.gemini/config/skills/ziwei-doushu && npm install

# 或项目级安装
git clone https://github.com/SuperGODOG/ziwei-doushu.git .agents/skills/ziwei-doushu
cd .agents/skills/ziwei-doushu && npm install
```

#### 🟣 Claude Code
```bash
git clone https://github.com/SuperGODOG/ziwei-doushu.git ~/.claude/skills/ziwei-doushu
cd ~/.claude/skills/ziwei-doushu && npm install
```

#### 🟠 Hermes Agent
```bash
git clone https://github.com/SuperGODOG/ziwei-doushu.git ~/.hermes/skills/ziwei-doushu
cd ~/.hermes/skills/ziwei-doushu && npm install
```

#### 🔵 Cursor / Windsurf / Aider
在 Agent System Prompt 或 Rules 设置中直接引用 `SKILL.md`，并将 `references/` 目录加入检索上下文。

---

## 🛡️ 权威典籍真伪核验说明 (Truthfulness Proof)

我们坚信：**严谨的命理工程学容不得半点玄虚与伪造。** 本项目所有断语与赋文均有据可依，任何开发者与学者均可在本地自由验证：

<details>
<summary><b>📖 点击展开：如何与维基文库逐字核验原典纯文本？</b></summary>

1. **查看本地存底文本**：
   ```bash
   head -n 35 source_books/quanshu_juan1.txt
   ```
2. **在线对照官方公有领域原文**：
   直接访问 [维基文库《紫微斗数全书》卷一](https://zh.wikisource.org/wiki/紫微斗數全書/卷一)，对比《太微赋》《骨髓赋》与《诸星问答论》，字符与段落 100% 吻合。
3. **核验 168 宫位亮度矩阵**：
   查阅 `references/shisi-zhuixing.md`，14 主星在 12 地支的 168 亮度矩阵与 `iztro` 官方 `STARS_INFO` 100% 严格对齐（确保实盘输出零偏差），星曜五行、南斗星次与星情断语则溯源至 `source_books/quanshu_juan1.txt`《诸星问答论》等原典。

</details>

---

## 🧪 自动化测试验证 (Testing)

运行自带的自动化集成测试套件，核验知识库完整性与规则逻辑：

```bash
python3 scripts/test_integrity.py
```

**测试覆盖率输出**：
```text
=== 1. Checking source_books ===
source_books OK: Juan1=67877B, Juan2=106915B, Juan3=36899B (Total=211691B)
=== 2. Testing scripts/chart.js execution & invariants ===
chart.js OK: Solar=1998-05-18, Laiyin=财帛, Hour23=晚子时, Horoscope=OK
=== 3. Checking references/shisi-zhuixing.md (168 matrix vs iztro) ===
shisi-zhuixing.md 168 matrix (0/168 diffs) & star ranks OK!
=== 4. Checking shier-gong.md & jiankang.md triads & clamping ===
shier-gong.md & jiankang.md 12-palace triads & clamping OK!
=== 5. Checking references/geju.md schema & neutral/malefic split ===
geju.md schema & patches OK!
=== 6. Checking sihua.md & qintian-sihua.md vs iztro 10-stem table ===
sihua.md & qintian-sihua.md 10-stem alignment with iztro OK!
=== 7. Checking hunyin, shiye-caifu, wuxing, heluo, daxian, fuzhu ===
Domain references checks OK!
=== 8. Checking xingqing-mingli.md 14 stars & verifying all celebrity charts ===
xingqing-mingli.md 14 stars & 32 celebrity charts 100% verified against iztro!
=== 9. Checking scripts & README hygiene ===
Repo hygiene OK!
ALL INTEGRATION AND CONSISTENCY TESTS PASSED! 100% VERIFIED!
```

---

## 🌐 搜索引擎收录加速 (SEO)

本项目内置面向搜索引擎的结构化元信息与收录工具：

- **本地一键 Ping 脚本**：运行 `./scripts/seo_ping.sh` 可向搜索引擎网关发起更新提醒。
- **仓库标签与权重优化**：详细配置指引请参阅 [SEO_TOPICS.md](SEO_TOPICS.md)。

---

## 📄 开源许可证与免责声明

- 本项目代码部分遵循 **MIT License**；
- 知识库与古籍整理部分遵循 **[CC BY-NC-SA 4.0](LICENSE)** 国际许可协议；
- **免责声明**：紫微斗数是中国传统星命文化遗产，本模型推演结果仅供传统文化研究、人生节奏复盘与决策参考，不构成任何医疗、法律或重大财务投资之强制依归。

---

<div align="center">

**⭐ 如果本项目对您的 Agent 构建或斗数研究有所启发，欢迎点个 Star 支持开源！**

</div>

<!-- Schema.org JSON-LD for Google & Bing Crawlers -->
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  "name": "ziwei-doushu",
  "alternateName": "紫微斗数 AI 解盘技能与排盘引擎",
  "description": "权威正统紫微斗数 AI 解盘引擎与 Agent Skill。内置 iztro 确定性秒级排盘内核，物理存底明代《紫微斗数全书》全三卷 8.6 万字原典。零幻觉、字字有据。原生适配 Google Antigravity、Claude Code、Hermes、Cursor。",
  "codeRepository": "https://github.com/SuperGODOG/ziwei-doushu",
  "programmingLanguage": ["JavaScript", "Python", "Markdown"],
  "runtimePlatform": "Node.js >= 18",
  "license": "https://creativecommons.org/licenses/by-nc-sa/4.0/",
  "keywords": [
    "ziwei-doushu",
    "purple-star-astrology",
    "chinese-astrology",
    "iztro",
    "ai-agent",
    "agent-skill",
    "claude-code",
    "antigravity",
    "fortune-telling",
    "zero-hallucination"
  ]
}
</script>
