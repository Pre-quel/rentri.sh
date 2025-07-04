#!/usr/bin/env node
import { execSync } from 'child_process';
import { existsSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

console.log('🧪 Testing production build locally...\n');

// Function to recursively list directory contents
function listDirectory(dir, prefix = '') {
  if (!existsSync(dir)) return;
  
  const items = readdirSync(dir);
  items.forEach(item => {
    const fullPath = join(dir, item);
    const stats = statSync(fullPath);
    
    if (stats.isDirectory()) {
      console.log(`${prefix}📁 ${item}/`);
      listDirectory(fullPath, prefix + '  ');
    } else {
      const size = (stats.size / 1024).toFixed(2);
      console.log(`${prefix}📄 ${item} (${size} KB)`);
    }
  });
}

try {
  // First, check if dist exists
  if (existsSync('dist')) {
    console.log('Current dist directory structure:');
    listDirectory('dist');
    console.log('\n---\n');
  }

  // Try to build
  console.log('Running production build...');
  try {
    execSync('npm run build', { stdio: 'inherit', timeout: 60000 });
  } catch (buildError) {
    console.log('\n⚠️  Build command had issues, checking what was created...\n');
  }

  // Check the result
  if (existsSync('dist')) {
    console.log('\nFinal dist directory structure:');
    listDirectory('dist');
    
    // Check specific paths
    console.log('\n---\nChecking critical paths:');
    
    const criticalPaths = [
      'dist/index.js',
      'dist/public',
      'dist/public/index.html',
      'dist/public/assets'
    ];
    
    criticalPaths.forEach(path => {
      if (existsSync(path)) {
        console.log(`✅ ${path} exists`);
        
        // If it's the assets directory, check for CSS files
        if (path === 'dist/public/assets') {
          const assets = readdirSync(path);
          const cssFiles = assets.filter(f => f.endsWith('.css'));
          if (cssFiles.length > 0) {
            console.log(`   Found CSS files: ${cssFiles.join(', ')}`);
          } else {
            console.log('   ⚠️  No CSS files found!');
          }
        }
      } else {
        console.log(`❌ ${path} NOT FOUND`);
      }
    });
  } else {
    console.log('❌ No dist directory created!');
  }

  console.log('\n---\nDiagnosis Summary:');
  console.log('The production server expects:');
  console.log('- Server file at: dist/index.js');
  console.log('- Static files at: dist/public/');
  console.log('- CSS files at: dist/public/assets/*.css');
  
} catch (error) {
  console.error('\n❌ Test failed:', error.message);
}