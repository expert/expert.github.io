<template>
  <div class="hero min-h222-screen items-start">
  <div class="hero-content flex-col lg:flex-row-reverse justify-items-start items-start">
    <div class="flex flex-col items-center">
      <h1 class="text-white w-full text-center text-2xl md:text-5xl font-bold">
        <span ref="lead" class="side">I build</span>
        <span class="slot" :style="{ width: slotWidth }">
          <Transition name="word" mode="out-in">
            <span :key="word" class="word">{{ word }}</span>
          </Transition>
        </span>
        <span ref="tail" class="side">for the web</span>
      </h1>
      <span class="measure text-2xl md:text-5xl font-bold" aria-hidden="true">
        <span v-for="item in WORDS" :key="item" ref="measures">{{ item }}</span>
      </span>
      <p class="text-white w-full max-w-2xl text-center py-6">{{ DATA.summary }}</p>
      <div class="actions">
        <button
          class="btn btn-primary explore hidden sm:inline-flex"
          :class="{ pending: waiting }"
          :style="{ '--loaded': loaded }"
          :aria-busy="waiting"
          @click="startJourney"
        >Explore my journey</button>
        <RouterLink class="btn btn-primary sm:hidden" to="/resume/">Show resume</RouterLink>
        <RouterLink class="btn btn-outline resume hidden sm:inline-flex" to="/resume/">Resume</RouterLink>
      </div>
      <a class="play" :href="DATA.contact.social.Games.url" target="_blank">
        <Gamepad2 :size="16" />
        <span>or play my games</span>
        <ArrowUpRight class="arrow" :size="14" />
      </a>
      <button
        class="scroll-cue"
        :class="{ pending: waiting }"
        :style="{ '--loaded': loaded }"
        :aria-label="waiting ? `Loading the city, ${percent}%` : 'Scroll to the journey'"
        @click="startJourney"
      >
        <span class="mouse"><span class="fill" /><span class="wheel" /></span>
        <span class="cue-text">{{ waiting ? `Loading the city ${percent}%` : 'Scroll to begin' }}</span>
        <ChevronDown class="chevron" :size="18" />
      </button>
    </div>
  </div>
</div>
</template>
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowUpRight, ChevronDown, Gamepad2 } from 'lucide-vue-next'
import { DATA } from '@/data/resume.ts'

const WORDS = ['games', 'interactive 3D', 'web products']
const word = ref(WORDS[0])
const measures = ref<HTMLElement[]>([])
const widths = ref<number[]>([])
const lead = ref<HTMLElement>()
const tail = ref<HTMLElement>()
let timer: ReturnType<typeof setInterval>

const SLIDE = 'transform 0.5s cubic-bezier(0.65, 0, 0.35, 1)'

const slotWidth = computed(() => {
  const width = widths.value[WORDS.indexOf(word.value)]
  return width ? `${width}px` : 'auto'
})

const measure = () => {
  widths.value = measures.value.map(element => element.getBoundingClientRect().width)
}

const slide = (elements: HTMLElement[]) => {
  const before = elements.map(element => element.getBoundingClientRect())
  return () => elements.forEach((element, index) => {
    const after = element.getBoundingClientRect()
    element.style.transition = 'none'
    element.style.transform = `translate(${before[index].left - after.left}px, ${before[index].top - after.top}px)`
    element.getBoundingClientRect()
    element.style.transition = SLIDE
    element.style.transform = ''
  })
}

const nextWord = () => {
  const settle = slide([lead.value, tail.value].filter(element => element !== undefined))
  word.value = WORDS[(WORDS.indexOf(word.value) + 1) % WORDS.length]
  nextTick(settle)
}

onMounted(() => {
  measure()
  document.fonts.ready.then(measure)
  window.addEventListener('resize', measure)
  timer = setInterval(nextWord, 2600)
})

onBeforeUnmount(() => {
  clearInterval(timer)
  window.removeEventListener('resize', measure)
})

const props = defineProps<{ loading?: number | null }>()

const waiting = computed(() => props.loading !== null && props.loading !== undefined)
const loaded = computed(() => props.loading ?? 1)
const percent = computed(() => Math.round(loaded.value * 100))

const emit = defineEmits(['startJourney'])

const startJourney = () => {
  if (!waiting.value) {
    emit('startJourney')
  }
}
</script>
<style scoped>
.slot {
  display: inline-block;
  white-space: nowrap;
  text-align: center;
}

.side {
  display: inline-block;
  will-change: transform;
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

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}

.actions .btn {
  min-width: 176px;
}

.resume {
  border-color: rgb(255 255 255 / 0.35);
  color: #fff;
}

.resume:hover {
  border-color: #fff;
  background: rgb(255 255 255 / 0.08);
  color: #fff;
}

.play {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 18px;
  padding: 4px 8px;
  font-size: 14px;
  color: rgb(255 255 255 / 0.6);
  transition: color 0.2s;
}

.play span {
  text-decoration: underline;
  text-decoration-color: rgb(255 255 255 / 0.25);
  text-underline-offset: 4px;
  transition: text-decoration-color 0.2s;
}

.play .arrow {
  transition: transform 0.2s;
}

.play:hover,
.play:focus-visible {
  color: #67e8f9;
}

.play:hover span {
  text-decoration-color: currentColor;
}

.play:hover .arrow {
  transform: translate(2px, -2px);
}

.scroll-cue {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 28px;
  padding: 8px 16px;
  color: rgb(255 255 255 / 0.65);
  cursor: pointer;
  transition: color 0.2s;
}

.scroll-cue:hover,
.scroll-cue:focus-visible {
  color: #67e8f9;
}

.scroll-cue.pending {
  cursor: progress;
  color: rgb(255 255 255 / 0.65);
}

.cue-text {
  font-variant-numeric: tabular-nums;
}

.mouse {
  position: relative;
  display: flex;
  justify-content: center;
  width: 24px;
  height: 36px;
  padding-top: 7px;
  overflow: hidden;
  border: 2px solid currentColor;
  border-radius: 12px;
}

.fill {
  position: absolute;
  inset: 0;
  background: linear-gradient(0deg, #67e8f9, #a5b4fc);
  opacity: 0;
  transform: scaleY(var(--loaded));
  transform-origin: bottom;
  transition: transform 0.4s ease, opacity 0.5s ease;
}

.pending .fill {
  opacity: 0.55;
}

.pending .wheel,
.pending .chevron {
  opacity: 0;
  animation: none;
}

.chevron {
  transition: opacity 0.4s ease;
}

.explore {
  position: relative;
  overflow: hidden;
}

.explore::after {
  content: '';
  position: absolute;
  inset: 0;
  background: rgb(255 255 255 / 0.22);
  transform: scaleX(var(--loaded));
  transform-origin: left;
  opacity: 0;
  pointer-events: none;
  transition: transform 0.4s ease, opacity 0.5s ease;
}

.explore.pending {
  cursor: progress;
  filter: saturate(0.6);
}

.explore.pending::after {
  opacity: 1;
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
