import json
import os
import re
import subprocess

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHART_JS = os.path.join(BASE_DIR, "scripts", "chart.js")


def read_text(rel_path):
    with open(os.path.join(BASE_DIR, rel_path), "r", encoding="utf-8") as f:
        return f.read()


def run_chart(*args, expect_ok=True):
    cmd = ["node", CHART_JS, *args]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if expect_ok:
        assert res.returncode == 0, f"chart.js failed ({args}): {res.stderr}"
    else:
        assert res.returncode != 0, f"chart.js unexpectedly succeeded ({args}): {res.stdout}"
    return res


def test_source_books():
    print("=== 1. Checking source_books ===")
    sb_dir = os.path.join(BASE_DIR, "source_books")
    sizes = []
    for name in ["quanshu_juan1.txt", "quanshu_juan2.txt", "quanshu_juan3.txt"]:
        p = os.path.join(sb_dir, name)
        assert os.path.exists(p), f"Missing {name}"
        sizes.append(os.path.getsize(p))
    print(
        f"source_books OK: Juan1={sizes[0]}B, Juan2={sizes[1]}B, Juan3={sizes[2]}B (Total={sum(sizes)}B)"
    )


def test_chart_js():
    print("\n=== 2. Testing scripts/chart.js execution & invariants ===")
    # 2.1 Basic JSON execution
    res = run_chart("--solar", "1998-05-18", "--time", "14", "--gender", "女", "--format", "json")
    data = json.loads(res.stdout)
    assert data["basic"]["solarDate"] == "1998-05-18"
    assert len(data["palaces"]) == 12
    assert all(p.get("changsheng12") for p in data["palaces"]), "Missing changsheng12 on palaces"

    # 2.2 isSoulPalace vs isOriginalPalace invariant
    soul_palaces = [p for p in data["palaces"] if p["isSoulPalace"]]
    orig_palaces = [p for p in data["palaces"] if p["isOriginalPalace"]]
    assert len(soul_palaces) == 1 and soul_palaces[0]["name"] in ("命宫", "命宮"), f"Bad isSoulPalace: {soul_palaces}"
    assert len(orig_palaces) == 1 and orig_palaces[0]["name"] == data["basic"]["laiyinPalace"]["palaceName"]
    assert orig_palaces[0]["earthlyBranch"] not in ("子", "丑"), "Laiyin palace cannot be 子 or 丑"

    # 2.3 Hour mapping & 晚子时 (23 -> timeIndex 12) vs 早子时 (0 -> timeIndex 0)
    c10 = json.loads(run_chart("--solar", "1995-10-24", "--time", "10", "--gender", "男", "--format", "json").stdout)
    assert "巳" in c10["basic"]["time"], f"Hour 10 should map to 巳时, got {c10['basic']['time']}"

    c0 = json.loads(run_chart("--solar", "1995-10-24", "--time", "0", "--gender", "男", "--format", "json").stdout)
    c23 = json.loads(run_chart("--solar", "1995-10-24", "--time", "23", "--gender", "男", "--format", "json").stdout)
    c_wanzi = json.loads(run_chart("--solar", "1995-10-24", "--time", "晚子", "--gender", "男", "--format", "json").stdout)
    c_idx6 = json.loads(run_chart("--solar", "1995-10-24", "--time-index", "6", "--gender", "男", "--format", "json").stdout)
    assert c0["basic"]["timeIndex"] == 0 and "早子" in c0["basic"]["time"]
    assert c23["basic"]["timeIndex"] == 12 and "晚子" in c23["basic"]["time"]
    assert c_wanzi["basic"]["timeIndex"] == 12 and c_wanzi["basic"]["chineseDate"] == c23["basic"]["chineseDate"]
    assert c0["basic"]["chineseDate"] != c23["basic"]["chineseDate"], "早子时 and 晚子时 should have distinct day/hour pillars"
    assert "午" in c_idx6["basic"]["time"], f"--time-index 6 should be 午时, got {c_idx6['basic']['time']}"

    # 2.4 Invalid inputs, impossible dates, fake leap, conflicting flags, and before-birth horoscope must fail loudly
    run_chart("--solar", "1995-10-24", "--time", "下午两点", "--gender", "男", expect_ok=False)
    run_chart("--solar", "1995-10-24", "--time", "25", "--gender", "男", expect_ok=False)
    run_chart("--solar", "1995-10-24", "--time", "10", "--gender", "未知", expect_ok=False)
    run_chart("--solar", expect_ok=False)
    run_chart("--solar", "abc", expect_ok=False)
    run_chart("--solar", "2024-02-30", expect_ok=False)
    run_chart("--solar", "2023-02-29", expect_ok=False)
    run_chart("--lunar", "1995-09-01", "--leap", expect_ok=False)
    run_chart("--solar", "1995-10-24", "--leap", expect_ok=False)
    run_chart("--solar", "1995-10-24", "--lunar", "1995-09-01", expect_ok=False)
    run_chart("--solar", "1995-10-24", "--time", "10", "--time-index", "5", expect_ok=False)
    run_chart("--solar", "1995-10-24", "--year", "2026", "--horoscope", "2026-06-15", expect_ok=False)
    run_chart("--solar", "1995-10-24", "--format", "invalid", expect_ok=False)
    before_birth = run_chart("--solar", "2020-05-01", "--time", "10", "--year", "2019", expect_ok=False)
    assert "早于命主出生年份" in before_birth.stderr

    # 2.4b Chinese time expression support (e.g. 14点30分 -> 未时)
    c_cn = json.loads(run_chart("--solar", "1995-10-24", "--time", "14点30分", "--gender", "男", "--format", "json").stdout)
    assert "未" in c_cn["basic"]["time"]

    # 2.4c Childhood limit (童限) should be labeled 童限 with empty adult decadal range
    child_md = run_chart("--solar", "2020-05-01", "--time", "10", "--gender", "男", "--year", "2022", "--format", "markdown").stdout
    assert "当前童限" in child_md and "尚未起大限" in child_md and "undefined" not in child_md
    child_json = json.loads(run_chart("--solar", "2020-05-01", "--time", "10", "--gender", "男", "--year", "2022", "--format", "json").stdout)
    assert child_json["horoscope"]["decadal"]["isChildhoodLimit"] is True and child_json["horoscope"]["decadal"]["range"] == []

    # 2.5 Markdown output includes minorStars mutagen, key adjectiveStars, changsheng12, conventions, and --year/--horoscope
    md_1996 = run_chart("--solar", "1996-05-10", "--time", "12:30", "--gender", "男", "--year", "2026", "--format", "markdown").stdout
    assert "文昌[得](科)" in md_1996, "Markdown table dropped minorStar mutagen (科) on 文昌"
    assert "| 长生 |" in md_1996 and "| 重要杂曜 |" in md_1996
    assert "排盘口径" in md_1996
    for adj in ["红鸾", "天喜", "天刑", "空亡"]:
        assert adj in md_1996, f"Missing key adjectiveStar {adj} in Markdown output"
    assert "运限推算" in md_1996 and "当前大限" in md_1996 and "流年太岁" in md_1996
    assert "流年重点宫职" in md_1996 and "大限重点宫职" in md_1996

    # 2.6 Monthly palaceStemBranch must be separated from monthStemBranch (no mixing 财帛 with 甲午)
    horo_md = run_chart("--solar", "1995-10-24", "--time", "寅", "--gender", "男", "--horoscope", "2026-06-15", "--format", "markdown").stdout
    assert "甲午月 → 落本命财帛 [宫干支 庚辰]" in horo_md, f"Monthly stem-branch separation failed:\n{horo_md}"
    assert "丙午年 → 落本命夫妻 [宫干支 壬午]" in horo_md, f"Yearly stem-branch separation failed:\n{horo_md}"
    assert "禄[天同·命宫]" in horo_md, "Yearly mutagen should include target palace"

    horo_json = json.loads(
        run_chart("--solar", "1995-10-24", "--time", "寅", "--gender", "男", "--horoscope", "2026-06-15", "--format", "json").stdout
    )
    assert horo_json["horoscope"]["monthly"]["monthStemBranch"] == "甲午"
    assert horo_json["horoscope"]["monthly"]["palaceName"] == "财帛"
    assert horo_json["horoscope"]["monthly"]["palaceStemBranch"] == "庚辰"
    assert len(horo_json["horoscope"]["yearly"]["mutagenDetails"]) == 4
    assert horo_json["basic"]["conventions"]["trueSolarTime"] is False
    print(f"chart.js OK: Solar=1998-05-18, Laiyin={orig_palaces[0]['name']}, Hour23={c23['basic']['time']}, Horoscope=OK")


