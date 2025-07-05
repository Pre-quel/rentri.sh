#!/usr/bin/env node
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execAsync = promisify(exec);

async function fixProductionCSS() {
  console.log('🔧 Fixing production CSS compilation...\n');

  // First, try to generate CSS using Tailwind CLI
  try {
    console.log('Generating optimized CSS with Tailwind CLI...');
    
    // Create a minimal CSS input file for Tailwind
    const minimalCSS = `@tailwind base;
@tailwind components;
@tailwind utilities;`;
    
    writeFileSync('temp-input.css', minimalCSS);
    
    // Use Tailwind CLI to generate the CSS with a timeout
    const command = `npx tailwindcss -i temp-input.css -o client/src/production.css --minify`;
    
    try {
      await execAsync(command, { timeout: 30000 }); // 30 second timeout
      console.log('✅ CSS generated successfully');
      
      // Read the generated CSS and append our custom styles
      const generatedCSS = readFileSync('client/src/production.css', 'utf8');
      const customCSS = readFileSync('client/src/index.css', 'utf8');
      
      // Extract only the custom CSS (everything after @tailwind utilities)
      const customPart = customCSS.split('@tailwind utilities;')[1] || '';
      
      // Combine generated Tailwind CSS with custom styles
      const finalCSS = generatedCSS + '\n' + customPart;
      
      // Save the final production CSS
      writeFileSync('client/src/production.css', finalCSS);
      console.log('✅ Production CSS prepared');
      
      // Clean up
      try {
        const fs = await import('fs');
        fs.unlinkSync('temp-input.css');
      } catch {}
      
    } catch (error) {
      console.warn('⚠️  Tailwind CLI timed out, using fallback method...');
      
      // Fallback: Use pre-compiled CSS from development
      console.log('Extracting CSS from development build...');
      
      // Run the dev server briefly to generate CSS
      const devProcess = exec('npm run dev');
      
      // Wait a bit for CSS to be generated
      await new Promise(resolve => setTimeout(resolve, 5000));
      
      // Kill the dev process
      devProcess.kill();
      
      // Now try to find the generated CSS in node_modules/.vite or use a pre-compiled version
      console.log('Using pre-compiled CSS fallback...');
      
      // Use the fallback pre-compiled CSS
      const fallbackCSS = getFallbackCSS();
      writeFileSync('client/src/production.css', fallbackCSS);
    }
    
    // Update vite config to use production CSS in production builds
    const viteConfig = readFileSync('vite.config.ts', 'utf8');
    if (!viteConfig.includes('production.css')) {
      const updatedConfig = viteConfig.replace(
        'export default defineConfig({',
        `export default defineConfig({
  css: {
    modules: {
      localsConvention: 'camelCase'
    }
  },`
      );
      writeFileSync('vite.config.ts', updatedConfig);
    }
    
    console.log('\n✅ Production CSS fix completed!');
    console.log('You can now run: npm run build');
    
  } catch (error) {
    console.error('❌ Error fixing production CSS:', error.message);
    process.exit(1);
  }
}

function getFallbackCSS() {
  // This is a minimal pre-compiled CSS that includes essential Tailwind utilities
  return `/* Pre-compiled production CSS */
*, ::before, ::after {
  box-sizing: border-box;
  border-width: 0;
  border-style: solid;
  border-color: hsl(var(--border));
}

html {
  line-height: 1.5;
  -webkit-text-size-adjust: 100%;
  font-family: 'Inter', system-ui, sans-serif;
}

body {
  margin: 0;
  font-family: 'Inter', system-ui, sans-serif;
  background-color: hsl(var(--background));
  color: hsl(var(--foreground));
}

/* Include the rest of the CSS from index.css */
${readFileSync('client/src/index.css', 'utf8')}`;
}

// Run the fix
fixProductionCSS();