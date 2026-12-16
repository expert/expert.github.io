<script setup lang="ts">
import { computed } from "vue";
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-vue-next";

type Section = { id: string, label: string }

const props = defineProps<{ sections: Section[], step: number }>()
const emit = defineEmits<{ go: [index: number] }>()

const last = computed(() => props.sections.length - 1)
const isLast = computed(() => props.step === last.value)
const previous = computed(() => props.sections[props.step - 1])
const next = computed(() => props.sections[props.step + 1])

const number = (index: number) => String(index + 1).padStart(2, '0')

const go = (event: MouseEvent, index: number) => {
  (event.currentTarget as HTMLElement).blur()
  emit('go', index)
}
</script>

<template>
  <nav class="rail" aria-label="Sections" :style="{ '--step': step, '--last': last }">
    <button
      class="arrow"
      :disabled="!previous"
      :aria-label="previous ? `Previous: ${previous.label}` : 'Previous'"
      @click="go($event, step - 1)"
    >
      <span v-if="previous" class="chip hint"><small>Prev</small>{{ previous.label }}</span>
      <span class="knob"><ChevronUp :size="16" /></span>
    </button>

    <div class="track">
      <span class="line"><span class="fill" /></span>
      <span class="cursor" />
      <ol>
        <li v-for="(section, index) in sections" :key="section.id" :style="{ '--delay': `${index * 30}ms` }">
          <a
            :href="index ? `#${section.id}` : '#'"
            :class="['stop', { active: index === step, passed: index < step }]"
            :aria-current="index === step ? 'step' : undefined"
            @click.prevent="go($event, index)"
          >
            <span class="chip"><small>{{ number(index) }}</small>{{ section.label }}</span>
            <span class="dot" />
          </a>
        </li>
      </ol>
    </div>

    <button
      :class="['arrow', { restart: isLast }]"
      :aria-label="isLast ? 'Start again' : `Next: ${next?.label}`"
      @click="go($event, isLast ? 0 : step + 1)"
    >
      <span class="chip hint"><small>{{ isLast ? 'Top' : 'Next' }}</small>{{ isLast ? 'Start again' : next?.label }}</span>
      <span class="knob">
        <RotateCcw v-if="isLast" :size="15" />
        <ChevronDown v-else :size="16" />
      </span>
    </button>
  </nav>
</template>

<style scoped>
.rail {
  --row: 42px;
  --dot: 34px;
  --ease: cubic-bezier(0.34, 1.4, 0.64, 1);
  position: fixed;
  top: 50%;
  right: clamp(12px, 2.5vw, 32px);
  z-index: 20;
  display: grid;
  justify-items: end;
  gap: 10px;
  transform: translateY(-50%);
  color: #fff;
}

.track {
  position: relative;
}

ol {
  display: grid;
  justify-items: end;
}

.track::before {
  content: '';
  position: absolute;
  top: -6px;
  bottom: -6px;
  right: 0;
  width: var(--dot);
  border: 1px solid rgb(255 255 255 / 0.1);
  border-radius: 999px;
  background: rgb(6 8 20 / 0.55);
  backdrop-filter: blur(12px);
}

.line {
  position: absolute;
  top: calc(var(--row) / 2);
  bottom: calc(var(--row) / 2);
  right: calc(var(--dot) / 2 - 1px);
  width: 2px;
  border-radius: 2px;
  background: rgb(255 255 255 / 0.14);
}

