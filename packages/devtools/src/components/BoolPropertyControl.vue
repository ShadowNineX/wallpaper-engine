<script setup lang="ts">
import type { WallpaperBoolValue } from '../../../wallpaper-engine/src/types/listeners';
import type { WallpaperBoolProperty } from '../../../wallpaper-engine/src/types/project';
import USwitch from '@nuxt/ui/components/Switch.vue';
import { computed } from 'vue';
import { tr } from '../config';
import { useDevtoolsStore } from '../store';

const props = defineProps<{
  propKey: string;
  def: WallpaperBoolProperty;
}>();

const store = useDevtoolsStore();
const runtimeValue = computed(
  () => store.currentValues[props.propKey] as WallpaperBoolValue | undefined,
);

function onBool(checked: unknown): void {
  const current = runtimeValue.value;
  if (!current)
    return;
  current.value = checked === true;
  store.deliverProperty(props.propKey);
}
</script>

<template>
  <label
    :for="propKey"
    class="flex min-h-8 cursor-pointer items-center gap-2 text-[12px] text-we-muted"
  >
    <USwitch
      :id="propKey"
      :aria-label="tr(def.text || propKey)"
      :model-value="runtimeValue?.value ?? def.value"
      @update:model-value="onBool"
    />
    <span aria-hidden="true" class="w-5">{{ runtimeValue?.value ?? def.value ? 'On' : 'Off' }}</span>
  </label>
</template>
