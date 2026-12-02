#!/usr/bin/env node

/**
 * scripts/extract_refs.js
 * 按当前命盘动态切片检索脚本：
 * 根据排盘命中的主星、辅煞、三方四正、空宫借对、夹宫与格局候选，
 * 从 references/*.md 原文精准抽取所需段落，大幅降低 Agent 上下文 Token 占用。
 * （泛问某星情或无命盘时，仍回退直接读取对应 references/*.md 原文件。）
 */

const fs = require("fs");
const path = require("path");
const {
  validateSolarDate,
  validateLunarDate,
  parseTimeIndex,
  parseGender,
  computeChart,
  formatChartMarkdown
} = require("./chart");

const ROOT_DIR = path.dirname(__dirname);
const REFS_DIR = path.join(ROOT_DIR, "references");

const S2T_MAP = {
  "机": "機", "阳": "陽", "贞": "貞", "阴": "陰", "贪": "貪", "门": "門",
  "杀": "殺", "军": "軍", "辅": "輔", "钺": "鉞", "禄": "祿", "马": "馬",
  "罗": "羅", "铃": "鈴", "宫": "宮", "财": "財", "迁": "遷", "业": "業",
  "仆": "僕", "权": "權", "来": "來", "双": "雙", "辉": "輝", "兰": "蘭"
};

function toTrad(str) {
  return String(str || "").split("").map(c => S2T_MAP[c] || c).join("");
}

function normPalaceName(name) {
  const s = String(name || "").trim().replace(/[宫宮]$/, "");
  const alias = {
    "命": "命宫", "兄弟": "兄弟", "夫妻": "夫妻", "子女": "子女",
    "财帛": "财帛", "財帛": "财帛", "疾厄": "疾厄", "迁移": "迁移", "遷移": "迁移",
    "交友": "仆役", "仆役": "仆役", "僕役": "仆役", "奴仆": "仆役", "奴僕": "仆役",
    "官禄": "官禄", "官祿": "官禄", "事业": "官禄", "事業": "官禄",
    "田宅": "田宅", "福德": "福德", "父母": "父母"
  };
  return alias[s] || s;
}

const PALACE_TO_SHIER_GONG_H2 = {
  "命宫": "命宮", "兄弟": "兄弟宮", "夫妻": "夫妻宮", "子女": "子女宮",
  "财帛": "財帛宮", "疾厄": "疾厄宮", "迁移": "遷移宮", "仆役": "交友宮（僕役宮）",
  "官禄": "事業宮（官祿宮）", "田宅": "田宅宮", "福德": "福德宮", "父母": "父母宮（相貌宮）"
};

const FUZHU_STARS = new Set(["左辅", "右弼", "文昌", "文曲", "天魁", "天钺", "禄存", "天马"]);
const SHA_STARS = new Set(["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"]);

const refCache = new Map();
function readRef(filename) {
  if (!refCache.has(filename)) {
    refCache.set(filename, fs.readFileSync(path.join(REFS_DIR, filename), "utf8"));
  }
  return refCache.get(filename);
}

/**
 * Extract a markdown section by exact or prefix heading match at specified level (2 or 3).
 */
function extractSection(filename, level, headingPrefix) {
  const lines = readRef(filename).split("\n");
  const prefix = "#".repeat(level) + " ";
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith(prefix)) {
      const title = lines[i].slice(prefix.length).trim();
      if (title === headingPrefix || title.startsWith(headingPrefix)) {
        start = i;
        break;
      }
    }
  }
  if (start === -1) return null;

  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s+/);
    if (m && m[1].length <= level) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join("\n").replace(/\n---\s*$/, "").trim();
}

/**
 * Extract matching rows from a markdown table inside a section.
 */
function extractTableRows(sectionText, keywords) {
  if (!sectionText) return [];
  const rows = [];
  for (const line of sectionText.split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    if (keywords.some(kw => kw && line.includes(kw))) {
      rows.push(line.trim());
    }
  }
  return rows;
}

function getPalaceIdx(palaces, targetName) {
  const norm = normPalaceName(targetName);
  return palaces.findIndex(p => normPalaceName(p.name) === norm);
}

function getTriadIndices(idx) {
  if (idx < 0) return [];
  return [idx, (idx + 6) % 12, (idx + 4) % 12, (idx + 8) % 12];
}

function getPalaceStarNames(p) {
  return {
    majors: p.majorStars.map(s => s.name),
    minors: p.minorStars.map(s => s.name),
    adjs: p.adjectiveStars || []
  };
}

function detectClamping(palaces, idx) {
  if (idx < 0) return [];
  const prev = palaces[(idx + 11) % 12];
  const next = palaces[(idx + 1) % 12];
  const prevStars = new Set([...prev.majorStars, ...prev.minorStars].map(s => s.name));
  const nextStars = new Set([...next.majorStars, ...next.minorStars].map(s => s.name));
  const pairs = [
    ["天魁", "天钺", "魁鉞夾"],
    ["文昌", "文曲", "昌曲夾"],
    ["左辅", "右弼", "輔弼夾"],
    ["擎羊", "陀罗", "羊陀夾"],
    ["火星", "铃星", "火鈴夾"],
    ["地空", "地劫", "空劫夾"]
  ];
  const hits = [];
  for (const [a, b, label] of pairs) {
    if ((prevStars.has(a) && nextStars.has(b)) || (prevStars.has(b) && nextStars.has(a))) {
      hits.push(label);
    }
  }
  return hits;
}

