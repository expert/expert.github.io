<template>
  <div class="hero min-h222-screen items-start">
  <div class="hero-content flex-col lg:flex-row-reverse justify-items-start items-start md:mt-32">
    <div class="flex flex-col items-center">
      <h2 class="text-white w-full text-center">{{ DATA.name }}</h2>
      <h1 class="text-white w-full text-center text-2xl md:text-5xl font-bold">
        I build
        <Transition name="word" mode="out-in">
          <span :key="word" class="word">{{ word }}</span>
        </Transition>
        for the web
      </h1>
      <p class="text-white w-full max-w-2xl text-center py-6">{{ DATA.summary }}</p>
      <div class="flex flex-wrap justify-center gap-3">
        <span class="animate-border">
          <button class="btn btn-primary hidden sm:block" @click="startJourney">Explore my journey</button>
          <RouterLink class="btn btn-primary sm:hidden" to="/resume">Show resume</RouterLink>
        </span>
        <a class="btn btn-outline text-white" :href="DATA.contact.social.Games.url" target="_blank">Play my games</a>
        <RouterLink class="btn btn-outline text-white hidden sm:inline-flex" to="/resume">Resume</RouterLink>
      </div>
    </div>
  </div>
</div>
</template>
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { DATA } from '@/data/resume.ts'

const WORDS = ['games', 'interactive 3D', 'web products']
const word = ref(WORDS[0])
let timer: ReturnType<typeof setInterval>

onMounted(() => {
  timer = setInterval(() => {
    word.value = WORDS[(WORDS.indexOf(word.value) + 1) % WORDS.length]
  }, 2600)
})

onBeforeUnmount(() => clearInterval(timer))

const emit = defineEmits(['startJourney'])

const startJourney = () => {
  emit('startJourney')
}
</script>
<style scoped>
.word {
  display: inline-block;
  background: linear-gradient(90deg, #a5b4fc, #67e8f9);
  background-clip: text;
  color: transparent;
  text-decoration: underline;
  text-decoration-color: #67e8f9;
  text-decoration-thickness: 3px;
  text-underline-offset: 8px;
}

.word-enter-active,
.word-leave-active {
  transition: opacity 0.35s ease, transform 0.35s ease;
}

.word-enter-from {
  opacity: 0;
  transform: translateY(0.4em);
}

.word-leave-to {
  opacity: 0;
  transform: translateY(-0.4em);
}
</style>
