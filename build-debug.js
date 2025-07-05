import { build } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function debugBuild() {
  try {
    console.log('Starting debug build with CSS minification disabled...');
    
    await build({
      root: path.resolve(__dirname, 'client'),
      build: {
        outDir: path.resolve(__dirname, 'dist/public'),
        emptyOutDir: true,
        cssMinify: false,
        minify: 'esbuild',
        rollupOptions: {
          onwarn(warning, warn) {
            console.log('Build warning:', warning);
            warn(warning);
          }
        }
      },
      configFile: false,
      plugins: []
    });
    
    console.log('Client build completed successfully!');
  } catch (error) {
    console.error('Build failed:', error);
    process.exit(1);
  }
}

debugBuild();