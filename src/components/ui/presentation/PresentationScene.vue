<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import { initialize } from './main'
import { useJourneyStore } from "@/stores/journey"

const canvas = useTemplateRef('canvas')
onMounted(() => {
  initialize(canvas, useJourneyStore)
})
</script>
<template>
  <div class="fixed inset-0">
    <div ref="canvas" class="h-full w-full"></div>
  </div>
</template>
