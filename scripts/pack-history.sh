#!/bin/bash
# 사용: npm run history:pack -- 3   → 3조_History.zip
set -e
TEAM="${1:?조번호를 넣어주세요. 예: npm run history:pack -- 3}"
node scripts/scan-secrets.mjs history
OUT="${TEAM}조_History"
rm -rf "/tmp/$OUT" "$OUT.zip"
cp -R history "/tmp/$OUT"
(cd /tmp && zip -rq "$OLDPWD/$OUT.zip" "$OUT" -x '*/.gitkeep' '*.DS_Store')
echo "✓ $OUT.zip 생성"; unzip -l "$OUT.zip" | tail -n +1
