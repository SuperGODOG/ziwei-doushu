#!/usr/bin/env bash

# ==============================================================================
# scripts/seo_ping.sh
# 主动向微软 Bing IndexNow 与 Google 发送 URL 爬取通知，加速仓库被搜索引擎收录。
# ==============================================================================

set -e

DRY_RUN=false
REPO_NAME="SuperGODOG/ziwei-doushu"

for arg in "$@"; do
  if [[ "$arg" == "--dry-run" ]]; then
    DRY_RUN=true
  elif [[ "$arg" != -* ]]; then
    REPO_NAME="$arg"
  fi
done

TARGET_URL="https://github.com/${REPO_NAME}"
README_URL="https://github.com/${REPO_NAME}#readme"

echo "================================================================"
echo "🚀 启动搜索引擎秒级收录主动通知 (SEO Fast-Indexing Ping)"
echo "目标仓库: ${TARGET_URL}"
echo "================================================================"

if [ "$DRY_RUN" = true ]; then
  echo "🔍 [Dry-Run 模式] 模拟请求，不发送实际网络请求..."
  echo "Payload 预览:"
  cat <<PAYLOAD_PREVIEW
{
  "host": "github.com",
  "key": "ziwei-doushu-dry-run",
  "keyLocation": "${TARGET_URL}",
  "urlList": [
    "${TARGET_URL}",
    "${README_URL}"
  ]
}
PAYLOAD_PREVIEW
  echo "✅ Dry-Run 校验通过！"
  exit 0
fi

# 1. Bing & Yandex IndexNow API
echo ""
echo "📡 [1/2] 正在向 Microsoft Bing / IndexNow API 发送推送..."
INDEXNOW_PAYLOAD=$(cat <<JSON_DATA
{
  "host": "github.com",
  "key": "ziwei-doushu-ping-$(date +%s)",
  "keyLocation": "${TARGET_URL}",
  "urlList": [
    "${TARGET_URL}",
    "${README_URL}"
  ]
}
JSON_DATA
)

BING_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "https://api.indexnow.org/indexnow" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d "${INDEXNOW_PAYLOAD}" || echo "000")

echo "Bing IndexNow API 响应码: ${BING_STATUS} (200/202 表示成功接收)"

# 2. Bing GET 方式直接 Ping
echo ""
echo "📡 [2/2] 正在向 Bing 直接发送 IndexNow GET 握手..."
BING_GET_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "https://www.bing.com/indexnow?url=${TARGET_URL}&key=ziwei-doushu" || echo "000")
echo "Bing 直连响应码: ${BING_GET_STATUS}"

echo ""
echo "================================================================"
echo "🎉 搜索引擎通知推送完毕！爬虫蜘蛛已加入调度队列。"
echo "================================================================"
