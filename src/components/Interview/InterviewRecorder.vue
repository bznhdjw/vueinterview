<template>
  <el-button @click="record">{{isRecording?'停止录音':'开始录音'}}</el-button>
</template>

<script setup lang="ts">
import {ref} from "vue";
import {$speechRecogniser} from "@/api/useApi.ts";

const isRecording = ref<boolean>(false)
const isRecognising = ref<boolean>(false)
const sampleRate = 16000
const audioStream = ref<MediaStream | null>(null)
const audioContext = ref<AudioContext | null>(null)
const processor = ref<ScriptProcessorNode | null>(null)
const source = ref<MediaStreamAudioSourceNode | null>(null)
const pcmChunks = ref<Int16Array[]>([])

// 将 PCM 数据转换为 base64
function pcmToBase64(int16Array: Int16Array): string {
  const uint8Array = new Uint8Array(int16Array.buffer)
  const chunkSize = 0x8000 // 32KB 分块处理，避免调用栈过深
  let binary = ''
  for (let i = 0; i < uint8Array.length; i += chunkSize) {
    const sub = uint8Array.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...sub)
  }
  return btoa(binary)
}

// 清理录音资源
const cleanupRecording = () => {
  if (processor.value) {
    try {
      processor.value.disconnect()
    } catch (e) {
      // 忽略已断开的错误
    }
    processor.value = null
  }

  if (source.value) {
    try {
      source.value.disconnect()
    } catch (e) {
      // 忽略已断开的错误
    }
    source.value = null
  }

  if (audioContext.value) {
    try {
      if (audioContext.value.state !== 'closed') {
        audioContext.value.close()
      }
    } catch (e) {
      // 忽略关闭错误
    }
    audioContext.value = null
  }

  if (audioStream.value) {
    audioStream.value.getTracks().forEach((track) => {
      try {
        track.stop()
      } catch (e) {
        // 忽略停止错误
      }
    })
    audioStream.value = null
  }
}

// 开始录音
const startRecording = async () => {
  cleanupRecording()
  await new Promise((resolve) => setTimeout(resolve, 100))

  pcmChunks.value = []

  try {
    // 获取音频流
    audioStream.value = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        sampleRate,
        sampleSize: 16,
        channelCount: 1,
      },
      video: false,
    })

    // 创建 AudioContext
    audioContext.value = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate,
    })

    // 确保 AudioContext 处于运行状态
    if (audioContext.value.state === 'suspended') {
      await audioContext.value.resume()
    }

    // 创建音频源
    source.value = audioContext.value.createMediaStreamSource(audioStream.value)

    // 创建 ScriptProcessorNode 来处理音频数据
    const bufferSize = 4096
    processor.value = audioContext.value.createScriptProcessor(bufferSize, 1, 1)

    // 创建音频处理链：增益 -> 高通滤波 -> 低通滤波 -> 压缩器 -> 处理器
    // 1. 增益节点（适度增益，避免削波失真）
    const gainNode = audioContext.value.createGain()
    gainNode.gain.value = 2.0 // 降低到 2.0，避免削波失真

    // 2. 高通滤波器（去除低频噪声，如环境噪音、呼吸声）
    const highpassFilter = audioContext.value.createBiquadFilter()
    highpassFilter.type = 'highpass'
    highpassFilter.frequency.value = 80 // 80Hz，去除80Hz以下的低频噪声
    highpassFilter.Q.value = 1

    // 3. 低通滤波器（保留更多语音频率，提升清晰度）
    const lowpassFilter = audioContext.value.createBiquadFilter()
    lowpassFilter.type = 'lowpass'
    lowpassFilter.frequency.value = 8000
    lowpassFilter.Q.value = 1

    // 4. 压缩器（更温和的压缩设置，保持自然音质）
    const compressor = audioContext.value.createDynamicsCompressor()
    compressor.threshold.value = -24 // 阈值
    compressor.knee.value = 30 // 膝点
    compressor.ratio.value = 4 // 降低压缩比到 4:1，更自然
    compressor.attack.value = 0.003 //  attack时间
    compressor.release.value = 0.25 // release时间

    // 连接音频处理链：source -> gain -> highpass -> lowpass -> compressor -> processor
    source.value.connect(gainNode)
    gainNode.connect(highpassFilter)
    highpassFilter.connect(lowpassFilter)
    lowpassFilter.connect(compressor)
    compressor.connect(processor.value)

    processor.value.onaudioprocess = (event) => {
      if (!isRecording.value) return

      const inputData = event.inputBuffer.getChannelData(0)
      const pcmData = new Int16Array(inputData.length)
      
      for (let i = 0; i < inputData.length; i++) {
        // 处理后的音频数据已经是浮点数，直接转换
        let sample = inputData[i]
        
        // 软限幅（防止削波失真）
        if (sample > 0.95) sample = 0.95
        if (sample < -0.95) sample = -0.95
        
        // 转换为16位PCM
        pcmData[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
      }
      pcmChunks.value.push(pcmData)
    }

    // ScriptProcessorNode 必须连接到某个节点才能工作
    // 创建一个静音的 GainNode 来避免回放
    const monitorGain = audioContext.value.createGain()
    monitorGain.gain.value = 0 // 静音
    processor.value.connect(monitorGain)

    monitorGain.connect(audioContext.value.destination)
  } catch (err) {
    console.error('启动录音失败', err)
    cleanupRecording()
    throw err
  }
}

// 停止录音并转换为 base64
const stopRecording = async () => {
  if (!isRecording.value) return

  isRecording.value = false
  cleanupRecording()

  // 处理已收集的音频数据
  if (pcmChunks.value.length > 0) {
    isRecognising.value = true
    try {
      // 合并所有 PCM 数据块
      const totalLength = pcmChunks.value.reduce((sum, chunk) => sum + chunk.length, 0)
      const mergedPcm = new Int16Array(totalLength)
      let offset = 0
      for (const chunk of pcmChunks.value) {
        mergedPcm.set(chunk, offset)
        offset += chunk.length
      }

      // 转换为 base64
      const audioBase64 = pcmToBase64(mergedPcm)

      const result = await $speechRecogniser.speechRecognise(audioBase64)
      console.log('result', result)
    } catch (err) {
      console.error('处理音频数据失败', err)
    } finally {
      isRecognising.value = false
    }
  }
}

const record = async () => {
  if (!isRecording.value) {
    // 开始录音
    isRecording.value = true
    await startRecording()
  } else {
    // 停止录音
    await stopRecording()
  }
}
</script>