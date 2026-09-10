# GitHub 仓库 SEO 检索与搜索引擎收录终极配置指南

本指南专为将本项目推向 Google、Bing、Baidu 等搜索引擎首页而设计。GitHub 原生拥有高达 96+ 的 Domain Authority（域名权威值），只要配置得当，几天内即可被搜索引擎收录并获得极高关键词排名。

---

## 1. GitHub 仓库 "About" 页面设置（权重最高）

进入您的 GitHub 仓库主页，点击右上角 ⚙️（Edit repository details）：

### Description（仓库一句话简介，限制 350 字符）
> **中文推荐**：
> 🔮 权威正统紫微斗数 AI 解盘引擎与 Agent Skill。内置 iztro 确定性秒级排盘内核，物理存底明代《紫微斗数全书》全三卷 8.6 万字原典。零幻觉、字字有据。原生适配 Google Antigravity、Claude Code、Hermes、Cursor。
>
> **英文推荐**：
> 🔮 The authoritative Zi Wei Dou Shu (Purple Star Astrology) AI Agent Skill. Powered by deterministic iztro engine & authentic Ming-dynasty classics. Zero hallucination. Works seamlessly with Antigravity, Claude Code, Cursor & LLM agents.

### Website（外部链接）
填写您的 GitHub Pages 网址（若开启），或直接留空，或填写维基文库底本：
`https://zh.wikisource.org/wiki/紫微斗數全書`

---

## 2. 精选 20 个高权重 GitHub Topics（标签列表）

在 GitHub 仓库设置的 **Topics** 输入框中，逐个添加以下标签（已达 GitHub 20 个标签上限，覆盖全行业热搜词）：

```text
ziwei-doushu
purple-star-astrology
chinese-astrology
astrology
iztro
agent-skill
ai-agent
claude-code
antigravity
gemini-cli
llm
fortune-telling
chinese-metaphysics
horoscope
mcp-server
prompt-engineering
zero-hallucination
knowledge-base
qintian-sihua
astrolabe
```

---

## 3. 主动通知搜索引擎收录 (Fast-Indexing)

### 方案 A：通过 GitHub Actions 自动通知（已配置）
仓库内已配置 `.github/workflows/indexnow.yml`。每次您将代码 `git push` 到 `main` 分支时，GitHub Action 会全自动向微软 Bing IndexNow API 发起即时收录通知，通常几分钟至几小时内 Bing 蜘蛛就会前来爬取。

### 方案 B：本地终端一键通知
在终端执行：
```bash
./scripts/seo_ping.sh
```

### 方案 C：各大站长平台手动提交（永久权威入口）
1. **Google Search Console**：
   - 访问：`https://search.google.com/search-console`
   - 在顶部“检查任何网址”中输入您的仓库 URL：`https://github.com/SuperGODOG/ziwei-doushu`
   - 点击“请求编入索引”按钮，一般 24~48 小时即可进入谷歌搜索库。
2. **Bing Webmaster Tools（必应站长平台）**：
   - 访问：`https://www.bing.com/webmasters`
   - 点击“URL 提交”，直接粘贴您的仓库链接，秒级通过。

---

## 4. README 中的 Schema.org 结构化数据说明

本项目 `README.md` 已在底部内嵌了符合 Google Search Central 标准的 JSON-LD 结构化数据 (`SoftwareSourceCode`)。当 Googlebot 爬取该页面时，能够直接读取项目的代码库名称、功能定位、适用平台与作者信息，有助于在搜索结果中呈现富文本卡片（Rich Results）。