/**
 * Detect candidate patterns from geju.md deterministically against the chart.
 */
function detectPatterns(chart) {
  const palaces = chart.palaces;
  const mingIdx = getPalaceIdx(palaces, "命宫");
  const triadIdx = getTriadIndices(mingIdx);
  const triadPalaces = triadIdx.map(i => palaces[i]);
  const ming = palaces[mingIdx];
  const opp = palaces[(mingIdx + 6) % 12];
  const triOnly = [palaces[(mingIdx + 4) % 12], palaces[(mingIdx + 8) % 12]];

  const hasInPalace = (p, star) =>
    p.majorStars.some(s => s.name === star) ||
    p.minorStars.some(s => s.name === star) ||
    (p.adjectiveStars || []).includes(star);
  const hasMutagenInPalace = (p, mut) =>
    [...p.majorStars, ...p.minorStars].some(s => s.mutagen === mut);

  const triadMajors = new Set(triadPalaces.flatMap(p => p.majorStars.map(s => s.name)));
  const triadMutagens = new Set(
    triadPalaces.flatMap(p => [...p.majorStars, ...p.minorStars].map(s => s.mutagen).filter(Boolean))
  );

  const matched = [];
  const add = (headingPrefix, reason) => {
    if (!matched.some(m => m.heading === headingPrefix)) {
      matched.push({ heading: headingPrefix, reason });
    }
  };

  // 吉格
  if (triadPalaces.some(p => hasInPalace(p, "紫微") && hasInPalace(p, "天府"))) {
    add("紫府同宮格", "命宮三方見紫微天府同宮");
  }
  if (
    (triOnly.some(p => hasInPalace(p, "紫微")) && triOnly.some(p => hasInPalace(p, "天府"))) &&
    !hasInPalace(ming, "紫微") && !hasInPalace(ming, "天府")
  ) {
    add("紫府朝垣格", "紫微、天府於三合拱照命宮");
  }
  const sunPalace = palaces.find(p => hasInPalace(p, "太阳"));
  const moonPalace = palaces.find(p => hasInPalace(p, "太阴"));
  if (
    sunPalace && moonPalace &&
    triadPalaces.includes(sunPalace) && triadPalaces.includes(moonPalace) &&
    ((sunPalace.earthlyBranch === "巳" && moonPalace.earthlyBranch === "酉") ||
      (sunPalace.earthlyBranch === "卯" && moonPalace.earthlyBranch === "亥"))
  ) {
    add("日月同輝格", `太陽(${sunPalace.earthlyBranch})與太陰(${moonPalace.earthlyBranch})並明會照三方`);
  }
  if (triadPalaces.some(p => hasInPalace(p, "武曲") && hasInPalace(p, "贪狼"))) {
    add("武貪格", "命宮三方見武曲貪狼同宮");
  }
  if (["天机", "太阴", "天同", "天梁"].every(s => triadMajors.has(s))) {
    add("機月同梁格", "機、月、同、梁四星會聚命宮三方四正");
  }
  if (triadMajors.has("天府") && triadMajors.has("天相")) {
    add("府相朝垣格", "天府、天相會照命宮三方四正");
  }
  if (triadMutagens.has("禄") && triadMutagens.has("权") && triadMutagens.has("科")) {
    add("三奇嘉會格", "生年祿、權、科齊會命宮三方四正");
  }
  const lucunIdx = palaces.findIndex(p => hasInPalace(p, "禄存"));
  if (lucunIdx >= 0) {
    const lucunP = palaces[lucunIdx];
    const lucunOpp = palaces[(lucunIdx + 6) % 12];
    if (hasMutagenInPalace(lucunP, "禄") || hasMutagenInPalace(lucunOpp, "禄")) {
      add("雙祿交流格", `祿存(${lucunP.name})與生年化祿同宮或對照`);
    }
    if (hasInPalace(lucunP, "天马") || hasInPalace(lucunOpp, "天马")) {
      add("祿馬交馳格", `祿存(${lucunP.name})與天馬同宮或對照`);
    }
    if (hasMutagenInPalace(lucunP, "忌")) {
      add("羊陀夾忌格", `祿存所在${lucunP.name}逢生年化忌`);
    }
  }
  if (
    ming.earthlyBranch === "未" && ming.majorStars.length === 0 &&
    sunPalace && sunPalace.earthlyBranch === "卯" &&
    moonPalace && moonPalace.earthlyBranch === "亥"
  ) {
    add("明珠出海格", "未宮空命，卯日亥月並明照命");
  }
  if (moonPalace && moonPalace.earthlyBranch === "亥" && triadPalaces.includes(moonPalace)) {
    add("月朗天門格", `太陰居亥宮(${moonPalace.name})會照三方`);
  }
  for (const p of palaces) {
    if (hasInPalace(p, "贪狼") && (hasInPalace(p, "火星") || hasInPalace(p, "铃星"))) {
      add("火貪格 / 鈴貪格", `${p.name}見貪狼與火/鈴同宮`);
      break;
    }
  }

  // 開創與中性結構格
  const mingCaiGuan = [ming, ...triOnly];
  const mcgMajors = new Set(mingCaiGuan.flatMap(p => p.majorStars.map(s => s.name)));
  if (mcgMajors.has("七杀") && mcgMajors.has("破军") && mcgMajors.has("贪狼")) {
    add("殺破狼格", "七殺、破軍、貪狼會聚命財官三方");
  }
  if (ming.majorStars.length === 0) {
    add("命無正曜格", `命宮(${ming.earthlyBranch})無主星，須借對宮遷移宮(${opp.majorStars.map(s => s.name).join("、") || "空"})`);
  }

  // 凶格
  const tombPalaces = palaces.filter(p => ["辰", "戌", "丑", "未"].includes(p.earthlyBranch));
  for (const tp of tombPalaces) {
    const tTri = getTriadIndices(palaces.indexOf(tp)).map(i => palaces[i]);
    if (["铃星", "文昌", "陀罗", "武曲"].every(s => tTri.some(p => hasInPalace(p, s)))) {
      add("鈴昌陀武格", `墓宮(${tp.name}·${tp.earthlyBranch})三方交會鈴、昌、陀、武`);
      break;
    }
  }
  for (const p of palaces) {
    if (hasInPalace(p, "天刑") && hasInPalace(p, "地劫")) {
      add("天刑地劫組合", `${p.name}見天刑、地劫同宮`);
      break;
    }
  }
  const mingClamps = detectClamping(palaces, mingIdx);
  if (mingClamps.includes("火鈴夾")) {
    add("火鈴夾命格", "火星、鈴星分夾命宮兩側");
  }
  if ((hasInPalace(ming, "地空") && hasInPalace(ming, "地劫")) || mingClamps.includes("空劫夾")) {
    add("空劫入命格", "命宮見地空、地劫同守或相夾");
  }
  const jiInfo = chart.sihua && chart.sihua["忌"];
  if (jiInfo && jiInfo.star === "巨门" && ["命宫", "迁移", "夫妻", "福德"].includes(normPalaceName(jiInfo.palace))) {
    add("巨門化忌凶象", `巨門生年化忌落${jiInfo.palace}`);
  }
  if (jiInfo && jiInfo.star === "廉贞") {
    add("廉貞化忌凶象", `廉貞生年化忌落${jiInfo.palace}`);
  }

  return matched;
}

