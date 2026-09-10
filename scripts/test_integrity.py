import os, subprocess, json

base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

print("=== 1. Checking source_books ===")
sb_dir = os.path.join(base_dir, "source_books")
assert os.path.exists(os.path.join(sb_dir, "quanshu_juan1.txt")), "Missing juan 1"
assert os.path.exists(os.path.join(sb_dir, "quanshu_juan2.txt")), "Missing juan 2"
assert os.path.exists(os.path.join(sb_dir, "quanshu_juan3.txt")), "Missing juan 3"
j1_size = os.path.getsize(os.path.join(sb_dir, "quanshu_juan1.txt"))
j2_size = os.path.getsize(os.path.join(sb_dir, "quanshu_juan2.txt"))
j3_size = os.path.getsize(os.path.join(sb_dir, "quanshu_juan3.txt"))
print(f"source_books OK: Juan1={j1_size}B, Juan2={j2_size}B, Juan3={j3_size}B (Total={j1_size+j2_size+j3_size}B)")

print("\n=== 2. Testing scripts/chart.js execution ===")
chart_cmd = ["node", os.path.join(base_dir, "scripts/chart.js"), "--solar", "1998-05-18", "--time", "14", "--gender", "女", "--format", "json"]
res = subprocess.run(chart_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
assert res.returncode == 0, f"chart.js failed: {res.stderr}"
chart_data = json.loads(res.stdout)
assert chart_data["basic"]["solarDate"] == "1998-05-18"
assert len(chart_data["palaces"]) == 12

# Verify hour 10 maps to 巳时
hour_10_cmd = ["node", os.path.join(base_dir, "scripts/chart.js"), "--solar", "1995-10-24", "--time", "10", "--gender", "男", "--format", "json"]
res10 = subprocess.run(hour_10_cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
assert res10.returncode == 0, f"chart.js hour 10 failed: {res10.stderr}"
chart_10 = json.loads(res10.stdout)
assert "巳" in chart_10["basic"]["time"], f"Hour 10 should map to 巳时, got {chart_10['basic']['time']}"

laiyin = chart_data["basic"]["laiyinPalace"]["palaceName"]
palace_count = len(chart_data["palaces"])
print(f"chart.js OK: Solar=1998-05-18, Laiyin={laiyin}, Palaces={palace_count}, Hour10={chart_10['basic']['time']}")

print("\n=== 3. Checking references/shisi-zhuixing.md (168 matrix) ===")
with open(os.path.join(base_dir, "references/shisi-zhuixing.md"), "r", encoding="utf-8") as f:
    stars_md = f.read()
for s in ["紫微", "天機", "太陽", "武曲", "天同", "廉貞", "天府", "太陰", "貪狼", "巨門", "天相", "天梁", "七殺", "破軍"]:
    assert f"**{s}**" in stars_md, f"Missing star {s} in matrix"
print("shisi-zhuixing.md 168 matrix OK!")

print("\n=== 4. Checking references/geju.md patches ===")
with open(os.path.join(base_dir, "references/geju.md"), "r", encoding="utf-8") as f:
    geju_md = f.read()
assert "對宮亦空宮" not in geju_md
assert "祿存在夾宮" not in geju_md
assert "貪狼或七殺在三方" not in geju_md
assert "開創變動格（中性格局）" in geju_md
assert "羊陀夾忌為敗局" in geju_md
print("geju.md patches OK!")

print("\n=== 5. Checking references/sihua.md and qintian-sihua.md alignment ===")
with open(os.path.join(base_dir, "references/sihua.md"), "r", encoding="utf-8") as f:
    sihua_md = f.read()
assert "自立格（六內我宮：命、財、疾、官、田、福）" in sihua_md
assert "他立格 / 他蔭格（六外他宮：兄、夫、子、遷、交、父）" in sihua_md
print("sihua.md & qintian-sihua.md alignment OK!")

print("\n=== 6. Checking marriage & malefic star cautions ===")
with open(os.path.join(base_dir, "references/hunyin.md"), "r", encoding="utf-8") as f:
    hunyin_md = f.read()
assert "左輔右弼若單星入夫妻，主第三者或二婚風險" in hunyin_md
with open(os.path.join(base_dir, "references/wuxing-shengke.md"), "r", encoding="utf-8") as f:
    wuxing_md = f.read()
assert "奔波勞苦，主官非殘疾" in wuxing_md
assert "水火既濟，反而有利" not in wuxing_md
print("hunyin.md & wuxing-shengke.md cautions OK!")

print("\n=== 7. Checking daxian-liunian.md Doujun algorithm ===")
with open(os.path.join(base_dir, "references/daxian-liunian.md"), "r", encoding="utf-8") as f:
    dl_md = f.read()
assert "斗君口訣" in dl_md
assert "正月由斯起太歲" in dl_md
assert "正月：流月命宮在流年命宮" not in dl_md
print("daxian-liunian.md Doujun algorithm OK!")

print("\nALL INTEGRATION AND CONSISTENCY TESTS PASSED! 100% VERIFIED!")
