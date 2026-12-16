<template>
  <div ref="home" class="home relative z-10" :class="{ waiting }">
    <section id="hero" data-step="0" class="screen hero-screen" :class="{ away: inCity }">
      <Hero :loading="waiting ? loaded : null" @start-journey="go('about')" />
    </section>
    <Journey />
    <JourneyRail :sections="SECTIONS" :step="step" @go="index => go(SECTIONS[index].id)" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Hero } from "@/components/ui/hero"
import { Journey, JourneyRail } from "@/components/ui/journey"
import { useJourneyStore } from '@/stores/journey'
import { GtmSupport, useGtm } from '@gtm-support/vue-gtm'

const SECTIONS = [
  { id: 'hero', label: 'Intro' },
  { id: 'about', label: 'About' },
  { id: 'education', label: 'Education' },
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
]

const WHEEL_STEP = 24
const LINE = 16
const SETTLE = 900
const QUIET = 180
const KEYS: Record<string, number> = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }

const phone = window.matchMedia('(max-width: 760px)')

const home = useTemplateRef('home')
const journeyStore = useJourneyStore()
const { step, inCity, loaded, ready } = storeToRefs(journeyStore)
const onPhoneScreen = ref(phone.matches)
const waiting = computed(() => !ready.value && !onPhoneScreen.value)
const route = useRoute()
const router = useRouter()

const hashOf = (index: number) => index ? `#${SECTIONS[index].id}` : ''
const indexOf = (hash: string) => Math.max(SECTIONS.findIndex(section => `#${section.id}` === hash), 0)

let heading: number | null = null
let headingTimer = 0

const onScroll = () => {
  window.clearTimeout(headingTimer)
  headingTimer = window.setTimeout(() => heading = null, QUIET)
}

const scrollTo = (id: string) => {
  const section = document.getElementById(id)
  if (!section) {
    return
  }
  if (!phone.matches) {
    heading = Number(section.dataset.step)
    journeyStore.setStep(heading)
  }
  section.scrollIntoView({ behavior: 'smooth' })
  onScroll()
}

const go = (id: string) => {
  if (!waiting.value) {
    scrollTo(id)
  }
}

const stepOf = (entry: IntersectionObserverEntry) => Number((entry.target as HTMLElement).dataset.step)

const observer = new IntersectionObserver(
  entries => entries
    .filter(entry => entry.isIntersecting)
    .filter(() => !phone.matches)
    .filter(entry => heading === null || stepOf(entry) === heading)
    .forEach(entry => journeyStore.setStep(stepOf(entry))),
  { rootMargin: '-50% 0px -50% 0px' }
)

const sections = () => [...(home.value?.querySelectorAll<HTMLElement>('[data-step]') ?? [])]

const currentIndex = () => {
  const distances = sections().map(section => Math.abs(section.getBoundingClientRect().top))
  return distances.indexOf(Math.min(...distances))
}

const scrollsInside = (target: EventTarget | null, delta: number) => {
  for (let element = target instanceof HTMLElement ? target : null; element && element !== home.value; element = element.parentElement) {
    const { overflowY } = getComputedStyle(element)
    if ((overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight) {
      return delta > 0
        ? element.scrollTop + element.clientHeight < element.scrollHeight - 1
        : element.scrollTop > 0
    }
  }
  return false
}

let wheel = 0
let lastWheel = 0
let lockedUntil = 0

const onPhone = () => {
  onPhoneScreen.value = phone.matches
  if (phone.matches) {
    journeyStore.setStep(0)
  }
}

const onWheel = (event: WheelEvent) => {
  const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE : event.deltaY
  if (event.ctrlKey || !delta || scrollsInside(event.target, delta)) {
    return
  }
  event.preventDefault()
  if (waiting.value) {
    return
  }
  const now = performance.now()
  if (now < lockedUntil) {
    lockedUntil = Math.max(lockedUntil, now + QUIET)
    return
  }
  if (now - lastWheel > QUIET) {
    wheel = 0
  }
  lastWheel = now
  wheel += delta
  if (Math.abs(wheel) < WHEEL_STEP) {
    return
  }
  const next = sections()[currentIndex() + Math.sign(wheel)]
  wheel = 0
  if (next) {
    next.scrollIntoView({ behavior: 'smooth' })
    lockedUntil = now + SETTLE
  }
}

const isTyping = (event: KeyboardEvent) =>
  event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.metaKey || event.ctrlKey || event.altKey

const onKey = (event: KeyboardEvent) => {
  if (isTyping(event)) {
    return
  }
  const shift = KEYS[event.key]
  if (shift && !phone.matches && !scrollsInside(event.target, shift)) {
    event.preventDefault()
    const next = SECTIONS[(heading ?? currentIndex()) + shift]
    if (next) {
      go(next.id)
    }
    return
  }
  const section = SECTIONS[Number(event.key)]
  if (section) {
    go(section.id)
  }
}

const openFromHash = () => {
  history.scrollRestoration = 'manual'
  const index = indexOf(route.hash)
  if (!index) {
    window.scrollTo({ top: 0, behavior: 'instant' })
    return
  }
  document.getElementById(SECTIONS[index].id)?.scrollIntoView({ behavior: 'instant' })
  if (!phone.matches) {
    heading = index
    journeyStore.setStep(index)
    onScroll()
  }
}

watch(step, index => {
  if (route.hash !== hashOf(index)) {
    router.push({ hash: hashOf(index) })
  }
})

watch(() => route.hash, hash => {
  const index = indexOf(hash)
  if (index !== step.value) {
    scrollTo(SECTIONS[index].id)
  }
})

onMounted(() => {
  openFromHash()
  home.value?.querySelectorAll('[data-step]').forEach(section => observer.observe(section))
  window.addEventListener('keydown', onKey)
  window.addEventListener('wheel', onWheel, { passive: false })
  document.addEventListener('scroll', onScroll, true)
  phone.addEventListener('change', onPhone)
})

onBeforeUnmount(() => {
  observer.disconnect()
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('wheel', onWheel)
  document.removeEventListener('scroll', onScroll, true)
  phone.removeEventListener('change', onPhone)
})

const gtm: GtmSupport | undefined = useGtm()

gtm?.trackEvent({
  event: 'HomeView',
  category: 'visits',
  action: 'open',
  label: 'Open HomePage trigger',
  value: 5000,
  noninteraction: false,
});
</script>

<style scoped>
.home :deep(.screen) {
  display: flex;
  align-items: center;
  height: 100dvh;
  padding: 80px 0 32px;
  scroll-snap-align: start;
  scroll-snap-stop: always;
}

.hero-screen {
  justify-content: center;
  padding-bottom: 26vh;
}

.hero-screen > * {
  transition: opacity 0.7s ease 0.15s, transform 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.15s;
}

.hero-screen.away > * {
  opacity: 0;
  transform: translateY(16px);
  pointer-events: none;
  transition: opacity 0.3s ease, transform 0.3s ease;
}

@media (max-width: 760px) {
  .home :deep(.screen:not(.hero-screen)) {
    height: auto;
    padding: 12px 0;
    scroll-margin-top: 64px;
  }
}
</style>

<style>
html:has(.home) {
  scroll-snap-type: y mandatory;
}

html:has(.home.waiting) {
  overflow: hidden;
}

@media (max-width: 760px) {
  html:has(.home) {
    scroll-snap-type: none;
  }
}
</style>
