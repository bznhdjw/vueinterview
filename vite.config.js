import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import AutoImport from 'unplugin-auto-import/vite'

export default defineConfig({
    plugins: [
        vue(),
        vueDevTools(),
        AutoImport({
            // 自动导入 Vue API（可选，但常用）
            imports: ['vue', 'vue-router'],
            // 让 src/utils 下导出的函数都可直接使用（如 waitUntil）
            dirs: ['src/utils'],
            dts: 'src/auto-imports.d.ts',
            eslintrc: {
                enabled: false,
            },
        }),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url))
        },
    },
})