def test_168_matrix_against_iztro():
    print("\n=== 3. Checking references/shisi-zhuixing.md (168 matrix vs iztro) ===")
    stars_md = read_text("references/shisi-zhuixing.md")
    for s in ["紫微", "天機", "太陽", "武曲", "天同", "廉貞", "天府", "太陰", "貪狼", "巨門", "天相", "天梁", "七殺", "破軍"]:
        assert f"**{s}**" in stars_md, f"Missing star {s} in matrix"

    # Programmatically compare all 168 cells against iztro STARS_INFO
    node_code = r"""
const fs = require("fs");
const { STARS_INFO } = require("iztro/lib/data/stars");
const bMap = { miao:"庙", wang:"旺", de:"得", li:"利", ping:"平", bu:"不", xian:"陷" };
const izBranches = ["寅","卯","辰","巳","午","未","申","酉","戌","亥","子","丑"];
const targetBranches = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
const keyMap = {
  "紫微":"ziweiMaj","天机":"tianjiMaj","太阳":"taiyangMaj","武曲":"wuquMaj",
  "天同":"tiantongMaj","廉贞":"lianzhenMaj","天府":"tianfuMaj","太阴":"taiyinMaj",
  "贪狼":"tanlangMaj","巨门":"jumenMaj","天相":"tianxiangMaj","天梁":"tianliangMaj",
  "七杀":"qishaMaj","破军":"pojunMaj"
};
const t2s = {"廟":"庙","機":"机","陽":"阳","貞":"贞","陰":"阴","貪":"贪","門":"门","殺":"杀","軍":"军"};
const norm = s => s.split("").map(c => t2s[c] || c).join("");
const md = fs.readFileSync("references/shisi-zhuixing.md", "utf8");
let diffs = [];
let checked = 0;
for (const line of md.split("\n")) {
  const m = line.match(/^\|\s*\*\*(.+?)\*\*\s*\|(.+)\|$/);
  if (!m) continue;
  const star = norm(m[1].trim());
  const cells = m[2].split("|").map(c => norm(c.trim()));
  const izKey = keyMap[star];
  if (!izKey) continue;
  const arr = STARS_INFO[izKey].brightness;
  for (let i = 0; i < 12; i++) {
    const br = targetBranches[i];
    const izVal = bMap[arr[izBranches.indexOf(br)]] || arr[izBranches.indexOf(br)];
    checked++;
    if (cells[i] !== izVal) diffs.push(`${star}@${br}: ref=${cells[i]} vs iztro=${izVal}`);
  }
}
console.log(JSON.stringify({ checked, diffs }));
"""
    res = subprocess.run(["node", "-e", node_code], cwd=BASE_DIR, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    assert res.returncode == 0, f"iztro 168-matrix check failed: {res.stderr}"
    parsed = json.loads(res.stdout)
    assert parsed["checked"] == 168, f"Expected 168 checked cells, got {parsed['checked']}"
    assert not parsed["diffs"], f"168 matrix mismatches: {parsed['diffs']}"

    # Verify Southern Dipper ranks & no simplified leaks
    assert stars_md.count("南斗第一星") == 1, "Only 天府 should be 南斗第一星"
    assert "南斗第三星（益算善星）" in stars_md
    assert "南斗第二星（蔭星、壽星）" in stars_md
    assert "南斗第五星（印星）" in stars_md
    assert "与" not in stars_md and "罗网" not in stars_md
    print("shisi-zhuixing.md 168 matrix (0/168 diffs) & star ranks OK!")


def test_palaces_and_triads():
    print("\n=== 4. Checking shier-gong.md & jiankang.md triads & clamping ===")
    sg = read_text("references/shier-gong.md")
    order = ["命宮", "兄弟宮", "夫妻宮", "子女宮", "財帛宮", "疾厄宮", "遷移宮", "交友宮", "事業宮", "田宅宮", "福德宮", "父母宮"]

    # Parse 三方四正 table
    sec = sg.split("### 三方四正")[1].split("### 宮位互化")[0]
    rows = {}
    for line in sec.splitlines():
        m = re.match(r"^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$", line)
        if not m or m.group(1) in ("本宮", "------") or m.group(1).startswith("-"):
            continue
        palace = m.group(1).strip()
        opp = m.group(2).strip()
        triads = {x.strip() for x in m.group(3).split("、")}
        rows[palace] = (opp, triads)

    assert len(rows) == 12, f"Expected all 12 palaces in 三方四正 table, got {len(rows)}"
    for i, p in enumerate(order):
        expected_opp = order[(i + 6) % 12]
        expected_triads = {order[(i + 4) % 12], order[(i + 8) % 12]}
        assert rows[p] == (expected_opp, expected_triads), f"Wrong triad for {p}: got {rows[p]}, expected {(expected_opp, expected_triads)}"

    # Clamping conditions
    assert "寅、辰時生人分夾未宮" in sg and "申、戌時生人分夾丑宮" in sg
    assert "農曆三、五月生人分夾未宮" in sg and "農曆九、十一月生人分夾丑宮" in sg
    assert "丑、未時生人分夾丑、未" not in sg
    assert "農曆四月、十月生人分夾丑、未" not in sg

    # jiankang.md triads
    jk = read_text("references/jiankang.md")
    jk_sec = jk.split("### 三方四正組成")[1].split("### 分析原則")[0]
    assert "| **三合** | 兄弟宮 |" in jk_sec
    assert "| **三合** | 田宅宮 |" in jk_sec
    assert "| **三合** | 交友宮 |" not in jk_sec
    assert "化忌入大限父母宮" in jk
    print("shier-gong.md & jiankang.md 12-palace triads & clamping OK!")


def test_geju_and_consistency():
    print("\n=== 5. Checking references/geju.md schema & neutral/malefic split ===")
    geju_md = read_text("references/geju.md")
    assert "對宮亦空宮" not in geju_md
    assert "祿存在夾宮" not in geju_md
    assert "貪狼或七殺在三方" not in geju_md
    assert "開創變動格（中性格局）" in geju_md
    assert "紫府朝垣格" in geju_md
    assert "羊陀夾忌為敗局" in geju_md

    # 命無正曜格 must be before ## 凶格 (neutral, not malefic)
    neutral_part, malefic_part = geju_md.split("\n## 凶格\n", 1)
    assert "### 命無正曜格" in neutral_part, "命無正曜格 should be under neutral patterns, not 凶格"
    malefic_patterns_only = malefic_part.split("## 格局高低判斷")[0]
    assert "**breaking**：" not in malefic_patterns_only, "凶格 should use aggravating/mitigating, not breaking"
    assert "**aggravating**：" in malefic_patterns_only and "**mitigating**：" in malefic_patterns_only
    print("geju.md schema & patches OK!")


def test_sihua_and_qintian():
    print("\n=== 6. Checking sihua.md & qintian-sihua.md vs iztro 10-stem table ===")
    sihua_md = read_text("references/sihua.md")
    qintian_md = read_text("references/qintian-sihua.md")

    assert "自立格（六內我宮：命、財、疾、官、田、福）" in sihua_md
    assert "他立格 / 他蔭格（六外他宮：兄、夫、子、遷、交、父）" in sihua_md
    assert "忌沖疾厄宮" in qintian_md and "沖六則一亡" in qintian_md
    assert "忌冲交友宫（冲六则一亡）" not in qintian_md
    assert "与 `sihua.md` 的通用四化表可能略有不同" not in qintian_md

    t2s = str.maketrans("貞軍陽機陰貪門輔", "贞军阳机阴贪门辅")

    def parse_sihua_table(md_text):
        tbl = {}
        for line in md_text.splitlines():
            m = re.match(r"^\|\s*\*{0,2}([甲乙丙丁戊己庚辛壬癸])\*{0,2}\s*\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|\s*([^|]+)\|$", line)
            if m:
                stem = m.group(1)
                tbl[stem] = [m.group(i).strip().translate(t2s) for i in range(2, 6)]
        return tbl

    s_tbl = parse_sihua_table(sihua_md)
    q_tbl = parse_sihua_table(qintian_md)
    assert len(s_tbl) == 10 and s_tbl == q_tbl, f"sihua.md and qintian-sihua.md tables differ: {s_tbl} vs {q_tbl}"

    # Verify against iztro runtime
    node_code = r"""
const { astro } = require("iztro");
const stems = ["甲","乙","丙","丁","戊","己","庚","辛","壬","癸"];
const out = {};
for (let y = 1984; y <= 1993; y++) {
  const a = astro.byLunar(`${y}-06-15`, 0, "男", false, true, "zh-CN");
  const mut = {};
  for (const p of a.palaces) {
    for (const s of [...p.majorStars, ...p.minorStars]) {
      if (s.mutagen) mut[s.mutagen] = s.name;
    }
  }
  out[stems[y - 1984]] = [mut["禄"], mut["权"], mut["科"], mut["忌"]];
}
console.log(JSON.stringify(out));
"""
    res = subprocess.run(["node", "-e", node_code], cwd=BASE_DIR, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    assert res.returncode == 0
    iz_tbl = json.loads(res.stdout)
    assert s_tbl == iz_tbl, f"sihua table mismatch vs iztro: {s_tbl} vs {iz_tbl}"
    print("sihua.md & qintian-sihua.md 10-stem alignment with iztro OK!")


def test_domain_references():
    print("\n=== 7. Checking hunyin, shiye-caifu, wuxing, heluo, daxian, fuzhu ===")
    hunyin_md = read_text("references/hunyin.md")
    assert "左輔右弼若單星入夫妻，主第三者或二婚風險" in hunyin_md
    assert "男命尤佳" not in hunyin_md
    assert "## 夫妻宮三方四正分析" in hunyin_md and "## 四化入夫妻宮" in hunyin_md

    shiye_md = read_text("references/shiye-caifu.md")
    assert "財帛宮化祿 沖 田宅宮" not in shiye_md
    assert "十四主星入財帛宮速查" in shiye_md

    wuxing_md = read_text("references/wuxing-shengke.md")
    assert "奔波勞苦，主官非殘疾" in wuxing_md
    assert "水火既濟，反而有利" not in wuxing_md
    assert "武曲（陽金）" not in wuxing_md
    assert "若午宮（火）為命宮" not in wuxing_md
    assert "陰柔輔星（左輔" not in wuxing_md

    heluo_md = read_text("references/heluo-guaxiang.md")
    assert "| **命遷線** | 命宮 + 遷移宮 | 1-7 |" in heluo_md
    assert "| **命遷線** | 命宮 + 遷移宮 | 1-6 |" not in heluo_md
    assert "去零取十位數" in heluo_md

    # Verify 12-palace 氣數位 table mathematically (+8 mod 12)
    qishu_order = ["命宮", "兄弟", "夫妻", "子女", "財帛", "疾厄", "遷移", "交友", "官祿", "田宅", "福德", "父母"]
    q_sec = heluo_md.split("### 十二宮氣數位速查")[1].split("### 氣數位四化判斷原則")[0]
    q_rows = {}
    for line in q_sec.splitlines():
        m = re.match(r"^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$", line)
        if not m or m.group(1) in ("本宮", "------") or m.group(1).startswith("-"):
            continue
        k = m.group(1).strip().replace("宮", "")
        v = m.group(2).strip().replace("宮", "")
        q_rows[k] = v
    assert len(q_rows) == 12
    for i, p in enumerate(qishu_order):
        kp = p.replace("宮", "")
        expected = qishu_order[(i + 8) % 12].replace("宮", "")
        assert q_rows[kp] == expected, f"Bad 氣數位 for {kp}: got {q_rows[kp]}, expected {expected}"

    dl_md = read_text("references/daxian-liunian.md")
    assert "斗君口訣" in dl_md
    assert "正月由斯起太歲" in dl_md
    assert "太歲宮中便起正" in dl_md and "正月（1月）" in dl_md
    assert "流年歲支起子位" not in dl_md
    assert "正月：流月命宮在流年命宮" not in dl_md

    fz_md = read_text("references/fuzhu-xing.md")
    assert "\n#\n" not in fz_md, "Found stray standalone # heading in fuzhu-xing.md"
    print("Domain references checks OK!")


def test_xingqing_and_celebrities():
    print("\n=== 8. Checking xingqing-mingli.md 14 stars & verifying all celebrity charts ===")
    xq = read_text("references/xingqing-mingli.md")
    for s in ["紫微", "天機", "太陽", "武曲", "天同", "廉貞", "天府", "太陰", "貪狼", "巨門", "天相", "天梁", "七殺", "破軍"]:
        assert f"## {s}星" in xq, f"Missing section ## {s}星 in xingqing-mingli.md"
    for bad in ["擬幹", "醜", "鬥數"]:
        assert bad not in xq, f"Found conversion typo '{bad}' in xingqing-mingli.md"

    # Extract all celebrity rows and verify each against iztro
    cn_month = {"正": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10, "冬": 11, "臘": 12}
    cn_day = {
        "初一": 1, "初二": 2, "初三": 3, "初四": 4, "初五": 5, "初六": 6, "初七": 7, "初八": 8, "初九": 9, "初十": 10,
        "十一": 11, "十二": 12, "十三": 13, "十四": 14, "十五": 15, "十六": 16, "十七": 17, "十八": 18, "十九": 19, "二十": 20,
        "廿一": 21, "廿二": 22, "廿三": 23, "廿四": 24, "廿五": 25, "廿六": 26, "廿七": 27, "廿八": 28, "廿九": 29, "三十": 30,
    }
    branches = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]
    t2s = str.maketrans("機陽貞陰貪門殺軍", "机阳贞阴贪门杀军")
    abbrev_map = {
        "紫破": "紫微破军", "紫府": "紫微天府", "紫殺": "紫微七杀", "紫貪": "紫微贪狼",
        "機梁": "天机天梁", "陽梁": "太阳天梁", "武府": "武曲天府", "武破": "武曲破军",
        "廉相": "廉贞天相",
    }

    entries = []
    for line in xq.splitlines():
        m = re.match(r"^\|\s*([^|]+?)\s*\|\s*(\d{4})[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]年([正二三四五六七八九十冬臘])月([^|]+?)\s*\|\s*([子丑寅卯辰巳午未申酉戌亥])時\s*\|\s*([^|]+?)\s*\|", line)
        if m:
            name, year, mo_cn, day_cn, hr_br, pattern = m.groups()
            entries.append({
                "name": name.strip(),
                "lunar": f"{year}-{cn_month[mo_cn]:02d}-{cn_day[day_cn.strip()]:02d}",
                "timeIndex": branches.index(hr_br),
                "pattern": pattern.strip(),
            })

    assert len(entries) >= 20, f"Expected >=20 celebrity rows, got {len(entries)}"
    node_verify = r"""
const { astro } = require("iztro");
const entries = JSON.parse(process.argv[1]);
const results = entries.map(e => {
  const a = astro.byLunar(e.lunar, e.timeIndex, "男", false, true, "zh-CN");
  const ming = a.palaces.find(p => p.name === "命宫");
  const qian = a.palaces.find(p => p.name === "迁移");
  return {
    name: e.name,
    pattern: e.pattern,
    branch: ming.earthlyBranch,
    mingStars: ming.majorStars.map(s => s.name).join("") || "空宫",
    qianStars: qian.majorStars.map(s => s.name).join("") || "空宫",
  };
});
console.log(JSON.stringify(results));
"""
    res = subprocess.run(["node", "-e", node_verify, json.dumps(entries, ensure_ascii=False)], cwd=BASE_DIR, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    assert res.returncode == 0, f"Celebrity verification failed: {res.stderr}"
    for r in json.loads(res.stdout):
        pat = r["pattern"]
        m_pat = re.match(r"^(.+?)坐([子丑寅卯辰巳午未申酉戌亥])", pat)
        assert m_pat, f"Unexpected pattern format for {r['name']}: {pat}"
        claimed_star, claimed_branch = m_pat.group(1), m_pat.group(2)
        assert claimed_branch == r["branch"], f"{r['name']}: claimed branch {claimed_branch} != iztro {r['branch']}"
        if claimed_star == "空宮":
            assert r["mingStars"] == "空宫", f"{r['name']}: expected 空宫, got {r['mingStars']}"
        else:
            expected_stars = abbrev_map.get(claimed_star, claimed_star.translate(t2s))
            assert r["mingStars"] == expected_stars, f"{r['name']}: claimed {expected_stars} != iztro {r['mingStars']}"
    print(f"xingqing-mingli.md 14 stars & {len(entries)} celebrity charts 100% verified against iztro!")


def test_repo_hygiene():
    print("\n=== 9. Checking scripts & README hygiene ===")
    build_py = read_text("scripts/build_references.py")
    assert "/Users/" not in build_py, "Hardcoded local path left in scripts/build_references.py"
    readme = read_text("README.md")
    assert "indexnow.yml" not in readme, "Stale reference to nonexistent indexnow.yml in README.md"
    print("Repo hygiene OK!")


def test_extract_refs_and_skill_budget():
    print("\n=== 10. Checking scripts/extract_refs.js slicer & SKILL.md budget ===")
    extract_js = os.path.join(BASE_DIR, "scripts", "extract_refs.js")
    assert os.path.exists(extract_js), "Missing scripts/extract_refs.js"

    # Mode 1: birth date + topic shiye + year 2026
    r_sy = subprocess.run(
        ["node", extract_js, "--solar", "1995-10-24", "--time", "寅", "--gender", "男", "--year", "2026", "--topic", "shiye"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
    )
    assert r_sy.returncode == 0, f"extract_refs shiye failed: {r_sy.stderr}"
    assert "紫微斗数排盘结果" in r_sy.stdout
    assert "機月同梁格" in r_sy.stdout, "Should detect 機月同梁格 for 1995-10-24 寅 男"
    assert "事業宮三方四正分析" in r_sy.stdout

    # Mode 1b: full mode token reduction check (must be < 50% of raw 8 core reference files)
    r_full = subprocess.run(
        ["node", extract_js, "--solar", "1995-10-24", "--time", "寅", "--gender", "男", "--year", "2026", "--topic", "full", "--no-chart"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
    )
    assert r_full.returncode == 0, f"extract_refs full failed: {r_full.stderr}"
    raw_core_chars = sum(
        len(read_text(f"references/{fn}"))
        for fn in ["shisi-zhuixing.md", "shier-gong.md", "fuzhu-xing.md", "sha-xing.md", "sihua.md", "geju.md", "daxian-liunian.md", "wuxing-shengke.md"]
    )
    assert len(r_full.stdout) < raw_core_chars * 0.5, f"Slice too large: {len(r_full.stdout)} vs {raw_core_chars}"

    # Mode 1c: empty 命宫 chart automatically loads 空宮借對規則 & 命無正曜格
    r_empty = subprocess.run(
        ["node", extract_js, "--lunar", "1907-11-03", "--time", "卯", "--gender", "男", "--topic", "minggong", "--no-chart"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
    )
    assert r_empty.returncode == 0, f"extract_refs empty ming failed: {r_empty.stderr}"
    assert "空宮借對規則" in r_empty.stdout and "命無正曜格" in r_empty.stdout

    # Mode 2: stdin --chart-json -
    chart_json = run_chart("--solar", "1995-10-24", "--time", "寅", "--gender", "男", "--format", "json").stdout
    r_stdin = subprocess.run(
        ["node", extract_js, "--chart-json", "-", "--topic", "hunyin", "--no-chart"],
        input=chart_json, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
    )
    assert r_stdin.returncode == 0 and "夫妻宮三方四正分析" in r_stdin.stdout

    # Mode 3: manual stars/palaces
    r_man = subprocess.run(
        ["node", extract_js, "--stars", "天同,天梁", "--minors", "文昌,擎羊", "--palaces", "命宫,夫妻", "--topic", "hunyin"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
    )
    assert r_man.returncode == 0 and "### 天同星" in r_man.stdout and "## 擎羊星" in r_man.stdout

    # SKILL.md guardrails & slimness check
    skill_md = read_text("SKILL.md")
    for token in ["<HARD-GATE>", "ANTI-CONTAMINATION", "extract_refs.js", "references/", "Short Mode", "Full Mode", "aggravating", "mitigating"]:
        assert token in skill_md, f"Missing critical guardrail '{token}' in SKILL.md"
    assert len(skill_md) < 5500, f"SKILL.md too bloated: {len(skill_md)} chars"
    print(f"extract_refs.js OK (Full slice {len(r_full.stdout)}/{raw_core_chars} chars = {len(r_full.stdout)*100//raw_core_chars}%) & SKILL.md OK ({len(skill_md)} chars)!")


if __name__ == "__main__":
    test_source_books()
    test_chart_js()
    test_168_matrix_against_iztro()
    test_palaces_and_triads()
    test_geju_and_consistency()
    test_sihua_and_qintian()
    test_domain_references()
    test_xingqing_and_celebrities()
    test_repo_hygiene()
    test_extract_refs_and_skill_budget()
    print("\nALL INTEGRATION AND CONSISTENCY TESTS PASSED! 100% VERIFIED!")
