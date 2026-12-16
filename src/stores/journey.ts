import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
// You can name the return value of `defineStore()` anything you want,
// but it's best to use the name of the store and surround it with `use`
// and `Store` (e.g. `useUserStore`, `useCartStore`, `useProductStore`)
// the first argument is a unique id of the store across your application
export const useJourneyStore = defineStore('journey', () => {
  const step = ref(0)
  const name = ref('Alexei')
  const media = ref('/assets/videos/safari-rally.mp4')
  const office = ref<string | null>(null)
  const doubleCount = computed(() => step.value * 2)
  const setStep = function (s: number) {
    step.value = s
  }
  const setMedia = function(url: string) {
    media.value = url
  }
  const setOffice = function(company: string | null) {
    office.value = company
  }
  const inCity = ref(false)
  const setInCity = function(value: boolean) {
    inCity.value = value
  }
  const loaded = ref(0)
  const ready = computed(() => loaded.value >= 1)
  const setLoaded = function(value: number) {
    loaded.value = Math.max(loaded.value, Math.min(value, 1))
  }

  return { step, name, doubleCount, setStep, media, setMedia, office, setOffice, inCity, setInCity, loaded, ready, setLoaded }
})
