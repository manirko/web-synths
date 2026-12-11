<script setup>

import { useShare } from '@vueuse/core'
import { track } from '../../composables/analytics.js'

const { share, isSupported } = useShare()

async function startShare() {
  const page = location.pathname === '/' ? 'catalog' : 'synth'
  try {
    await share({
    title: 'Web synths collection',
    text: 'Look at this online synthesizer collection. No need to install anything - just your browser and any MIDI controller will do.',
    url: location.href,
    })
    track('Collection Shared', { result: 'shared', page })
  } catch (e) {
    track('Collection Shared', { result: e?.name === 'AbortError' ? 'cancelled' : 'error', page })
  }
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template lang='pug'>
.text-center.line-height-loose.text-md
  .mx-auto.max-w-75ch.intro.md-text-lg
    button.mx-auto.flex.items-center.gap-2.text-white.py-2.px-4.mt-6.shadow-lg.rounded-lg.cursor-pointer.bg-green-600.-hover-translate-y-2px.transition(
      @click="startShare()" 
      data-umami-event="Shared via button"
      v-if="isSupported") 
        .i-mdi-share
        span Share to save for later
  //- button.opacity-70.my-12.mx-auto.p-4.text-4xl.items-center.flex.flex-col(@click="scrollTop()")
  //-   .i-la-angle-up
  //-   span.font-100 Scroll up

</template>