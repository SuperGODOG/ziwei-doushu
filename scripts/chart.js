#!/usr/bin/env node

/**
 * scripts/chart.js
 * 基于 iztro 的紫微斗数确定性前置排盘脚本
 */

const { astro } = require("iztro");

function parseTimeIndex(timeInput) {
  if (timeInput === undefined || timeInput === null) return 0;
  
  const num = Number(timeInput);
  if (!isNaN(num)) {
    if (num >= 0 && num <= 23) {
      if (num === 23 || num === 0) return 0;
      return Math.floor((num + 1) / 2);
    }
  }

  const str = String(timeInput).trim();
  const branches = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  for (let i = 0; i < branches.length; i++) {
    if (str.startsWith(branches[i])) {
      return i;
    }
  }

  if (str.includes(":")) {
    const hour = parseInt(str.split(":")[0], 10);
    if (!isNaN(hour)) {
      if (hour === 23 || hour === 0) return 0;
      return Math.floor((hour + 1) / 2);
    }
  }

  return 0;
}

function parseArgs() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(`
用法:
  node scripts/chart.js [选项]

选项:
  -s, --solar <YYYY-MM-DD>   公历出生日期 (默认: 2000-01-01)
  -l, --lunar <YYYY-MM-DD>   农历出生日期
  -t, --time <时辰|小时>      出生时辰 (0-12, 0-23, 或 地支如"子"/"寅", 默认: 0)
  -g, --gender <男|女>        性别 (默认: 男)
  --leap                     农历是否闰月 (仅在 --lunar 时有效)
  -f, --format <json|markdown> 输出格式 (默认: json)
  -h, --help                 显示帮助信息
    `);
    process.exit(0);
  }

  const params = {
    type: "solar",
    date: "2000-01-01",
    time: 0,
    gender: "男",
    isLeap: false,
    format: "json"
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--solar" || arg === "-s") {
      params.type = "solar";
      params.date = args[++i];
    } else if (arg === "--lunar" || arg === "-l") {
      params.type = "lunar";
      params.date = args[++i];
    } else if (arg === "--time" || arg === "-t") {
      params.time = args[++i];
    } else if (arg === "--gender" || arg === "-g") {
      params.gender = args[++i];
    } else if (arg === "--leap") {
      params.isLeap = true;
    } else if (arg === "--format" || arg === "-f") {
      params.format = args[++i];
    }
  }

  return params;
}

