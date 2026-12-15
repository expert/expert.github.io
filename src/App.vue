<script setup lang="ts">
import { PresentationScene } from "@/components/ui/presentation"
import { useJourneyStore  } from "./stores/journey";
import { useRoute } from "vue-router";

const  { setStep } = useJourneyStore()
const route = useRoute()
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
  <header :class="['site-header', { solid: route.path.startsWith('/resume') }]">
    <RouterLink to="/" class="logo" @click="restartScene">
      <img src="/assets/images/logo-mark.png" alt="" width="107" height="132" />
      <span class="logo-text">
        <span class="logo-name">Alexei Cernobai</span>
        <span class="logo-tag">Games · 3D · Web</span>
      </span>
    </RouterLink>
    <nav class="menu-links">
      <a href="https://codefantasy.games/" target="_blank">Games</a>
      <RouterLink to="/resume/" class="cta" @click="triggerResize">Resume</RouterLink>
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

.site-header.solid {
  background: #070d23;
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo img {
  width: auto;
  height: 38px;
}

.logo-text {
  display: grid;
  line-height: 1.1;
}

.logo-name {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.logo-tag {
  margin-top: 3px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: #9fb3c8;
}

@media (max-width: 760px) {
  .logo {
    gap: 8px;
  }

  .logo img {
    height: 32px;
  }

  .logo-name {
    font-size: 16px;
  }

  .logo-tag {
    font-size: 9px;
    letter-spacing: 0.24em;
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
