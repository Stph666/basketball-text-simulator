import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    cssMinify: true,
    // 沙箱安全删除机制会拦截 vite 清空 dist 的 rmSync，故关闭自动清空，改为覆盖写入
    emptyOutDir: false,
  },
})
