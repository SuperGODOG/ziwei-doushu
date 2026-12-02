#!/usr/bin/env node

/**
 * scripts/chart.js
 * 基于 iztro 的紫微斗数确定性前置排盘脚本
 */

const { astro } = require("iztro");

const KEY_ADJECTIVE_STARS = new Set([
  "红鸾", "天喜", "天姚", "咸池", "天刑",
  "孤辰", "寡宿", "空亡", "旬空", "截路",
  "华盖", "天伤", "天使"
]);

function formatMutagenList(mutagenArr) {
  if (!Array.isArray(mutagenArr) || mutagenArr.length < 4) return "无";
  return `禄[${mutagenArr[0]}] 权[${mutagenArr[1]}] 科[${mutagenArr[2]}] 忌[${mutagenArr[3]}]`;
}

function parseTimeIndex(timeInput, explicitTimeIndex) {
  if (explicitTimeIndex !== undefined && explicitTimeIndex !== null) {
    const idx = Number(explicitTimeIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx > 12) {
      throw new Error(`无效的时辰索引 --time-index "${explicitTimeIndex}"，有效范围为 0-12（0=早子, 1=丑...11=亥, 12=晚子）`);
    }
    return idx;
  }

  if (timeInput === undefined || timeInput === null || String(timeInput).trim() === "") {
    return 0;
  }

  const str = String(timeInput).trim();

  // 显式区分早子时 / 晚子时（夜子时）
  if (str.startsWith("晚子") || str.startsWith("夜子")) {
    return 12;
  }
  if (str.startsWith("早子")) {
    return 0;
  }

  // 支持 HH:MM 或 HH:MM:SS
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(str)) {
    const parts = str.split(":").map(n => parseInt(n, 10));
    const hour = parts[0];
    const minute = parts[1];
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      throw new Error(`无效的时间格式 "${timeInput}"，小时应为 0-23，分钟应为 0-59`);
    }
    if (hour === 0) return 0;
    if (hour === 23) return 12;
    return Math.floor((hour + 1) / 2);
  }

  // 支持纯数字小时 (0-23)
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    const num = Number(str);
    if (!Number.isInteger(num) || num < 0 || num > 23) {
      throw new Error(`无效的小时参数 "${timeInput}"，请输入 0-23 的整数小时，或使用 --time-index 0-12 指定时辰序号`);
    }
    if (num === 0) return 0;
    if (num === 23) return 12;
    return Math.floor((num + 1) / 2);
  }

  // 支持地支名称（子/丑/寅...亥，可带“时/時”后缀）
  const branches = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  for (let i = 0; i < branches.length; i++) {
    if (str === branches[i] || str === `${branches[i]}时` || str === `${branches[i]}時`) {
      return i;
    }
  }

  throw new Error(`无法识别的出生时间 "${timeInput}"。支持格式：小时(0-23)、HH:MM、地支(子/丑/.../亥/早子/晚子)，或使用 --time-index 0-12`);
}

function parseGender(genderInput) {
  if (genderInput === undefined || genderInput === null || String(genderInput).trim() === "") {
    return "男";
  }
  const s = String(genderInput).trim().toLowerCase();
  if (s === "男" || s === "male" || s === "m") return "男";
  if (s === "女" || s === "female" || s === "f") return "女";
  throw new Error(`无法识别的性别参数 "${genderInput}"，请使用 男/女 或 male/female`);
}

