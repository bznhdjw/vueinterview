// src/api/useApi.ts
import axios from 'axios'

// 创建 axios 实例
const api = axios.create({
    baseURL: 'http://localhost:5432/api/v1',
    timeout: 5000,
    headers: {
        'Content-Type': 'application/json'
    }
})

// 用户数据类型
interface UserData {
    name: string
    password: string
}

interface User {
    id: number
    name: string
    password: string
}

// 登录响应类型
interface LoginResponse {
    success: boolean
    message: string
    user?: User
}

// 用户相关 API
export const $user = {
    // 创建用户（注册）
    createUser: (userData: UserData) => {
        return api.post<User>('/users', {
            name: userData.name,
            password: userData.password
        })
    },

    // 获取所有用户
    getAllUsers: () => {
        return api.get<User[]>('/users')
    },

    // 根据 ID 获取用户
    login: (userData: UserData) => {
        return api.post<LoginResponse>('/users/login', {
            name: userData.name,
            password: userData.password
        })
    },

    // 更新用户
    updateUser: (id: number, userData: UserData) => {
        return api.put<User>(`/users/${id}`, {
            name: userData.name,
            password: userData.password
        })
    },

    // 删除用户
    deleteUser: (id: number) => {
        return api.delete(`/users/${id}`)
    }
}

export const $speechRecogniser = {
    speechRecognise: (audioBase64: String) =>{
        return api.post<String>(`/speechRecogniser`,audioBase64, {
            headers: {
                'Content-Type': 'text/plain'
            },
            timeout: 60000
        })
    }
}

export const $tts = {
    tts: (text: String) =>{
        return api.post<ArrayBuffer>(`/tts`, {text: text}, {
            responseType: 'arraybuffer',
            timeout: 60000
        })
    }
}