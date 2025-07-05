#!/bin/bash

echo "🚀 Starting production build..."

# Check if production CSS exists
if [ ! -f "client/src/production.css" ]; then
    echo "❌ Error: production.css not found!"
    echo "Please run: npx tailwindcss -i ./client/src/index.css -o ./client/src/production.css --minify"
    exit 1
fi

# Clean previous build
echo "Cleaning previous build..."
rm -rf dist

# Swap CSS files
echo "Preparing production CSS..."
mv client/src/index.css client/src/index.css.dev
cp client/src/production.css client/src/index.css

# Run the build
echo "Building application..."
npm run build

# Store exit code
BUILD_EXIT_CODE=$?

# Always restore development CSS
echo "Restoring development CSS..."
mv client/src/index.css.dev client/src/index.css

if [ $BUILD_EXIT_CODE -eq 0 ]; then
    echo "✅ Production build completed successfully!"
    echo "To deploy, run: npm run start"
else
    echo "❌ Build failed!"
    exit $BUILD_EXIT_CODE
fi