function parseArgs() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(`
用法:
  node scripts/chart.js [选项]

选项:
  -s, --solar <YYYY-MM-DD>      公历出生日期 (默认: 2000-01-01)
  -l, --lunar <YYYY-MM-DD>      农历出生日期
  -t, --time <小时|HH:MM|地支>   出生时间：0-23 整数小时(23=晚子时)、HH:MM、或地支("早子"/"子"/"丑"/.../"亥"/"晚子")，默认 0
      --time-index <0-12>       直接指定 iztro 时辰序号 (0=早子, 1=丑 ... 11=亥, 12=晚子)
  -g, --gender <男|女>           性别 (支持 男/女/male/female，默认: 男)
      --leap                    农历是否闰月 (仅在 --lunar 时有效)
      --year <YYYY>             同时推算指定公历年份的大限/流年/小限运势 (取年中 06-15 以避开春节交界)
      --horoscope <YYYY-MM-DD>  同时推算指定公历日期的大限/流年/流月/小限运势
  -f, --format <json|markdown>  输出格式 (默认: json)
  -h, --help                    显示帮助信息
    `);
    process.exit(0);
  }

  const params = {
    type: "solar",
    date: "2000-01-01",
    time: 0,
    timeIndex: undefined,
    gender: "男",
    isLeap: false,
    format: "json",
    horoscopeDate: undefined,
    horoscopeMode: undefined
  };

  function requireValue(idx, flag) {
    const val = args[idx];
    if (val === undefined || val === "" || (val.startsWith("-") && !/^-\d/.test(val))) {
      throw new Error(`选项 ${flag} 缺少参数值`);
    }
    return val;
  }

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--solar" || arg === "-s") {
      params.type = "solar";
      params.date = requireValue(++i, arg);
    } else if (arg === "--lunar" || arg === "-l") {
      params.type = "lunar";
      params.date = requireValue(++i, arg);
    } else if (arg === "--time" || arg === "-t") {
      params.time = requireValue(++i, arg);
    } else if (arg === "--time-index") {
      params.timeIndex = requireValue(++i, arg);
    } else if (arg === "--gender" || arg === "-g") {
      params.gender = requireValue(++i, arg);
    } else if (arg === "--leap") {
      params.isLeap = true;
    } else if (arg === "--year") {
      const yr = requireValue(++i, arg);
      if (!/^\d{4}$/.test(String(yr))) {
        throw new Error(`无效的 --year 参数 "${yr}"，请提供 4 位公历年份，例如 2026`);
      }
      params.horoscopeDate = `${yr}-06-15`;
      params.horoscopeMode = "year";
    } else if (arg === "--horoscope" || arg === "--date") {
      const dt = requireValue(++i, arg);
      if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(String(dt))) {
        throw new Error(`无效的 ${arg} 参数 "${dt}"，请提供 YYYY-MM-DD 格式日期`);
      }
      params.horoscopeDate = dt;
      params.horoscopeMode = "date";
    } else if (arg === "--format" || arg === "-f") {
      const fmt = requireValue(++i, arg);
      if (!["json", "markdown", "text"].includes(fmt)) {
        throw new Error(`无效的 --format 参数 "${fmt}"，仅支持 json、markdown 或 text`);
      }
      params.format = fmt;
    } else {
      throw new Error(`未知参数 "${arg}"，请运行 --help 查看支持的选项`);
    }
  }

  return params;
}

