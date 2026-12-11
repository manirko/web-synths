<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import { ref, watch } from 'vue';
import { track, synthProps, wasOpenedFromCatalog } from '../../composables/analytics.js'
import { useClicks, } from '../../composables/useClicks.js'
import { useItem } from '../../composables/useItems.js'

const props = defineProps({
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  author: { type: String, default: '' },
  author_link: { type: String, default: '' },
  cover: { type: String, default: '' },
  slug: { type: String, default: '' },
  url: { type: String, default: '' },
  tags: { type: Array, default: [] },
  archive: { type: Boolean, default: false },
  archive_link: { type: String, default: '' },
  iframe: { type: Boolean, default: false },
  clicks: { type: Number, default: 0 },
  id: { type: Number, default: 0 },
  public: { type: Boolean, default: null },
  is_new: { type: Boolean, default: null },
  playtronica_compatible: { type: Boolean, default: null },
})

const iframeLoaded = ref(false)
const frame = ref()

// What happens on this page, as far as we can see a synth that runs on another site:
// frame loaded or stuck, first click into the frame, and how long the page was visible.
let mountedAt = 0, frameLoaded = false, interacted = false, ended = false
let visibleMs = 0, visibleSince = 0, stuckTimer = 0
const STUCK_MS = 15000

function onFrameLoad() {
  iframeLoaded.value = true
  if (frameLoaded || !mountedAt) return
  frameLoaded = true
  clearTimeout(stuckTimer)
  track('Synth Frame Loaded', { synth_slug: props.slug, load_ms: Math.round(performance.now() - mountedAt) })
}

// On a full page load the prerendered frame can finish before Vue attaches @load.
// The browser then already lists it in resource timing; use that so it is not reported as stuck.
function frameAlreadyLoaded() {
  try {
    const src = frame.value?.src
    const entry = src && performance.getEntriesByType('resource').find(e => e.initiatorType === 'iframe' && e.name === src)
    if (!entry || frameLoaded) return false
    frameLoaded = true
    track('Synth Frame Loaded', { synth_slug: props.slug, load_ms: Math.round(entry.responseEnd || entry.duration || 0), early: true })
    return true
  } catch { return false }
}

// Clicking into a cross-origin frame blurs our window and makes the frame the active element.
function onWindowBlur() {
  setTimeout(() => {
    if (interacted || !frame.value || document.activeElement !== frame.value) return
    interacted = true
    track('Synth Frame Interacted', { synth_slug: props.slug, seconds_since_load: Math.round((performance.now() - mountedAt) / 1000) })
  }, 0)
}

function onVisibility() {
  if (document.visibilityState === 'visible') visibleSince = performance.now()
  else if (visibleSince) { visibleMs += performance.now() - visibleSince; visibleSince = 0 }
}

function endSession(beacon) {
  if (ended || !mountedAt) return
  ended = true
  if (visibleSince) { visibleMs += performance.now() - visibleSince; visibleSince = 0 }
  track('Synth Session Ended', { synth_slug: props.slug, visible_seconds: Math.round(visibleMs / 1000), interacted }, { beacon })
}
const onPageHide = () => endSession(true)

onMounted(() => {
  mountedAt = performance.now()
  visibleSince = document.visibilityState === 'visible' ? mountedAt : 0
  if (!wasOpenedFromCatalog(props.slug)) {
    track('Synth Opened', { ...synthProps({ ...props, iframe: true }), list_position: 0, list_source: 'direct', control: 'direct' })
  }
  frameAlreadyLoaded()
  stuckTimer = setTimeout(() => {
    if (!frameLoaded && !frameAlreadyLoaded()) track('Synth Frame Stuck', { synth_slug: props.slug, waited_s: STUCK_MS / 1000 })
  }, STUCK_MS)
  window.addEventListener('blur', onWindowBlur)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', onPageHide)
})

onBeforeUnmount(() => {
  clearTimeout(stuckTimer)
  window.removeEventListener('blur', onWindowBlur)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('pagehide', onPageHide)
  endSession(false)
})

function iFrameLoad(e) {
  if (e.timeStamp < 5000) {
    iframeLoaded.value = true;
  }
}

const { clickSynth, clicksCount } = useClicks(props.id)

watch(() => props.clicks, c => clicksCount.value = c, { immediate: true })

const stars = ref(0)

onMounted(async () => {
  await clickSynth()
  let stats = await useItem('synth_stats', props.id)
  stars.value = stats?.stars || 0
})

</script>

<template lang='pug'>
.flex.flex-col.gap-4.bg-light-300.dark-bg-dark-300.rounded-lg.shadow-xl.overflow-hidden.mx-auto.relative.mb-0
  .h-85svh
    .h-90vh.h-90svh.bg-cover.bg-center.absolute.z-100.w-full(
      :class="{ 'animate-pulse': iframe && !iframeLoaded }"
      @click="iframeLoaded = true"
      v-show="!iframeLoaded"
      :style="{ backgroundImage: `url(/cover/${slug}.webp)` }"
      )
    transition(name="fade")
      iframe.w-full.h-95svh.bg-light-100.dark-bg-dark-800.fixed.top-0(
        allow="midi;microphone;accelerometer;autoplay;camera;fullscreen;gyroscope;magnetometer;picture-in-picture;web-share;"
        ref="frame"
        @load="onFrameLoad"
        :title="title" 
        :src="archive ? archive_link : url"
        )
  .px-2
    .flex.flex-col.p-4.gap-1.bottom-0.bg-light-100.dark-bg-dark-800.w-full.max-w-180.mx-auto.relative.bg-op-90.backdrop-blur.dark-bg-op-90.rounded
      .text-xl.flex.items-center.gap-4
        .font-bold {{ title }} 
        component.text-lg.font-300(
          v-if="author"
          target="_blank"
          :is="author_link ? 'a' : 'div'"
          data-analytics-placement="author"
            :href="author_link") by {{ author }}
        .flex-auto
        SynthFav(:id="id" :stars="stars" :slug="slug" place="page")
      .p-0.flex.gap-4
        a.my-2.font-mono.text-sm(
          :href="url" 
          target="_blank"
          data-analytics-placement="synth_url"
          ) {{ url }}
        .px-2.py-0.bg-light-800.dark-bg-dark-800.rounded-xl.transition.text-sm.select-none.text-center.z-200.flex.items-center.gap-1.opacity-40.hover-opacity-100.transition  {{ clicksCount }}
          .i-la-eye
      .flex-1.flex.items-end.flex.flex-wrap.gap-2(v-if="tags?.length > 0")
        .px-2.py-1.text-sm.bg-light-800.dark-bg-dark-500.rounded-lg(v-for="tag in tags" :key="tag") {{ tag }}
      .p-0(v-if="description") {{ description }}

      slot
</template>

<style scoped lang="postcss"></style>