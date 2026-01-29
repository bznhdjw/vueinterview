<template>
    <canvas id="canvas" class="w-full"/>
</template>

<script setup lang="ts">
import * as PIXI from "pixi.js"
import {onBeforeUnmount, onMounted, ref} from "vue";
import { Ticker } from '@pixi/ticker'
import {$tts} from "@/api/useApi.ts";

const app = ref<PIXI.Application | null>(null)
const modelOriginalWidth = ref<number>(0)
const modelOriginalHeight = ref<number>(0)
const isInitialized = ref(false)
const motionSync = ref<any>(null)
let MotionSync: any = null
let Live2DModel: any = null

const speak = async (text: string):Promise<void> => {
  if (!motionSync.value) {
    console.warn('MotionSync 未初始化')
    return
  }

  try {
    console.log('=== TTS 调试信息 ===')
    console.log('请求文本:', text, '长度:', text.length, '字符')

    // 记录请求时间
    const requestStartTime = performance.now()

    const voice = await $tts.tts(text)
    const requestEndTime = performance.now()
    console.log('请求耗时:', (requestEndTime - requestStartTime).toFixed(2), 'ms')

    // 检查响应数据
    console.log('接收到的原始数据大小:', voice.data.byteLength, 'bytes (', (voice.data.byteLength / 1024).toFixed(2), 'KB)')

    if (voice.data.byteLength < 100) {
      console.error('❌ 错误：音频数据太小，可能未正确生成')
      return
    }

    // 检查文件格式
    const dataView = new DataView(voice.data)
    const riff = String.fromCharCode(dataView.getUint8(0), dataView.getUint8(1), dataView.getUint8(2), dataView.getUint8(3))
    const wave = String.fromCharCode(dataView.getUint8(8), dataView.getUint8(9), dataView.getUint8(10), dataView.getUint8(11))
    console.log('文件格式标识:', riff, wave)

    if (riff !== 'RIFF' || wave !== 'WAVE') {
      console.error('❌ 错误：不是有效的 WAV 文件格式')
      return
    }

    // 读取 WAV 文件头信息
    const fileSize = dataView.getUint32(4, true) + 8
    const sampleRate = dataView.getUint32(24, true)
    const channels = dataView.getUint16(22, true)
    const bitsPerSample = dataView.getUint16(34, true)
    const dataSize = voice.data.byteLength > 44 ? dataView.getUint32(40, true) : 0

    console.log('WAV 文件头信息:')
    console.log('  - 文件头声明的文件大小:', fileSize, 'bytes')
    console.log('  - 实际接收到的文件大小:', voice.data.byteLength, 'bytes')
    console.log('  - 采样率:', sampleRate, 'Hz')
    console.log('  - 声道数:', channels)
    console.log('  - 位深度:', bitsPerSample, 'bit')
    console.log('  - 数据块大小:', dataSize, 'bytes')

    // 检查采样率是否异常
    if (sampleRate > 48000) {
      console.warn('⚠️ 警告：采样率异常高 (', sampleRate, 'Hz)，可能导致文件很大但时长很短')
    } else if (sampleRate < 8000) {
      console.warn('⚠️ 警告：采样率异常低 (', sampleRate, 'Hz)，音质可能很差')
    }

    // 检查文件大小一致性
    const sizeDiff = Math.abs(fileSize - voice.data.byteLength)
    if (sizeDiff > 10) {
      console.warn('⚠️ 警告：WAV 文件头声明的文件大小与实际接收的大小不一致！')
      console.warn('  差异:', sizeDiff, 'bytes')
      if (fileSize > voice.data.byteLength) {
        console.warn('  可能原因：数据传输被截断，后端未发送完整文件')
      } else {
        console.warn('  可能原因：文件头信息错误')
      }
    }

    // 计算预期时长
    if (dataSize > 0) {
      const bytesPerSecond = sampleRate * channels * (bitsPerSample / 8)
      const expectedDuration = dataSize / bytesPerSecond
      console.log('预期音频时长:', expectedDuration.toFixed(3), '秒')

      // 检查时长是否异常短
      if (expectedDuration < 0.5) {
        console.warn('⚠️ 警告：音频时长异常短 (', expectedDuration.toFixed(3), '秒)')
        console.warn('  可能原因：')
        console.warn('    1. 后端 TTS 生成失败，只生成了部分音频')
        console.warn('    2. 采样率设置错误')
        console.warn('    3. 音频数据被截断')
      }
    }

    // 解码音频
    const audioContext = new window.AudioContext()
    console.log('AudioContext 采样率:', audioContext.sampleRate, 'Hz')

    const audioBuffer = await audioContext.decodeAudioData(voice.data)
    console.log('解码后的 AudioBuffer:')
    console.log('  - 实际时长:', audioBuffer.duration.toFixed(3), '秒')
    console.log('  - 采样率:', audioBuffer.sampleRate, 'Hz')
    console.log('  - 声道数:', audioBuffer.numberOfChannels)
    console.log('  - 样本数:', audioBuffer.length)
    console.log('  - 总样本数:', audioBuffer.length * audioBuffer.numberOfChannels)

    // 最终诊断
    console.log('=== 诊断结果 ===')
    if (audioBuffer.duration < 0.5) {
      console.error('❌ 问题确认：音频时长过短 (', audioBuffer.duration.toFixed(3), '秒)')
      console.error('  建议检查后端 TTS 服务配置和生成逻辑')
    } else {
      console.log('✅ 音频数据正常，时长:', audioBuffer.duration.toFixed(2), '秒')
    }

    // 检查数据完整性
    const actualDataSize = audioBuffer.length * audioBuffer.numberOfChannels * (bitsPerSample / 8)
    if (Math.abs(actualDataSize - dataSize) > 100) {
      console.warn('⚠️ 警告：解码后的数据大小与文件头声明不一致')
    }

    await motionSync.value.play(audioBuffer)
    console.log('✅ 音频已传递给 MotionSync')
  } catch (error){
    console.error('❌ 语音合成或播放失败:', error)
    if (error instanceof Error) {
      console.error('错误详情:', error.message)
      console.error('错误堆栈:', error.stack)
    }
    throw error
  }
}