function normalizeTopics(rawTopic) {
  const aliasMap = {
    "full": "full", "全面": "full", "整体": "full", "整體": "full", "all": "full",
    "shiye": "shiye", "事业": "shiye", "事業": "shiye", "官禄": "shiye", "官祿": "shiye", "工作": "shiye",
    "caifu": "shiye", "财富": "shiye", "財富": "shiye", "财帛": "shiye", "財帛": "shiye", "财运": "shiye",
    "hunyin": "hunyin", "婚姻": "hunyin", "感情": "hunyin", "夫妻": "hunyin", "桃花": "hunyin",
    "jiankang": "jiankang", "健康": "jiankang", "疾厄": "jiankang", "身体": "jiankang",
    "minggong": "minggong", "命宫": "minggong", "命宮": "minggong", "性格": "minggong",
    "geju": "geju", "格局": "geju",
    "daxian": "daxian", "liunian": "daxian", "大限": "daxian", "流年": "daxian", "运势": "daxian", "運勢": "daxian"
  };
  if (!rawTopic) return ["full"];
  const parts = String(rawTopic).split(/[,，、\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
  const out = [];
  for (const p of parts) {
    const mapped = aliasMap[p];
    if (!mapped) {
      throw new Error(`无法识别的 --topic "${p}"，支持：full / shiye / caifu / hunyin / jiankang / minggong / geju / daxian`);
    }
    if (!out.includes(mapped)) out.push(mapped);
  }
  return out.length ? out : ["full"];
}

function sliceForChart(chart, topics, auxList) {
  const palaces = chart.palaces;
  const isFull = topics.includes("full");
  const hasTopic = t => isFull || topics.includes(t);

  // Primary topic palaces (expand full 三方四正)
  const triadFocusPalaces = new Set();
  if (isFull || topics.includes("minggong") || topics.includes("geju") || topics.includes("daxian")) {
    triadFocusPalaces.add("命宫");
  }
  if (topics.includes("shiye")) {
    triadFocusPalaces.add("官禄");
    triadFocusPalaces.add("财帛");
  }
  if (topics.includes("hunyin")) triadFocusPalaces.add("夫妻");
  if (topics.includes("jiankang")) triadFocusPalaces.add("疾厄");
  if (triadFocusPalaces.size === 0) triadFocusPalaces.add("命宫");

  // Secondary direct-palace targets (pull 本宫/借对宫 stars without expanding full 4-palace triad)
  const directPalaces = new Set(["命宫"]);
  if (chart.horoscope) {
    if (chart.horoscope.decadal.palaceName) directPalaces.add(normPalaceName(chart.horoscope.decadal.palaceName));
    if (chart.horoscope.yearly.palaceName) directPalaces.add(normPalaceName(chart.horoscope.yearly.palaceName));
  }

  const focusPalaceNames = new Set([...triadFocusPalaces, ...directPalaces]);

  // Collect stars from focus palaces (full triad for primary topic palaces; direct+opposite-if-empty for secondary)
  const activeMajorStars = new Set();
  const activeMinorStars = new Set();
  let hasEmptyFocus = false;
  const clampHits = [];

  for (const pname of triadFocusPalaces) {
    const idx = getPalaceIdx(palaces, pname);
    if (idx < 0) continue;
    const p = palaces[idx];
    if (p.majorStars.length === 0) hasEmptyFocus = true;
    const clamps = detectClamping(palaces, idx);
    if (clamps.length) clampHits.push(`${p.name}(${clamps.join("、")})`);

    for (const ti of getTriadIndices(idx)) {
      const tp = palaces[ti];
      const { majors, minors } = getPalaceStarNames(tp);
      majors.forEach(s => activeMajorStars.add(s));
      if (ti === idx || tp.isSoulPalace || tp.isBodyPalace) {
        minors.forEach(s => activeMinorStars.add(s));
      }
    }
  }

  for (const pname of directPalaces) {
    const idx = getPalaceIdx(palaces, pname);
    if (idx < 0) continue;
    const p = palaces[idx];
    const { majors, minors } = getPalaceStarNames(p);
    if (majors.length === 0) {
      hasEmptyFocus = true;
      const opp = palaces[(idx + 6) % 12];
      opp.majorStars.forEach(s => activeMajorStars.add(s.name));
    } else {
      majors.forEach(s => activeMajorStars.add(s));
    }
    if (p.isSoulPalace || p.isBodyPalace) {
      minors.forEach(s => activeMinorStars.add(s));
    }
  }

  // Also include birth sihua stars
  for (const k of ["禄", "权", "科", "忌"]) {
    if (chart.sihua && chart.sihua[k]) {
      const s = chart.sihua[k].star;
      if (FUZHU_STARS.has(s) || SHA_STARS.has(s)) activeMinorStars.add(s);
      else activeMajorStars.add(s);
    }
  }

  const patterns = detectPatterns(chart);
  const blocks = [];
  const loadedFiles = new Set();

  const pushBlock = (sourceFile, content) => {
    if (!content) return;
    loadedFiles.add(sourceFile);
    blocks.push(`<!-- source: references/${sourceFile} -->\n${content}`);
  };

  // 1. 命盘焦点摘要
  const fup = palaces[getPalaceIdx(palaces, "夫妻")];
  const fuSingleFubi = fup && (
    (fup.minorStars.some(s => s.name === "左辅") !== fup.minorStars.some(s => s.name === "右弼"))
  );
  const summaryLines = [
    "## 命中规则切片摘要（按当前命盘自动抽取）",
    "",
    `- **查询主题**：${topics.join(", ")}`,
    `- **核心关注宫位**：${[...focusPalaceNames].join("、")}`,
    `- **命中主星（三方四正）**：${[...activeMajorStars].join("、") || "无"}`,
    `- **命中核心辅煞**：${[...activeMinorStars].join("、") || "无"}`,
    `- **夹宫检测**：${clampHits.length ? clampHits.join("；") : "关注宫位无六吉/六煞夹宫"}`,
    `- **命中格局候选（${patterns.length} 项）**：${patterns.length ? patterns.map(p => `${p.heading}（${p.reason}）`).join("；") : "无显性传统定格（按三方四正星曜庙旺与四化综合评定）"}`
  ];
  if (fuSingleFubi) {
    summaryLines.push("- **实占特别触发**：夫妻宫见左辅/右弼单星独坐，已自动载入《诸星问答论》辅弼入夫妻提醒");
  }
  blocks.push(summaryLines.join("\n"));

  // 2. 十四主星切片 (shisi-zhuixing.md)
  const majorSlices = [];
  for (const s of activeMajorStars) {
    const sec = extractSection("shisi-zhuixing.md", 3, `${toTrad(s)}星`);
    if (sec) majorSlices.push(sec);
  }
  if (majorSlices.length) {
    pushBlock("shisi-zhuixing.md", `## 一、命中主星详解（shisi-zhuixing.md 切片）\n\n${majorSlices.join("\n\n")}`);
  }

  // 3. 辅星 & 煞星切片 (fuzhu-xing.md / sha-xing.md)
  const fuzhuSlices = [];
  const shaSlices = [];
  for (const s of activeMinorStars) {
    if (FUZHU_STARS.has(s)) {
      const sec = extractSection("fuzhu-xing.md", 2, `${toTrad(s)}星`);
      if (sec) fuzhuSlices.push(sec);
    } else if (SHA_STARS.has(s)) {
      const sec = extractSection("sha-xing.md", 2, `${toTrad(s)}星`);
      if (sec) shaSlices.push(sec);
    }
  }
  if (fuSingleFubi && (hasTopic("hunyin") || isFull)) {
    const fubiWarn = extractSection("fuzhu-xing.md", 3, "輔弼入夫妻宮特別提醒");
    if (fubiWarn) fuzhuSlices.push(fubiWarn);
  }
  if (fuzhuSlices.length) {
    pushBlock("fuzhu-xing.md", `## 二、命中辅星详解（fuzhu-xing.md 切片）\n\n${fuzhuSlices.join("\n\n")}`);
  }
  if (shaSlices.length) {
    pushBlock("sha-xing.md", `## 三、命中煞星详解（sha-xing.md 切片）\n\n${shaSlices.join("\n\n")}`);
  }

  // 4. 十二宫空宫/夹宫规则 (shier-gong.md)
  const gongSlices = [];
  if (hasEmptyFocus) {
    const emptyRule = extractSection("shier-gong.md", 2, "空宮借對規則");
    if (emptyRule) gongSlices.push(emptyRule);
  }
  if (clampHits.length) {
    const clampRule = extractSection("shier-gong.md", 2, "夾宮分析");
    if (clampRule) gongSlices.push(clampRule);
  }
  if (gongSlices.length) {
    pushBlock("shier-gong.md", `## 四、空宫与夹宫规则（shier-gong.md 切片）\n\n${gongSlices.join("\n\n")}`);
  }

  // 5. 格局切片 (geju.md)
  if (isFull || topics.includes("geju") || topics.includes("minggong") || patterns.length > 0) {
    const gejuSlices = [];
    const overview = extractSection("geju.md", 2, "格局概述");
    if (overview && patterns.length > 0) gejuSlices.push(overview);
    for (const p of patterns) {
      const sec = extractSection("geju.md", 3, p.heading);
      if (sec) gejuSlices.push(sec);
    }
    if (isFull || topics.includes("geju")) {
      const gradeSec = extractSection("geju.md", 2, "格局等級判定標準");
      if (gradeSec) gejuSlices.push(gradeSec);
    }
    if (gejuSlices.length) {
      pushBlock("geju.md", `## 五、命中格局与等级评定（geju.md 切片）\n\n${gejuSlices.join("\n\n")}`);
    }
  }

  // 6. 四化与来因宫切片 (sihua.md)
  const sihuaParts = [];
  const mutHeadings = { "禄": "化祿", "权": "化權", "科": "化科", "忌": "化忌" };
  const matchedSihuaRows = [];
  for (const mut of ["禄", "权", "科", "忌"]) {
    const info = chart.sihua && chart.sihua[mut];
    if (!info) continue;
    const sec = extractSection("sihua.md", 2, mutHeadings[mut]);
    const rows = extractTableRows(sec, [`${toTrad(info.star)}${mutHeadings[mut]}`, `| ${PALACE_TO_SHIER_GONG_H2[normPalaceName(info.palace)]?.split("（")[0] || toTrad(info.palace)}`]);
    if (rows.length) {
      matchedSihuaRows.push(`**生年${mutHeadings[mut]}（${info.star}·${info.palace}）**：\n${rows.join("\n")}`);
    }
  }
  if (matchedSihuaRows.length) sihuaParts.push(matchedSihuaRows.join("\n\n"));
  if (isFull || topics.includes("daxian") || chart.horoscope) {
    const laiyinSec = extractSection("sihua.md", 3, "來因宮落十二宮分類");
    if (laiyinSec) sihuaParts.push(laiyinSec);
    const combSec = extractSection("sihua.md", 2, "四化組合");
    if (combSec) sihuaParts.push(combSec);
  }
  if (sihuaParts.length) {
    pushBlock("sihua.md", `## 六、生年四化与来因宫切片（sihua.md 切片）\n\n${sihuaParts.join("\n\n")}`);
  }

  // 7. 专题切片
  if (topics.includes("shiye") || isFull) {
    const shiyeParts = [];
    const guanP = palaces[getPalaceIdx(palaces, "官禄")];
    const guanStars = guanP.majorStars.length ? guanP.majorStars.map(s => s.name) : palaces[(getPalaceIdx(palaces, "官禄") + 6) % 12].majorStars.map(s => s.name);
    for (const s of guanStars) {
      const sec = extractSection("shiye-caifu.md", 3, `${toTrad(s)}在事業宮`);
      if (sec) shiyeParts.push(sec);
    }
    const caiP = palaces[getPalaceIdx(palaces, "财帛")];
    const caiStars = caiP.majorStars.length ? caiP.majorStars.map(s => s.name) : palaces[(getPalaceIdx(palaces, "财帛") + 6) % 12].majorStars.map(s => s.name);
    const caiSec = extractSection("shiye-caifu.md", 2, "財帛宮主星分析");
    const caiRows = extractTableRows(caiSec, caiStars.map(s => `**${toTrad(s)}**`));
    if (caiRows.length) {
      shiyeParts.push(`### 財帛宮命中主星\n| 主星 | 財富類型 | 賺錢與理財特點 | 關鍵喜忌 |\n|------|----------|----------------|----------|\n${caiRows.join("\n")}`);
    }
    if (topics.includes("shiye")) {
      for (const h of ["事業宮三方四正分析", "財帛宮三方四正分析", "四化入事業宮 / 財帛宮", "大限流年觸發規則"]) {
        const sec = extractSection("shiye-caifu.md", 2, h);
        if (sec) shiyeParts.push(sec);
      }
    }
    if (shiyeParts.length) {
      pushBlock("shiye-caifu.md", `## 七、事业财富专题切片（shiye-caifu.md 切片）\n\n${shiyeParts.join("\n\n")}`);
    }
  }

  if (topics.includes("hunyin") || isFull) {
    const hyParts = [];
    const fuIdx = getPalaceIdx(palaces, "夫妻");
    const fuP = palaces[fuIdx];
    const fuStars = fuP.majorStars.length ? fuP.majorStars.map(s => s.name) : palaces[(fuIdx + 6) % 12].majorStars.map(s => s.name);
    for (const s of fuStars) {
      const sec = extractSection("hunyin.md", 3, `${toTrad(s)}在夫妻宮`);
      if (sec) hyParts.push(sec);
    }
    if (topics.includes("hunyin")) {
      for (const h of ["婚姻吉凶", "夫妻宮三方四正分析", "四化入夫妻宮", "大限流年感情觸發規則", "桃花分析"]) {
        const sec = extractSection("hunyin.md", 2, h);
        if (sec) hyParts.push(sec);
      }
    }
    if (hyParts.length) {
      pushBlock("hunyin.md", `## 七、婚姻感情专题切片（hunyin.md 切片）\n\n${hyParts.join("\n\n")}`);
    }
  }

  if (topics.includes("jiankang")) {
    const jkParts = [];
    const jiIdx = getPalaceIdx(palaces, "疾厄");
    const jiP = palaces[jiIdx];
    const jiStars = jiP.majorStars.length ? jiP.majorStars.map(s => s.name) : palaces[(jiIdx + 6) % 12].majorStars.map(s => s.name);
    for (const s of jiStars) {
      const sec = extractSection("jiankang.md", 3, `${toTrad(s)}在疾厄宮`);
      if (sec) jkParts.push(sec);
    }
    for (const h of ["疾厄宮三方四正分析", "四化入疾厄宮", "大限流年疾厄宮觸發規則"]) {
      const sec = extractSection("jiankang.md", 2, h);
      if (sec) jkParts.push(sec);
    }
    if (jkParts.length) {
      pushBlock("jiankang.md", `## 七、健康专题切片（jiankang.md 切片）\n\n${jkParts.join("\n\n")}`);
    }
  }

  // 8. 运限与身宫切片 (daxian-liunian.md)
  if (chart.horoscope || topics.includes("daxian") || isFull) {
    const dlParts = [];
    const bodySec = extractSection("daxian-liunian.md", 2, "身宮");
    if (bodySec) dlParts.push(bodySec);
    if (chart.horoscope || topics.includes("daxian")) {
      const lnSec = extractSection("daxian-liunian.md", 2, "流年分析");
      if (lnSec) dlParts.push(lnSec);
      const dxSec = extractSection("daxian-liunian.md", 2, "大限吉凶判斷");
      if (dxSec) dlParts.push(dxSec);
    }
    if (dlParts.length) {
      pushBlock("daxian-liunian.md", `## 八、运限与身宫规则（daxian-liunian.md 切片）\n\n${dlParts.join("\n\n")}`);
    }
  }

  // 9. 可选辅助流派切片 (--aux heluo,qintian,wuxing)
  for (const aux of auxList) {
    if (aux === "wuxing") {
      const wxParts = [
        extractSection("wuxing-shengke.md", 2, "同宮星曜互動分析"),
        extractSection("wuxing-shengke.md", 2, "五行局詳解")
      ].filter(Boolean);
      if (wxParts.length) pushBlock("wuxing-shengke.md", `## 辅助流派：五行生克（wuxing-shengke.md 切片）\n\n${wxParts.join("\n\n")}`);
    } else if (aux === "heluo") {
      const hlParts = [
        extractSection("heluo-guaxiang.md", 2, "三、六條線"),
        extractSection("heluo-guaxiang.md", 2, "四、氣數位")
      ].filter(Boolean);
      if (hlParts.length) pushBlock("heluo-guaxiang.md", `## 辅助流派：河洛卦象（heluo-guaxiang.md 切片）\n\n${hlParts.join("\n\n")}`);
    } else if (aux === "qintian") {
      const qtParts = [
        extractSection("qintian-sihua.md", 2, "二、來因宮"),
        extractSection("qintian-sihua.md", 2, "六、權忌定位論格局")
      ].filter(Boolean);
      if (qtParts.length) pushBlock("qintian-sihua.md", `## 辅助流派：钦天四化（qintian-sihua.md 切片）\n\n${qtParts.join("\n\n")}`);
    }
  }

  blocks.push(`---\n*切片来源文件：${[...loadedFiles].map(f => "`references/" + f + "`").join("、")}。若需更深层细节或泛问非本盘星曜，可直接回退读取对应原文件。*`);
  return { markdown: blocks.join("\n\n---\n\n"), patterns, loadedFiles: [...loadedFiles] };
}

function sliceManual(stars, minors, palaceNames, topics) {
  const blocks = [];
  const loadedFiles = new Set();
  const push = (f, text) => {
    if (!text) return;
    loadedFiles.add(f);
    blocks.push(`<!-- source: references/${f} -->\n${text}`);
  };
  const mParts = stars.map(s => extractSection("shisi-zhuixing.md", 3, `${toTrad(s)}星`)).filter(Boolean);
  if (mParts.length) push("shisi-zhuixing.md", `## 主星切片\n\n${mParts.join("\n\n")}`);

  const fParts = minors.filter(s => FUZHU_STARS.has(s)).map(s => extractSection("fuzhu-xing.md", 2, `${toTrad(s)}星`)).filter(Boolean);
  if (fParts.length) push("fuzhu-xing.md", `## 辅星切片\n\n${fParts.join("\n\n")}`);

  const sParts = minors.filter(s => SHA_STARS.has(s)).map(s => extractSection("sha-xing.md", 2, `${toTrad(s)}星`)).filter(Boolean);
  if (sParts.length) push("sha-xing.md", `## 煞星切片\n\n${sParts.join("\n\n")}`);

  const pParts = palaceNames.map(p => {
    const h2 = PALACE_TO_SHIER_GONG_H2[normPalaceName(p)];
    return h2 ? extractSection("shier-gong.md", 2, h2) : null;
  }).filter(Boolean);
  if (pParts.length) push("shier-gong.md", `## 宫位切片\n\n${pParts.join("\n\n")}`);

  if (topics.includes("hunyin")) {
    const hy = stars.map(s => extractSection("hunyin.md", 3, `${toTrad(s)}在夫妻宮`)).filter(Boolean);
    const tri = extractSection("hunyin.md", 2, "夫妻宮三方四正分析");
    if (hy.length || tri) push("hunyin.md", `## 婚姻专题切片\n\n${[...hy, tri].filter(Boolean).join("\n\n")}`);
  }
  if (topics.includes("shiye")) {
    const sy = stars.map(s => extractSection("shiye-caifu.md", 3, `${toTrad(s)}在事業宮`)).filter(Boolean);
    const tri = extractSection("shiye-caifu.md", 2, "事業宮三方四正分析");
    if (sy.length || tri) push("shiye-caifu.md", `## 事业财富专题切片\n\n${[...sy, tri].filter(Boolean).join("\n\n")}`);
  }
  if (topics.includes("jiankang")) {
    const jk = stars.map(s => extractSection("jiankang.md", 3, `${toTrad(s)}在疾厄宮`)).filter(Boolean);
    const tri = extractSection("jiankang.md", 2, "疾厄宮三方四正分析");
    if (jk.length || tri) push("jiankang.md", `## 健康专题切片\n\n${[...jk, tri].filter(Boolean).join("\n\n")}`);
  }

  return blocks.join("\n\n---\n\n");
}

function parseCliArgs() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(`
用法:
  # 方式 1（推荐一步到位）：传入生辰 + 主题，同时输出排盘与命中规则切片
  node scripts/extract_refs.js --solar "1995-10-24" --time "寅" --gender "男" --year 2026 --topic shiye

  # 方式 2：从已有 chart.js JSON 文件或 stdin (-) 切片
  node scripts/extract_refs.js --chart-json chart.json --topic full

  # 方式 3：用户粘贴文本命盘时，按命中的星曜/宫位切片
  node scripts/extract_refs.js --stars "天同,天梁,巨门" --minors "文昌,擎羊" --palaces "命宫,夫妻" --topic hunyin

选项:
  -s, --solar / -l, --lunar / -t, --time / --time-index / -g, --gender / --leap / --year / --horoscope
                                同 scripts/chart.js 参数
      --chart-json <path|->     读取 chart.js --format json 的输出
      --stars <星1,星2>         手动指定主星列表（无生辰时使用）
      --minors <星1,星2>        手动指定辅煞星列表
      --palaces <宫1,宫2>       手动指定宫位列表
      --topic <主题>            full(默认) | shiye | caifu | hunyin | jiankang | minggong | geju | daxian（支持逗号多选）
      --aux <流派>              可选附加辅助流派切片：wuxing,heluo,qintian
      --no-chart                仅输出规则切片，不打印盘面表格
    `);
    process.exit(0);
  }

  const opts = {
    chartParams: {
      type: "solar",
      date: undefined,
      hasSolar: false,
      hasLunar: false,
      hasTime: false,
      hasTimeIndex: false,
      hasYear: false,
      hasHoroscope: false,
      time: 0,
      timeIndex: undefined,
      gender: "男",
      isLeap: false,
      horoscopeDate: undefined,
      horoscopeMode: undefined
    },
    chartJson: undefined,
    stars: [],
    minors: [],
    palaces: [],
    topic: "full",
    aux: [],
    includeChart: true
  };

  function requireValue(idx, flag) {
    const val = args[idx];
    if (val === undefined || val === "" || (val.startsWith("-") && val !== "-" && !/^-\d/.test(val))) {
      throw new Error(`选项 ${flag} 缺少参数值`);
    }
    return val;
  }

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const cp = opts.chartParams;
    if (arg === "--solar" || arg === "-s") {
      cp.hasSolar = true;
      cp.type = "solar";
      cp.date = validateSolarDate(requireValue(++i, arg), arg);
    } else if (arg === "--lunar" || arg === "-l") {
      cp.hasLunar = true;
      cp.type = "lunar";
      cp.date = validateLunarDate(requireValue(++i, arg));
    } else if (arg === "--time" || arg === "-t") {
      cp.hasTime = true;
      cp.time = requireValue(++i, arg);
    } else if (arg === "--time-index") {
      cp.hasTimeIndex = true;
      cp.timeIndex = requireValue(++i, arg);
    } else if (arg === "--gender" || arg === "-g") {
      cp.gender = requireValue(++i, arg);
    } else if (arg === "--leap") {
      cp.isLeap = true;
    } else if (arg === "--year") {
      cp.hasYear = true;
      const yr = requireValue(++i, arg);
      if (!/^\d{4}$/.test(String(yr))) throw new Error(`无效的 --year 参数 "${yr}"`);
      cp.horoscopeDate = `${yr}-06-15`;
      cp.horoscopeMode = "year";
    } else if (arg === "--horoscope" || arg === "--date") {
      cp.hasHoroscope = true;
      cp.horoscopeDate = validateSolarDate(requireValue(++i, arg), arg);
      cp.horoscopeMode = "date";
    } else if (arg === "--chart-json") {
      opts.chartJson = requireValue(++i, arg);
    } else if (arg === "--stars") {
      opts.stars = requireValue(++i, arg).split(/[,，、\s]+/).filter(Boolean);
    } else if (arg === "--minors") {
      opts.minors = requireValue(++i, arg).split(/[,，、\s]+/).filter(Boolean);
    } else if (arg === "--palaces") {
      opts.palaces = requireValue(++i, arg).split(/[,，、\s]+/).filter(Boolean);
    } else if (arg === "--topic") {
      opts.topic = requireValue(++i, arg);
    } else if (arg === "--aux") {
      opts.aux = requireValue(++i, arg).split(/[,，、\s]+/).map(s => s.toLowerCase()).filter(Boolean);
    } else if (arg === "--no-chart") {
      opts.includeChart = false;
    } else {
      throw new Error(`未知参数 "${arg}"，请运行 --help 查看支持的选项`);
    }
  }

  const cp = opts.chartParams;
  if (cp.hasSolar && cp.hasLunar) throw new Error("不能同时指定 --solar 和 --lunar");
  if (cp.isLeap && cp.type !== "lunar") throw new Error("--leap 仅适用于 --lunar");
  if (cp.hasTime && cp.hasTimeIndex) throw new Error("不能同时指定 --time 和 --time-index");
  if (cp.hasYear && cp.hasHoroscope) throw new Error("不能同时指定 --year 和 --horoscope");

  return opts;
}

