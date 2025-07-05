#!/usr/bin/env node
import { execSync } from 'child_process';
import { existsSync, mkdirSync, cpSync, rmSync, readdirSync } from 'fs';
import { join } from 'path';

console.log('🔨 Starting production build...\n');

try {
  // Clean previous build
  if (existsSync('dist')) {
    console.log('Cleaning previous build...');
    rmSync('dist', { recursive: true, force: true });
  }

  // Run Vite build first
  console.log('Building client with Vite...');
  execSync('npx vite build', { stdio: 'inherit' });

  // Run esbuild for server
  console.log('\nBuilding server with esbuild...');
  execSync('npx esbuild server/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist', { stdio: 'inherit' });

  // Ensure the static files are accessible from where the server expects them
  // The server runs from dist/index.js and expects static files at dist/public
  console.log('\nVerifying build structure...');
  
  const distPublic = join('dist', 'public');
  if (existsSync(distPublic)) {
    console.log('✅ Static files are in the correct location: dist/public');
    
    // List the contents to verify CSS is there
    const files = readdirSync(distPublic);
    console.log('\nStatic files found:');
    files.forEach(file => console.log(`  - ${file}`));
    
    // Check for CSS files specifically
    const cssFiles = files.filter(f => f.endsWith('.css'));
    if (cssFiles.length > 0) {
      console.log(`\n✅ Found ${cssFiles.length} CSS file(s)`);
    } else {
      console.warn('\n⚠️  Warning: No CSS files found in build output!');
    }
  } else {
    console.error('❌ Error: Static files directory not found at expected location!');
    process.exit(1);
  }

  console.log('\n✅ Production build completed successfully!');
  console.log('\nTo run in production mode:');
  console.log('  npm run start');
  
} catch (error) {
  console.error('\n❌ Build failed:', error.message);
  process.exit(1);
}