.fill {
  position: absolute;
  inset: 0 0 auto;
  height: calc(var(--step) / var(--last) * 100%);
  border-radius: inherit;
  background: linear-gradient(#a5b4fc, #67e8f9);
  box-shadow: 0 0 10px rgb(103 232 249 / 0.6);
  transition: height 0.7s cubic-bezier(0.65, 0, 0.35, 1);
}

.cursor {
  position: absolute;
  top: calc(var(--row) / 2 - 11px);
  right: calc(var(--dot) / 2 - 11px);
  width: 22px;
  height: 22px;
  border: 2px solid #67e8f9;
  border-radius: 50%;
  box-shadow: 0 0 14px rgb(103 232 249 / 0.7), inset 0 0 8px rgb(103 232 249 / 0.5);
  transform: translateY(calc(var(--step) * var(--row)));
  transition: transform 0.7s var(--ease);
  pointer-events: none;
}

.cursor::after {
  content: '';
  position: absolute;
  inset: -2px;
  border: 2px solid #67e8f9;
  border-radius: 50%;
  animation: ping 2.4s ease-out infinite;
}

.stop {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  height: var(--row);
  outline: none;
  pointer-events: none;
}

.dot {
  display: grid;
  place-items: center;
  width: var(--dot);
  height: var(--row);
  pointer-events: auto;
  cursor: pointer;
}

.dot::before {
  content: '';
  width: 8px;
  height: 8px;
  border: 1.5px solid rgb(255 255 255 / 0.55);
  border-radius: 50%;
  background: rgb(6 8 20);
  transition: background 0.25s, border-color 0.25s, transform 0.25s var(--ease);
}

.stop.passed .dot::before {
  border-color: #a5b4fc;
  background: #a5b4fc;
}

.stop.active .dot::before {
  border-color: #67e8f9;
  background: #67e8f9;
  transform: scale(1.25);
}

.stop:hover .dot::before,
.stop:focus-visible .dot::before {
  border-color: #fff;
  transform: scale(1.5);
}

.chip {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  padding: 7px 14px;
  border: 1px solid rgb(255 255 255 / 0.1);
  border-radius: 999px;
  background: rgb(6 8 20 / 0.72);
  backdrop-filter: blur(12px);
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  color: rgb(255 255 255 / 0.8);
  opacity: 0;
  transform: translateX(10px);
  transition: opacity 0.25s, transform 0.35s var(--ease), color 0.2s, border-color 0.2s;
  pointer-events: none;
}

.chip small {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #67e8f9;
  font-variant-numeric: tabular-nums;
}

.stop.active .chip {
  padding: 8px 16px;
  border-color: rgb(103 232 249 / 0.35);
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  opacity: 1;
  transform: none;
  box-shadow: 0 0 24px rgb(103 232 249 / 0.15);
  pointer-events: auto;
  cursor: pointer;
}

.rail:hover .stop .chip,
.rail:focus-within .stop .chip {
  opacity: 1;
  transform: none;
  pointer-events: auto;
  cursor: pointer;
}

.rail:hover .stop:not(.active) .chip {
  transition-delay: var(--delay);
}

.stop:hover .chip,
.stop:focus-visible .chip {
  border-color: rgb(255 255 255 / 0.3);
  color: #fff;
}

.arrow {
  display: flex;
  align-items: center;
  gap: 12px;
  outline: none;
  pointer-events: none;
}

.knob {
  display: grid;
  place-items: center;
  width: var(--dot);
  height: var(--dot);
  border: 1px solid rgb(255 255 255 / 0.12);
  border-radius: 50%;
  background: rgb(6 8 20 / 0.55);
  backdrop-filter: blur(12px);
  color: rgb(255 255 255 / 0.8);
  transition: border-color 0.2s, color 0.2s, transform 0.3s var(--ease), opacity 0.2s;
  pointer-events: auto;
  cursor: pointer;
}

.arrow:disabled .knob {
  opacity: 0.3;
  cursor: default;
}

.arrow:not(:disabled):hover .knob,
.arrow:focus-visible .knob {
  border-color: #67e8f9;
  color: #67e8f9;
  transform: scale(1.1);
}

.arrow .hint {
  opacity: 0;
}

.rail:hover .arrow:hover .hint,
.arrow:focus-visible .hint {
  opacity: 1;
  transform: none;
  pointer-events: auto;
  cursor: pointer;
}

.rail:hover .arrow:not(:hover, .restart) .hint {
  opacity: 0;
}

.arrow.restart .knob {
  border-color: rgb(103 232 249 / 0.5);
  color: #67e8f9;
  animation: nudge 2.4s ease-in-out infinite;
}

.arrow.restart .hint {
  opacity: 1;
  transform: none;
  pointer-events: auto;
  cursor: pointer;
}

@keyframes ping {
  0% { opacity: 0.7; transform: scale(1); }
  70%, 100% { opacity: 0; transform: scale(1.9); }
}

@keyframes nudge {
  0%, 100% { transform: rotate(0); }
  50% { transform: rotate(-40deg); }
}

@media (prefers-reduced-motion: reduce) {
  .cursor::after,
  .arrow.restart .knob {
    animation: none;
  }
}

@media (max-width: 760px) {
  .rail {
    display: none;
  }
}
</style>