function main() {
  let params, timeIndex, gender;
  try {
    params = parseArgs();
    timeIndex = parseTimeIndex(params.time, params.timeIndex);
    gender = parseGender(params.gender);
  } catch (err) {
    console.error(JSON.stringify({ error: "参数解析失败: " + err.message }));
    process.exit(1);
  }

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

  // 优先直接读取 iztro 计算的 isOriginalPalace（已排除子丑宫）
  let laiyinPalace = astrolabe.palaces.find(p => p.isOriginalPalace);
  if (!laiyinPalace) {
    laiyinPalace = astrolabe.palaces.find(
      p => p.heavenlyStem === yearlyStem && p.earthlyBranch !== "子" && p.earthlyBranch !== "丑"
    );
  }
  const laiyinPalaceName = laiyinPalace ? laiyinPalace.name : "";
  const laiyinPalaceBranch = laiyinPalace ? laiyinPalace.earthlyBranch : "";

  const palacesData = astrolabe.palaces.map(p => {
    const isSoul = (p.name === "命宫" || p.name === "命宮");
    return {
      name: p.name,
      earthlyBranch: p.earthlyBranch,
      heavenlyStem: p.heavenlyStem,
      isBodyPalace: Boolean(p.isBodyPalace),
      isSoulPalace: isSoul,
      isOriginalPalace: Boolean(p.isOriginalPalace),
      changsheng12: p.changsheng12 || "",
      boshi12: p.boshi12 || "",
      majorStars: p.majorStars.map(s => ({
        name: s.name,
        brightness: s.brightness || "",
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
      },
      ages: p.ages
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

  let horoscopeData = null;
  if (params.horoscopeDate) {
    try {
      const h = astrolabe.horoscope(params.horoscopeDate);
      if (h.age.nominalAge <= 0 || h.decadal.index < 0 || h.age.index < 0) {
        throw new Error(`目标日期 (${params.horoscopeDate}) 早于命主出生年份，无法推算大限与小限`);
      }
      const decPalace = astrolabe.palaces[h.decadal.index];
      const yrPalace = astrolabe.palaces[h.yearly.index];
      const agePalace = astrolabe.palaces[h.age.index];
      const moPalace = astrolabe.palaces[h.monthly.index];
      const isChildhoodLimit = h.decadal.name === "童限";
      horoscopeData = {
        targetDate: params.horoscopeDate,
        mode: params.horoscopeMode,
        lunarDate: h.lunarDate,
        nominalAge: h.age.nominalAge,
        decadal: {
          label: h.decadal.name || "大限",
          isChildhoodLimit: isChildhoodLimit,
          palaceName: decPalace ? decPalace.name : "",
          heavenlyStem: h.decadal.heavenlyStem,
          earthlyBranch: h.decadal.earthlyBranch,
          range: (!isChildhoodLimit && decPalace) ? decPalace.decadal.range : [],
          mutagen: h.decadal.mutagen
        },
        yearly: {
          palaceName: yrPalace ? yrPalace.name : "",
          heavenlyStem: h.yearly.heavenlyStem,
          earthlyBranch: h.yearly.earthlyBranch,
          mutagen: h.yearly.mutagen
        },
        age: {
          palaceName: agePalace ? agePalace.name : "",
          heavenlyStem: h.age.heavenlyStem,
          earthlyBranch: h.age.earthlyBranch,
          mutagen: h.age.mutagen
        },
        monthly: params.horoscopeMode === "date" ? {
          palaceName: moPalace ? moPalace.name : "",
          heavenlyStem: h.monthly.heavenlyStem,
          earthlyBranch: h.monthly.earthlyBranch,
          mutagen: h.monthly.mutagen
        } : undefined
      };
    } catch (err) {
      console.error(JSON.stringify({ error: "运限推算失败: " + err.message }));
      process.exit(1);
    }
  }

  const result = {
    basic: {
      solarDate: astrolabe.solarDate,
      lunarDate: astrolabe.lunarDate,
      chineseDate: "" + astrolabe.chineseDate,
      time: astrolabe.time,
      timeIndex: timeIndex,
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

  if (horoscopeData) {
    result.horoscope = horoscopeData;
  }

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
      "| 宫位 | 宫干地支 | 长生 | 主星 (亮度/四化) | 辅煞星曜 (亮度/四化) | 重要杂曜 | 大限区间 |",
      "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |"
    ];
    for (const p of palacesData) {
      const majors = p.majorStars.map(
        s => `${s.name}${s.brightness ? "[" + s.brightness + "]" : ""}${s.mutagen ? "(" + s.mutagen + ")" : ""}`
      ).join(" ") || "空宫";
      const minors = p.minorStars.map(
        s => `${s.name}${s.brightness ? "[" + s.brightness + "]" : ""}${s.mutagen ? "(" + s.mutagen + ")" : ""}`
      ).join(" ") || "-";
      const keyAdjs = p.adjectiveStars.filter(name => KEY_ADJECTIVE_STARS.has(name)).join(" ") || "-";
      let tag = "";
      if (p.isSoulPalace && p.isBodyPalace) {
        tag = " **[命身同宫]**";
      } else if (p.isSoulPalace) {
        tag = " **[命宫]**";
      } else if (p.isBodyPalace) {
        tag = " **[身宫]**";
      }
      if (p.isOriginalPalace) {
        tag += " [来因]";
      }
      md.push(`| ${p.name}${tag} | ${p.heavenlyStem}${p.earthlyBranch} | ${p.changsheng12 || "-"} | ${majors} | ${minors} | ${keyAdjs} | ${p.decadal.range[0]}-${p.decadal.range[1]}岁 |`);
    }

    if (horoscopeData) {
      md.push("");
      md.push(`#### 运限推算（目标：${horoscopeData.mode === "year" ? horoscopeData.targetDate.slice(0, 4) + "年" : horoscopeData.targetDate} | 虚岁 ${horoscopeData.nominalAge} 岁）`);
      md.push("");
      if (horoscopeData.decadal.isChildhoodLimit) {
        md.push(`- **当前童限**：本命${horoscopeData.decadal.palaceName} (${horoscopeData.decadal.heavenlyStem}${horoscopeData.decadal.earthlyBranch}，尚未起大限) | 四化：${formatMutagenList(horoscopeData.decadal.mutagen)}`);
      } else {
        md.push(`- **当前大限**：本命${horoscopeData.decadal.palaceName} (${horoscopeData.decadal.heavenlyStem}${horoscopeData.decadal.earthlyBranch}，${horoscopeData.decadal.range[0]}-${horoscopeData.decadal.range[1]}岁) | 四化：${formatMutagenList(horoscopeData.decadal.mutagen)}`);
      }
      md.push(`- **流年太岁**：本命${horoscopeData.yearly.palaceName} (${horoscopeData.yearly.heavenlyStem}${horoscopeData.yearly.earthlyBranch}) | 四化：${formatMutagenList(horoscopeData.yearly.mutagen)}`);
      md.push(`- **当年小限**：本命${horoscopeData.age.palaceName} (${horoscopeData.age.heavenlyStem}${horoscopeData.age.earthlyBranch})`);
      if (horoscopeData.monthly) {
        md.push(`- **流月命宫**：本命${horoscopeData.monthly.palaceName} (${horoscopeData.monthly.heavenlyStem}${horoscopeData.monthly.earthlyBranch}) | 四化：${formatMutagenList(horoscopeData.monthly.mutagen)}`);
      }
    }

    console.log(md.join("\n"));
  } else {
    console.log(JSON.stringify(result, null, 2));
  }
}

main();
