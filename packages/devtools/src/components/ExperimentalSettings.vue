<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue';
import USelect from '@nuxt/ui/components/Select.vue';
import UTextarea from '@nuxt/ui/components/Textarea.vue';
import { computed, ref, watch } from 'vue';
import { experimentalExamples, parseExperimentalSettings } from '../../../wallpaper-engine/src/experimental-settings';
import { useDevtoolsStore } from '../store';

const store = useDevtoolsStore();
const applied = computed(() => parseExperimentalSettings(store.experimentalSettingsJson));
const count = computed(() => Object.keys(applied.value).length);
const draft = ref('');
watch(applied, (settings) => {
  draft.value = JSON.stringify(settings, null, 2);
}, { immediate: true });

const result = computed(() => {
  try {
    return { settings: parseExperimentalSettings(draft.value) };
  }
  catch (error) {
    return { error: error instanceof Error ? error.message : 'Invalid settings.' };
  }
});
const available = computed(() => {
  const settings = result.value.settings;
  return settings ? Object.keys(experimentalExamples).filter(key => !Object.hasOwn(settings, key)) : [];
});

function insert(key: string): void {
  if (!key || !available.value.includes(key))
    return;
  const example = experimentalExamples[key as keyof typeof experimentalExamples];
  draft.value = JSON.stringify({ ...result.value.settings, [key]: example }, null, 2);
}

function send(): void {
  if (result.value.settings)
    store.applyExperimentalSettings(JSON.stringify(result.value.settings));
}
</script>

<template>
  <details class="we-card">
    <summary class="we-card-title cursor-pointer">
      Experimental settings
      <span class="ml-1 text-[11px] font-normal text-we-faint">{{ count }} active</span>
    </summary>
    <div class="mt-3 space-y-3">
      <p class="we-card-description">
        Add synthetic fields to applyGeneralProperties. Use fictional device and app names.
      </p>
      <USelect
        aria-label="Insert example setting"
        model-value=""
        :items="available"
        :disabled="!available.length"
        placeholder="Insert example setting…"
        class="w-full"
        size="sm"
        @update:model-value="insert"
      />
      <div>
        <label for="experimental-settings" class="we-field-label">Extra fields (JSON)</label>
        <UTextarea
          id="experimental-settings"
          v-model="draft"
          :aria-invalid="!!result.error"
          aria-describedby="experimental-feedback"
          :spellcheck="false"
          :rows="8"
          class="mt-1 w-full"
          :ui="{ base: 'font-mono text-xs resize-y' }"
        />
        <p
          id="experimental-feedback"
          class="mt-1 break-words text-[11px]"
          :class="result.error ? 'text-rose-400' : 'text-we-faint'"
          aria-live="polite"
        >
          {{ result.error || 'Send replaces the active extras. FPS and language stay included.' }}
        </p>
      </div>
      <div class="flex flex-wrap justify-end gap-2">
        <UButton size="sm" color="neutral" variant="outline" @click="draft = '{}'">
          Clear draft
        </UButton>
        <UButton size="sm" :disabled="!!result.error" @click="send">
          Send settings
        </UButton>
      </div>
    </div>
  </details>
</template>