function main() {
  try {
    const opts = parseCliArgs();
    const topics = normalizeTopics(opts.topic);

    if (opts.chartJson) {
      const raw = opts.chartJson === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(opts.chartJson, "utf8");
      const chart = JSON.parse(raw);
      const sliced = sliceForChart(chart, topics, opts.aux);
      const out = opts.includeChart ? `${formatChartMarkdown(chart)}\n\n---\n\n${sliced.markdown}` : sliced.markdown;
      console.log(out);
      return;
    }

    if (opts.chartParams.hasSolar || opts.chartParams.hasLunar) {
      parseTimeIndex(opts.chartParams.time, opts.chartParams.timeIndex);
      parseGender(opts.chartParams.gender);
      const chart = computeChart(opts.chartParams);
      const sliced = sliceForChart(chart, topics, opts.aux);
      const out = opts.includeChart ? `${formatChartMarkdown(chart)}\n\n---\n\n${sliced.markdown}` : sliced.markdown;
      console.log(out);
      return;
    }

    if (opts.stars.length || opts.minors.length || opts.palaces.length) {
      console.log(sliceManual(opts.stars, opts.minors, opts.palaces, topics));
      return;
    }

    throw new Error("请提供生辰参数（--solar/--lunar）、--chart-json，或手动指定 --stars/--palaces；泛问单一概念请直接读取对应 references/*.md");
  } catch (err) {
    console.error(JSON.stringify({ error: "切片检索失败: " + err.message }));
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { detectPatterns, sliceForChart, normalizeTopics };
