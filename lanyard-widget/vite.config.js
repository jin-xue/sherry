import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  base: './',
  publicDir: 'public',
  assetsInclude: ['**/*.glb'],
  // lib 模式下 Vite 不会替换 process.env.NODE_ENV，需要手动注入，否则浏览器抛 "process is not defined"
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    'process.env': '{}',
    'process.platform': JSON.stringify('browser'),
    'process.version': JSON.stringify(''),
  },
  build: {
    outDir: path.resolve(__dirname, '../lanyard-dist'),
    emptyOutDir: true,
    lib: {
      entry: path.resolve(__dirname, 'src/main.jsx'),
      name: 'AboutLanyard',
      formats: ['es'],
      fileName: () => 'about-lanyard.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'about-lanyard-[name][extname]',
      },
    },
  },
});
