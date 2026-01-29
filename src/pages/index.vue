<template>
  <el-container class="w-full h-full flex items-center justify-center">
    <el-form class="rounded-lg border-2 p-8 bg-white shadow">
      <el-row class="flex items-center">
        <el-col :span="6">
          <span class="text-black">用户名：</span>
        </el-col>
        <el-col :span="18">
          <el-input v-model="name" placeholder="请输入用户名"/>
        </el-col>
      </el-row>
      <el-row class="mt-5 flex items-center">
        <el-col :span="6">
          <span class="text-black">密码：</span>
        </el-col>
        <el-col :span="18">
          <el-input v-model="password" placeholder="请输入密码"/>
        </el-col>
      </el-row>
      <el-row class="mt-5 flex justify-center">
        <el-button @click="handleClick" class="bg-blue-500 border-2 rounded p-2">创建用户</el-button>
        <el-button @click="login" class="bg-blue-500 border-2 rounded p-2">登录</el-button>
      </el-row>
    </el-form>
  </el-container>
</template>

<script setup lang="ts">
import {onMounted, ref} from "vue";
import { $user } from '@/api/useApi'
import {useRouter} from "vue-router";
import {ElMessage} from "element-plus";

const users = ref()
const name = ref<string>('')
const password = ref<string>('')
const router = useRouter()

// 加载用户列表
const loadUsers = async () => {
  try {
    const response = await $user.getAllUsers()
    users.value = response.data
  } catch (error) {
    console.error('加载用户失败：', error)
  }
}

// 页面加载时获取用户列表
onMounted(() => {
  loadUsers()
})


const handleClick = async ()=>{
  await $user.createUser({name:name.value, password:password.value})
  console.log('name', name.value, 'password', password.value)
}

const login = async ()=>{
  try {
    const response = await $user.login({
      name: name.value,
      password: password.value
    })
    // 检查响应状态
    if (response.status === 401 || !response.data.success) {
      // 登录失败
      ElMessage.error(response.data.message || '用户名或密码错误')
      return
    }
    // 登录成功
    ElMessage.success('登录成功')
    router.push('/interview')
  } catch (error: any) {
    // 捕获其他错误（网络错误等）
    if (error.response) {
      // 如果是401，已经在上面的if中处理了，这里处理其他错误
      ElMessage.error(error.response.data?.message || '登录失败')
    } else {
      ElMessage.error('网络错误，请稍后重试')
      console.error('登录失败：', error)
    }
  }
}
</script>