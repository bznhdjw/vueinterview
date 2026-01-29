// src/router/index.js
import { createRouter, createWebHistory } from 'vue-router'

// 动态导入pages目录下的所有.vue文件
const modules = import.meta.glob('../pages/**/*.vue')

// 生成路由配置
function generateRoutes() {
    const routes = []

    // 遍历所有导入的模块
    for (const path in modules) {
        // 将路径转换为路由路径
        // 例如: ../pages/index.vue -> /
        //      ../pages/about.vue -> /about
        //      ../pages/user/profile.vue -> /user/profile
        let routePath = path
            .replace('../pages', '')  // 移除 ../pages 前缀
            .replace(/\.vue$/, '')    // 移除 .vue 后缀
            .replace(/\/index$/, '')  // 移除 /index，使其成为根路径
            .replace(/^\//, '')       // 移除开头的斜杠

        // 如果路径为空，设置为根路径
        if (!routePath) {
            routePath = '/'
        } else {
            routePath = '/' + routePath
        }

        // 创建路由配置
        routes.push({
            path: routePath,
            component: modules[path]
        })
    }

    // 按路径长度排序，确保更具体的路由在前面
    routes.sort((a, b) => {
        const aDepth = a.path.split('/').length
        const bDepth = b.path.split('/').length
        return bDepth - aDepth
    })

    return routes
}

const router = createRouter({
    history: createWebHistory(),
    routes: generateRoutes()
})

export default router