<script setup lang="ts">
import { PresentationScene } from "@/components/ui/presentation"
import { useJourneyStore  } from "./stores/journey";

const  { setStep } = useJourneyStore()
const restartScene = () => {
  setStep(0)
  window.scrollTo({ top: 0 })
  triggerResize()
}

const triggerResize = () => {
  setTimeout(() => {
    window.dispatchEvent(new Event('resize'));
  }, 50)
}

</script>

<template>
  <PresentationScene></PresentationScene>
  <header class="site-header">
    <RouterLink to="/" class="name" @click="restartScene">Alexei Cernobai</RouterLink>
    <nav class="menu-links">
      <a href="https://codefantasy.games/" target="_blank">Games</a>
      <RouterLink to="/resume" @click="triggerResize">Resume</RouterLink>
    </nav>
  </header>
  <main>
    <RouterView />
  </main>
</template>

<style scoped>
.site-header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 30;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18px clamp(16px, 4vw, 48px);
  background: linear-gradient(rgb(2 4 13 / 0.7), transparent);
  color: #fff;
}

.name {
  font-weight: 700;
  letter-spacing: -0.01em;
}

.menu-links {
  display: flex;
  gap: 24px;
  font-size: 15px;
}

.menu-links a {
  opacity: 0.8;
}

.menu-links a:hover,
.menu-links .router-link-active {
  opacity: 1;
}
</style>
