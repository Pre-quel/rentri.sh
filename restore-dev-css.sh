#!/bin/bash
# Restore development CSS after deployment

echo "Restoring development CSS..."

if [ -f "client/src/index.css.backup" ]; then
  cp client/src/index.css.backup client/src/index.css
  rm client/src/index.css.backup
  echo "✅ Development CSS restored!"
else
  echo "❌ No backup found. Please check your git history."
fi