defineExpose({
  speak,
  isInitialized
})

const resizeCanvas = () => {
  if (!app.value) return

  const canvas = document.getElementById('canvas') as HTMLCanvasElement
  if (!canvas) return

  const container = canvas.parentElement
  if (!container) return

  const width = container.clientWidth || window.innerWidth
  const height = width / 2 // 2:1 宽高比（可根据需要调整）

  // 更新容器高度以匹配宽高比
  container.style.height = `${height}px`

  app.value.renderer.resize(width, height)

  // 如果有模型，调整模型位置和缩放
  if (app.value.stage.children.length > 0 && modelOriginalWidth.value > 0 && modelOriginalHeight.value > 0) {
    const model = app.value.stage.children[0] as any
    if (model) {
      // 计算缩放比例，使模型适应画布
      const scaleX = width / modelOriginalWidth.value
      const scaleY = height / modelOriginalHeight.value
      const scale = Math.min(scaleX, scaleY) * 0.9 // 留一些边距

      model.scale.set(scale, scale)
      model.x = width / 2
      model.y = height / 2
    }
  }
}

onMounted(async ()=>{
  if (typeof window !== 'undefined' && !(window as any).Live2DCubismCore) {
    await new Promise<void>((resolve) => {
      const checkInterval = setInterval(() => {
        if ((window as any).Live2DCubismCore) {
          clearInterval(checkInterval)
          resolve()
        }
      }, 50)

      setTimeout(() => {
        clearInterval(checkInterval)
        resolve() // 超时也继续
      }, 2000)
    })
  }

  if (!(window as any).Live2DCubismCore) {
    console.error('Live2DCubismCore 未加载')
    return
  }

  const live2dModule = await import('pixi-live2d-display/cubism4')
  const motionsyncModule = await import('live2d-motionsync')
  Live2DModel = live2dModule.Live2DModel
  MotionSync = motionsyncModule.MotionSync
  const canvas = document.getElementById('canvas') as HTMLCanvasElement
  const container = canvas.parentElement
  const width = container?.clientWidth || window.innerWidth
  const height = width / 2
  app.value = new PIXI.Application({
    view: canvas,
    autoStart: true,
    backgroundAlpha: 0,
    width,
    height
  })

  Live2DModel.registerTicker(Ticker)

  const model = await Live2DModel.from("/kei_vowels_pro/kei_vowels_pro.model3.json")
  motionSync.value = new MotionSync(model.internalModel)
  await motionSync.value.loadMotionSyncFromUrl("/kei_vowels_pro/kei_vowels_pro.motionsync3.json")

  modelOriginalWidth.value = model.width
  modelOriginalHeight.value = model.height

  model.anchor.set(0.5,0.5)
  model.x = canvas.clientWidth / 2
  model.y = canvas.clientWidth / 4

  window.addEventListener('resize', resizeCanvas)

  const internalModel = model.internalModel as any
  if (internalModel.updateFocus) {
    internalModel.updateFocus = () => {
    }
  }
  app.value.stage.addChild(model)
  isInitialized.value = true
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeCanvas)
  if (app.value) {
    app.value.destroy(true, { children: true, texture: true, baseTexture: true })
  }
})
</script>