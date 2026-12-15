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
    <RouterLink to="/" class="logo" @click="restartScene">
      <img src="/assets/images/logo.webp" alt="Alexei Cernobai · Games, 3D, Web" width="503" height="120" />
    </RouterLink>
    <nav class="menu-links">
      <a href="https://codefantasy.games/" target="_blank">Games</a>
      <RouterLink to="/resume" class="cta" @click="triggerResize">Resume</RouterLink>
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

.logo img {
  display: block;
  width: auto;
  height: 40px;
}

@media (max-width: 760px) {
  .logo img {
    height: 32px;
  }
}

@media (max-width: 760px) {
  .site-header {
    padding-block: 14px;
    background: rgb(4 6 16 / 0.8);
    backdrop-filter: blur(12px);
  }
}

.menu-links {
  display: flex;
  align-items: center;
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

.menu-links .cta {
  padding: 8px 18px;
  border-radius: 8px;
  background: oklch(0.6569 0.196 275.75);
  font-weight: 600;
  opacity: 1;
  transition: background 0.2s, box-shadow 0.2s;
}

.menu-links .cta:hover {
  background: oklch(0.6 0.2 275.75);
  box-shadow: 0 0 0 4px oklch(0.6569 0.196 275.75 / 0.25);
}

@media (max-width: 760px) {
  .menu-links {
    gap: 16px;
  }

  .menu-links .cta {
    padding: 6px 14px;
  }
}
</style>
