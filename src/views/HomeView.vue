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

const home = useTemplateRef('home')
const journeyStore = useJourneyStore()
const { step } = storeToRefs(journeyStore)

const goTo = (event: MouseEvent, id: string) => {
  (event.currentTarget as HTMLElement).blur()
  scrollTo(id)
}

const scrollTo = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
}

const observer = new IntersectionObserver(
  entries => entries
    .filter(entry => entry.isIntersecting)
    .forEach(entry => journeyStore.setStep(Number((entry.target as HTMLElement).dataset.step))),
  { rootMargin: '-50% 0px -50% 0px' }
)

const onKey = (event: KeyboardEvent) => {
  const section = SECTIONS[Number(event.key)]
  if (section && !(event.target instanceof HTMLInputElement)) {
    scrollTo(section.id)
  }
}

onMounted(() => {
  home.value?.querySelectorAll('[data-step]').forEach(section => observer.observe(section))
  window.addEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  observer.disconnect()
  window.removeEventListener('keydown', onKey)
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
  .label {
    display: none;
  }
}
</style>

<style>
html:has(.home) {
  scroll-snap-type: y mandatory;
}
</style>