function main() {
  const params = parseArgs();
  const timeIndex = parseTimeIndex(params.time);
  const gender = (params.gender && params.gender.includes("女")) ? "女" : "男";

  let astrolabe;
  try {
    if (params.type === "lunar") {
      astrolabe = astro.byLunar(params.date, timeIndex, gender, params.isLeap, true, "zh-CN");
    } else {
      astrolabe = astro.bySolar(params.date, timeIndex, gender, true, "zh-CN");
    }
  } catch (err) {
    console.error(JSON.stringify({ error: "排盘计算失败: " + err.message }));
    process.exit(1);
  }

  const yearlyStem = astrolabe.rawDates.chineseDate.yearly[0];

  let laiyinPalaceName = "";
  let laiyinPalaceBranch = "";
  for (const p of astrolabe.palaces) {
    if (p.heavenlyStem === yearlyStem) {
      laiyinPalaceName = p.name;
      laiyinPalaceBranch = p.earthlyBranch;
      break;
    }
  }

  const palacesData = astrolabe.palaces.map(p => {
    return {
      name: p.name,
      earthlyBranch: p.earthlyBranch,
      heavenlyStem: p.heavenlyStem,
      isBodyPalace: p.isBodyPalace,
      isSoulPalace: p.isOriginalPalace,
      majorStars: p.majorStars.map(s => ({
        name: s.name,
        brightness: s.brightness || "平",
        mutagen: s.mutagen || ""
      })),
      minorStars: p.minorStars.map(s => ({
        name: s.name,
        brightness: s.brightness || "",
        mutagen: s.mutagen || ""
      })),
      adjectiveStars: p.adjectiveStars.map(s => s.name),
      decadal: {
        range: p.decadal.range,
        heavenlyStem: p.decadal.heavenlyStem,
        earthlyBranch: p.decadal.earthlyBranch
      }
    };
  });

  const sihuaMap = {};
  for (const p of palacesData) {
    for (const s of [...p.majorStars, ...p.minorStars]) {
      if (s.mutagen) {
        sihuaMap[s.mutagen] = {
          star: s.name,
          palace: p.name,
          branch: p.earthlyBranch
        };
      }
    }
  }

  const result = {
    basic: {
      solarDate: astrolabe.solarDate,
      lunarDate: astrolabe.lunarDate,
      chineseDate: "" + astrolabe.chineseDate,
      time: astrolabe.time,
      gender: gender,
      sign: astrolabe.sign,
      zodiac: astrolabe.zodiac,
      fiveElementsClass: astrolabe.fiveElementsClass,
      soul: astrolabe.soul,
      body: astrolabe.body,
      soulPalaceBranch: astrolabe.earthlyBranchOfSoulPalace,
      bodyPalaceBranch: astrolabe.earthlyBranchOfBodyPalace,
      laiyinPalace: {
        palaceName: laiyinPalaceName,
        earthlyBranch: laiyinPalaceBranch,
        heavenlyStem: yearlyStem
      }
    },
    sihua: sihuaMap,
    palaces: palacesData
  };

  if (params.format === "markdown" || params.format === "text") {
    let md = [
      "### 紫微斗数排盘结果",
      "",
      `- **公历**：${result.basic.solarDate} (${result.basic.time})`,
      `- **农历**：${result.basic.lunarDate}`,
      `- **八字干支**：${result.basic.chineseDate}`,
      `- **基本命格**：${result.basic.fiveElementsClass} | 命主：${result.basic.soul} | 身主：${result.basic.body}`,
      `- **来因宫**：${result.basic.laiyinPalace.palaceName} (${result.basic.laiyinPalace.heavenlyStem}${result.basic.laiyinPalace.earthlyBranch})`,
      `- **生年四化**：禄[${sihuaMap["禄"] ? sihuaMap["禄"].star + "·" + sihuaMap["禄"].palace : "无"}] 权[${sihuaMap["权"] ? sihuaMap["权"].star + "·" + sihuaMap["权"].palace : "无"}] 科[${sihuaMap["科"] ? sihuaMap["科"].star + "·" + sihuaMap["科"].palace : "无"}] 忌[${sihuaMap["忌"] ? sihuaMap["忌"].star + "·" + sihuaMap["忌"].palace : "无"}]`,
      "",
      "| 宫位 | 宫干地支 | 主星 (亮度/四化) | 辅煞星曜 | 大限区间 |",
      "| :--- | :--- | :--- | :--- | :--- |"
    ];
    for (const p of palacesData) {
      const majors = p.majorStars.map(s => `${s.name}${s.brightness ? "[" + s.brightness + "]" : ""}${s.mutagen ? "(" + s.mutagen + ")" : ""}`).join(" ") || "空宫";
      const minors = p.minorStars.map(s => `${s.name}${s.brightness ? "[" + s.brightness + "]" : ""}`).join(" ") || "-";
      const isMing = (p.name === "命宫" || p.name === "命宮");
      let tag = "";
      if (isMing && p.isBodyPalace) {
        tag = " **[命身同宫]**";
      } else if (isMing) {
        tag = " **[命宫]**";
      } else if (p.isBodyPalace) {
        tag = " **[身宫]**";
      }
      md.push(`| ${p.name}${tag} | ${p.heavenlyStem}${p.earthlyBranch} | ${majors} | ${minors} | ${p.decadal.range[0]}-${p.decadal.range[1]}岁 |`);
    }
    console.log(md.join("\n"));
  } else {
    console.log(JSON.stringify(result, null, 2));
  }
}

main();
