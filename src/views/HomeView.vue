<template>
  <div ref="home" class="home relative z-10">
    <section id="hero" data-step="0" class="screen hero-screen">
      <Hero @start-journey="scrollTo('about')" />
    </section>
    <Journey />
    <nav class="dots" aria-label="Sections">
      <a
        v-for="(section, index) in SECTIONS"
        :key="section.id"
        :href="`#${section.id}`"
        :class="['dot', { active: step === index }]"
        @click.prevent="goTo($event, section.id)"
      >
        <span class="label">{{ section.label }}</span>
      </a>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { storeToRefs } from 'pinia'
import { Hero } from "@/components/ui/hero"
import { Journey } from "@/components/ui/journey"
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

const phone = window.matchMedia('(max-width: 760px)')

const home = useTemplateRef('home')
const journeyStore = useJourneyStore()
const { step } = storeToRefs(journeyStore)

const goTo = (event: MouseEvent, id: string) => {
  (event.currentTarget as HTMLElement).blur()
  scrollTo(id)
}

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
  for (let element = target as HTMLElement | null; element && element !== home.value; element = element.parentElement) {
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

const onKey = (event: KeyboardEvent) => {
  const section = SECTIONS[Number(event.key)]
  if (section && !(event.target instanceof HTMLInputElement)) {
    scrollTo(section.id)
  }
}

onMounted(() => {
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

.dots {
  position: fixed;
  top: 50%;
  right: clamp(12px, 2.5vw, 32px);
  z-index: 20;
  display: grid;
  gap: 14px;
  transform: translateY(-50%);
}

.dot {
  position: relative;
  display: block;
  width: 10px;
  height: 10px;
  border: 1px solid rgb(255 255 255 / 0.5);
  border-radius: 50%;
  transition: background 0.2s, transform 0.2s;
}

.dot.active {
  border-color: #67e8f9;
  background: #67e8f9;
  transform: scale(1.3);
}

.label {
  position: absolute;
  top: 50%;
  right: 22px;
  font-size: 13px;
  white-space: nowrap;
  color: #fff;
  opacity: 0;
  transform: translateY(-50%);
  transition: opacity 0.2s;
  pointer-events: none;
}

.dot:hover .label,
.dot.active .label {
  opacity: 0.85;
}

@media (max-width: 760px) {
  .dots {
    display: none;
  }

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

@media (max-width: 760px) {
  html:has(.home) {
    scroll-snap-type: none;
  }
}
</style>
