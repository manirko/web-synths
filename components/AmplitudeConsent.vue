<script setup>
import {onMounted, onBeforeUnmount, ref, watch} from 'vue';
import {useRoute} from 'vitepress';
import {createAmplitudeController} from '../composables/amplitude-client.mjs';
import {setAnalyticsController, startPageSignals, identify, favouritesCount} from '../composables/analytics.js';
import {favourites} from '../composables/useFavourites.js';
import {useForm} from '../composables/useForm.js';

const apiKey = import.meta.env.VITE_AMPLITUDE_KEY || '';
const enabled = /^[0-9a-f]{32}$/.test(apiKey);
const build = import.meta.env.VITE_ANALYTICS_BUILD || 'unknown';
const route = useRoute();
const choice = ref(null);
const open = ref(false);
const {storedEmail} = useForm();
let analytics;
function pageSignals() {
  if (analytics?.getChoice() !== 'yes') return;
  void startPageSignals(window, build);
  identify({community_member: Boolean(storedEmail.value), favourites_count: favouritesCount(favourites.value)});
}
onMounted(() => {
  if (!enabled) return;
  analytics = createAmplitudeController({apiKey, build});
  setAnalyticsController(analytics);
  choice.value = analytics.getChoice();
  open.value = choice.value === null;
  void analytics.start();
  pageSignals();
  document.addEventListener('click', analytics.onClick, true);
});
watch(() => route.path, () => {analytics?.pageView();});
onBeforeUnmount(() => {
  if (!analytics) return;
  document.removeEventListener('click', analytics.onClick, true);
  setAnalyticsController(null);
  analytics.dispose();
});
function answer(value) {
  choice.value = value; open.value = false; void analytics?.setChoice(value);
  pageSignals();
}
</script>

<template>
  <div v-if="enabled" class="amplitude-choice-control">
    <button type="button" class="amplitude-setting" :aria-expanded="open" aria-controls="amplitude-choice" @click="open = !open">
      Amplitude analytics: {{ choice === 'yes' ? 'On' : 'Off' }}
    </button>
    <section v-if="open" id="amplitude-choice" class="amplitude-choice" aria-label="Optional Amplitude analytics">
      <p>Allow Amplitude to measure how the collection is used: page visits, which synths are opened, favourites, searches (without the search text) and links? This helps us improve the collection. Amplitude does not record your audio, notes, e-mail or what you type. Your choice stays in this browser; you can turn it off here at any time.</p>
      <div class="amplitude-buttons">
        <button type="button" @click="answer('no')">No thanks</button>
        <button type="button" @click="answer('yes')">Allow</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.amplitude-choice-control {margin: .5rem auto 4rem; padding: .5rem 1rem;}
.amplitude-setting {text-decoration: underline; font-size: .8rem; cursor: pointer;}
.amplitude-choice {position: fixed; z-index: 3000; bottom: 5rem; left: 1rem; right: 1rem; margin: auto; max-width: 36rem; max-height: 60vh; overflow: auto; padding: 1rem; color: #111; background: #fff; border: 1.5px solid #111; box-shadow: 0 2px 12px #0002;}
.amplitude-choice p {line-height: 1.5;}
.amplitude-buttons {display: flex; flex-wrap: wrap; gap: .75rem; margin-top: .75rem;}
.amplitude-buttons button {padding: .5rem 1rem; border: 1.5px solid #111; color: #111; background: #fff; cursor: pointer;}
@media (max-width: 640px) {.amplitude-choice-control {margin-bottom: 8rem;}}
</style>
