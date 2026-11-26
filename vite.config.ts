import { defineConfig } from 'vitest/config';

export default defineConfig({
  // 相対パスで出力する（どのパスに置いても動くように）
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
