<template>
  <div class="w-full">
    <InterviewAnimate ref="interviewAnimateRef"/>
  </div>
  <InterviewRecorder/>
</template>

<script setup lang="ts">
import InterviewRecorder from "@/components/Interview/InterviewRecorder.vue";
import InterviewAnimate from "@/components/Interview/InterviewAnimate.vue";
import {onMounted, ref} from "vue";

const interviewAnimateRef = ref<InstanceType<typeof InterviewAnimate>| null>(null)

onMounted(async ()=>{
  await waitUntil(()=>interviewAnimateRef.value?.isInitialized)
  await interviewAnimateRef.value?.speak('你好很高兴见到你')
})
</script>