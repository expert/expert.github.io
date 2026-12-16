<template>
  <div class="hero min-h222-screen items-start">
  <div class="hero-content flex-col lg:flex-row-reverse justify-items-start items-start">
    <div class="flex flex-col items-center">
      <h1 class="text-white w-full text-center text-2xl md:text-5xl font-bold">
        I build
        <span class="slot" :style="{ width: slotWidth }">
          <Transition name="word" mode="out-in">
            <span :key="word" class="word">{{ word }}</span>
          </Transition>
        </span>
        for the web
      </h1>
      <span class="measure text-2xl md:text-5xl font-bold" aria-hidden="true">
        <span v-for="item in WORDS" :key="item" ref="measures">{{ item }}</span>
      </span>
      <p class="text-white w-full max-w-2xl text-center py-6">{{ DATA.summary }}</p>
      <div class="flex flex-wrap justify-center gap-3">
        <button class="btn btn-primary hidden sm:inline-flex" @click="startJourney">Explore my journey</button>
        <RouterLink class="btn btn-primary sm:hidden" to="/resume/">Show resume</RouterLink>
        <a class="btn btn-outline text-white" :href="DATA.contact.social.Games.url" target="_blank">Play my games</a>
        <RouterLink class="btn btn-outline text-white hidden sm:inline-flex" to="/resume/">Resume</RouterLink>
      </div>
      <button class="scroll-cue" aria-label="Scroll to the journey" @click="startJourney">
        <span class="mouse"><span class="wheel" /></span>
        <span class="cue-text">Scroll to begin</span>
        <ChevronDown class="chevron" :size="18" />
      </button>
    </div>
  </div>
</div>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { DATA } from '@/data/resume.ts'

const WORDS = ['games', 'interactive 3D', 'web products']
const word = ref(WORDS[0])
const measures = ref<HTMLElement[]>([])
const widths = ref<number[]>([])
let timer: ReturnType<typeof setInterval>

const slotWidth = computed(() => {
  const width = widths.value[WORDS.indexOf(word.value)]
  return width ? `${width}px` : 'auto'
})

const measure = () => {
  widths.value = measures.value.map(element => element.getBoundingClientRect().width)
}

onMounted(() => {
  measure()
  document.fonts.ready.then(measure)
  window.addEventListener('resize', measure)
  timer = setInterval(() => {
    word.value = WORDS[(WORDS.indexOf(word.value) + 1) % WORDS.length]
  }, 2600)
})

onBeforeUnmount(() => {
  clearInterval(timer)
  window.removeEventListener('resize', measure)
})

const emit = defineEmits(['startJourney'])

const startJourney = () => {
  emit('startJourney')
}
</script>
<style scoped>
.slot {
  display: inline-block;
  white-space: nowrap;
  text-align: center;
  transition: width 0.5s cubic-bezier(0.65, 0, 0.35, 1);
}

.measure {
  position: fixed;
  top: 0;
  left: 0;
  visibility: hidden;
  white-space: nowrap;
  pointer-events: none;
}

.measure span {
  position: absolute;
}

.word {
  display: inline-block;
  background: linear-gradient(90deg, #a5b4fc, #67e8f9);
  background-clip: text;
  color: transparent;
  text-decoration: underline;
  text-decoration-color: #67e8f9;
  text-decoration-thickness: 3px;
  text-underline-offset: 8px;
  text-decoration-skip-ink: none;
}

.scroll-cue {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 44px;
  padding: 8px 16px;
  color: rgb(255 255 255 / 0.65);
  cursor: pointer;
  transition: color 0.2s;
}

.scroll-cue:hover,
.scroll-cue:focus-visible {
  color: #67e8f9;
}

.mouse {
  display: flex;
  justify-content: center;
  width: 24px;
  height: 36px;
  padding-top: 7px;
  border: 2px solid currentColor;
  border-radius: 12px;
}

.wheel {
  width: 3px;
  height: 7px;
  border-radius: 2px;
  background: currentColor;
  animation: wheel 1.8s ease-in-out infinite;
}

.cue-text {
  font-size: 12px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.chevron {
  margin-top: -4px;
  animation: drop 1.8s ease-in-out infinite;
}

@keyframes wheel {
  0% { opacity: 0; transform: translateY(-3px); }
  30% { opacity: 1; }
  70%, 100% { opacity: 0; transform: translateY(9px); }
}

@keyframes drop {
  0%, 100% { opacity: 0.4; transform: translateY(-2px); }
  50% { opacity: 1; transform: translateY(4px); }
}

@media (prefers-reduced-motion: reduce) {
  .wheel,
  .chevron {
    animation: none;
  }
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
