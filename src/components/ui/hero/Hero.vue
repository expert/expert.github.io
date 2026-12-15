<template>
  <div class="hero min-h222-screen items-start">
  <div class="hero-content flex-col lg:flex-row-reverse justify-items-start items-start md:mt-32">
    <div class="flex flex-col items-center">
      <h2 class="text-white w-full text-center">{{ DATA.name }}</h2>
      <h1 class="text-white w-full text-center text-2xl md:text-5xl font-bold">I build games and interactive 3D for the web</h1>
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
import { DATA } from '@/data/resume.ts'

const emit = defineEmits(['startJourney'])

const startJourney = () => {
  emit('startJourney')
}
</script>