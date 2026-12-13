<script setup lang="ts">
import type {
  WallpaperDirectoryProperty,
  WallpaperDividerProperty,
  WallpaperFileProperty,
  WallpaperGroupProperty,
  WallpaperPropertyDefinition,
} from '../../../wallpaper-engine/src/types/project';
import USeparator from '@nuxt/ui/components/Separator.vue';
import { computed } from 'vue';
import { tr } from '../config';
import PropertyPathControl from './PropertyPathControl.vue';
import PropertyValueControl from './PropertyValueControl.vue';

type RuntimePropertyDefinition = Exclude<
  WallpaperPropertyDefinition,
  WallpaperGroupProperty | WallpaperDividerProperty
>;
type PathPropertyDefinition
  = | WallpaperDirectoryProperty
    | WallpaperFileProperty;
type ValuePropertyDefinition = Exclude<
  RuntimePropertyDefinition,
  PathPropertyDefinition
>;

const props = defineProps<{
  propKey: string;
  def: RuntimePropertyDefinition | WallpaperDividerProperty;
  hint?: string;
}>();

const label = computed(() => tr(props.def.text || props.propKey));
const pathDefinition = computed<PathPropertyDefinition | undefined>(() =>
  props.def.type === 'file' || props.def.type === 'directory'
    ? props.def
    : undefined,
);
const valueDefinition = computed<ValuePropertyDefinition | undefined>(() =>
  props.def.type !== 'file' && props.def.type !== 'directory' && props.def.type !== 'divider'
    ? props.def
    : undefined,
);
</script>

<template>
  <div v-if="def.type === 'divider'" :class="{ 'py-3': def.text }" :data-property-divider="propKey">
    <p v-if="def.text" class="mb-2.5 text-[12px] font-medium text-we-text">
      {{ tr(def.text) }}
    </p>
    <USeparator :decorative="false" :aria-label="def.text ? tr(def.text) : undefined" />
  </div>
  <article
    v-else
    class="we-property-row"
    :class="{ 'we-property-switch select-none': def.type === 'bool' }"
    :title="`${propKey} · ${def.type}`"
  >
    <div class="min-w-0">
      <label
        :for="propKey"
        class="block min-w-0 break-words text-[12px] font-medium text-we-text"
        :class="{ 'cursor-pointer': def.type === 'bool' }"
      >
        {{ label }}
      </label>
      <p v-if="hint" class="mt-0.5 text-[11px] leading-4 text-we-faint">
        {{ hint }}
      </p>
    </div>

    <PropertyPathControl
      v-if="pathDefinition"
      :prop-key="propKey"
      :def="pathDefinition"
      :label="label"
    />
    <PropertyValueControl
      v-else-if="valueDefinition"
      :prop-key="propKey"
      :def="valueDefinition"
    />
  </article>
</template>
