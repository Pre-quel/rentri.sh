# Deployment Guide for Slug.ss

## Quick Start

To deploy this application, follow these steps:

### 1. Prepare for Production

First, ensure the production CSS is built:
```bash
npx tailwindcss -i ./client/src/index.css -o ./client/src/production.css --minify
```

### 2. Build for Production

Run the production build script:
```bash
./build-for-production.sh
```

This script will:
- Swap development CSS with production CSS
- Build the application
- Restore development CSS after build

### 3. Deploy on Replit

Click the "Deploy" button in Replit to deploy your application.

## Important Notes

### CSS Build Issue
- **Problem**: Tailwind CSS directives cause timeouts during production builds
- **Solution**: We pre-compile CSS and swap files during build
- **Development**: Uses @tailwind directives (works fine)
- **Production**: Uses pre-compiled CSS (no timeouts)

### If Build Fails
1. Check that `production.css` exists
2. Try running the Tailwind build command again
3. Ensure no syntax errors in your CSS

### Testing Production Locally
```bash
npm run start
```

This will run the production server on port 5000.

## Troubleshooting

### "SyntaxError: Unexpected token '.'"
This means the CSS wasn't properly compiled. Run:
```bash
npx tailwindcss -i ./client/src/index.css -o ./client/src/production.css --minify
./build-for-production.sh
```

### CSS looks broken in production
Make sure you ran the build script, not just `npm run build`.

### Build times out
The build script should prevent this, but if it happens:
1. Kill the process (Ctrl+C)
2. Check that `client/src/index.css` has @tailwind directives
3. Run the build script again

## Success!
Once deployed, your application will be available at your Replit app URL.