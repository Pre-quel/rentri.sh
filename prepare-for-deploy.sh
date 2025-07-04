#!/bin/bash
# Quick deployment preparation script

echo "Preparing for deployment..."

# Backup current CSS
cp client/src/index.css client/src/index.css.backup

# Use production CSS (without Tailwind directives)
cp client/src/index.production.css client/src/index.css

echo "✅ Ready for deployment!"
echo ""
echo "Now you can click the Deploy button in Replit."
echo ""
echo "After deployment, run: ./restore-dev-css.sh"