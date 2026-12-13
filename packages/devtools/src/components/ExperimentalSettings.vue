<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue';
import UButton from '@nuxt/ui/components/Button.vue';
import UFormField from '@nuxt/ui/components/FormField.vue';
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue';
import UTextarea from '@nuxt/ui/components/Textarea.vue';
import { computed } from 'vue';
import { experimentalExamples, parseExperimentalSettings } from '../../../wallpaper-engine/src/experimental-settings';
import { usePanelStore } from '../panel';
import { useDevtoolsStore } from '../store';
import PanelDisclosure from './PanelDisclosure.vue';

const store = useDevtoolsStore();
const panel = usePanelStore();
const applied = computed(() => parseExperimentalSettings(store.experimentalSettingsJson));
const count = computed(() => Object.keys(applied.value).length);
const formatted = computed(() => JSON.stringify(applied.value, null, 2));
const draft = computed({
  get: () => panel.experimentalDraft ?? formatted.value,
  set: (value: string) => {
    panel.experimentalDraft = value === formatted.value ? undefined : value;
  },
});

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

function insert(key: string | null | undefined): void {
  if (!key || !available.value.includes(key))
    return;
  const example = experimentalExamples[key as keyof typeof experimentalExamples];
  draft.value = JSON.stringify({ ...result.value.settings, [key]: example }, null, 2);
}

function send(): void {
  if (result.value.settings) {
    store.applyExperimentalSettings(JSON.stringify(result.value.settings));
    panel.experimentalDraft = undefined;
  }
}
</script>

<template>
  <PanelDisclosure v-model:open="panel.experimentalOpen" label="Experimental settings" class="we-card">
    <template #status>
      <UBadge color="neutral" size="sm" variant="subtle" class="ml-auto shrink-0">
        {{ count }} active
      </UBadge>
      <UBadge v-if="panel.experimentalDraft !== undefined" color="warning" size="sm" variant="soft" class="shrink-0">
        Unsent edits
      </UBadge>
    </template>
    <div class="mt-3 space-y-3">
      <p class="we-card-description">
        Choose a sample, edit its value, then click <strong>Send settings</strong> to test your wallpaper. This leaves your real Wallpaper Engine settings unchanged.
      </p>
      <USelectMenu
        aria-label="Insert example setting"
        model-value=""
        :items="available"
        :disabled="!available.length"
        :search-input="{ placeholder: 'Search settings…' }"
        :placeholder="result.error ? 'Fix the JSON to insert a sample' : available.length ? 'Insert example setting…' : 'All settings included'"
        class="w-full"
        size="sm"
        @update:model-value="insert"
      />
      <UFormField
        label="Settings to send (JSON)"
        size="sm"
        :error="result.error ?? false"
        help="Replaces the extra fields in applyGeneralProperties. FPS and language are always included."
        :ui="{ error: 'break-words', help: 'text-we-faint' }"
      >
        <UTextarea
          id="experimental-settings"
          v-model="draft"
          :spellcheck="false"
          :rows="8"
          class="w-full"
          :ui="{ base: 'font-mono text-xs resize-y' }"
        />
        <template #error="{ error }">
          <span role="alert">{{ error }}</span>
        </template>
      </UFormField>
      <div class="flex flex-wrap justify-end gap-2">
        <UButton v-if="panel.experimentalDraft !== undefined" size="sm" color="neutral" variant="ghost" @click="panel.experimentalDraft = undefined">
          Discard edits
        </UButton>
        <UButton size="sm" color="neutral" variant="outline" @click="draft = '{}'">
          Clear draft
        </UButton>
        <UButton size="sm" :disabled="!!result.error" @click="send">
          Send settings
        </UButton>
      </div>
    </div>
  </PanelDisclosure>
</template>
