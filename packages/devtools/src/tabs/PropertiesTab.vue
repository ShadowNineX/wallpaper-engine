<script setup lang="ts">
import type {
  WallpaperGroupProperty,
  WallpaperPropertyDefinition,
} from '../../../wallpaper-engine/src/types/project';
import UButton from '@nuxt/ui/components/Button.vue';
import UEmpty from '@nuxt/ui/components/Empty.vue';
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import ArrowCounterClockwise from '~icons/ph/arrow-counter-clockwise';
import RefreshCw from '~icons/ph/arrows-clockwise';
import CallbackStatus from '../components/CallbackStatus.vue';
import PanelDisclosure from '../components/PanelDisclosure.vue';
import PropertyRow from '../components/PropertyRow.vue';
import { enablingSwitch, isConditionVisible } from '../conditions';
import { propDefs, tr } from '../config';
import { usePanelStore } from '../panel';
import { useDevtoolsStore } from '../store';

type PropertyRowDefinition = Exclude<
  WallpaperPropertyDefinition,
  WallpaperGroupProperty
>;
type PropertyEntry = [string, PropertyRowDefinition];

interface PropertyGroup {
  key: string;
  label: string;
  entries: PropertyEntry[];
}

const store = useDevtoolsStore();
const { currentValues, listenerCounts } = storeToRefs(store);
const { openGroups } = usePanelStore();
const hints = new Map([
  ['audioprocessing', 'Choose a signal in Audio to start sending sound levels.'],
  ['schemecolor', 'Sends the suggested Windows accent color to the wallpaper.'],
  ['alignmentfliph', 'Mirrors the wallpaper horizontally.'],
  ['wec_e', 'Turn off to bypass the filters and keep your adjustments.'],
]);
const dependents = new Map<string, string[]>();
for (const [key, definition] of Object.entries(propDefs)) {
  if (!definition.condition || definition.type === 'divider')
    continue;
  const control = enablingSwitch(definition.condition);
  if (!control || hints.has(control) || propDefs[control]?.type !== 'bool')
    continue;
  const labels = dependents.get(control) ?? [];
  labels.push(tr(definition.text || key));
  dependents.set(control, labels);
}
for (const [key, labels] of dependents) {
  const names = labels.length > 3 ? `${labels.length} more controls` : new Intl.ListFormat('en').format(labels);
  hints.set(key, `Shows ${names} when enabled.`);
}

function setGroupOpen(key: string, open: boolean): void {
  if (open)
    openGroups.add(key);
  else
    openGroups.delete(key);
}
const layout = computed(() => {
  const sorted = Object.entries(propDefs).sort(
    ([, left], [, right]) => (left.order ?? 0) - (right.order ?? 0),
  );
  const ungrouped: PropertyEntry[] = [];
  const groups: PropertyGroup[] = [];
  let currentGroup: PropertyGroup | undefined;
  let currentGroupIsVisible = true;

  for (const [key, definition] of sorted) {
    if (definition.type === 'group') {
      currentGroupIsVisible = isConditionVisible(
        definition.condition,
        currentValues.value,
      );
      if (!currentGroupIsVisible) {
        currentGroup = undefined;
        continue;
      }
      currentGroup = { key, label: tr(definition.text), entries: [] };
      groups.push(currentGroup);
    }
    else if (!isConditionVisible(definition.condition, currentValues.value)) {
      continue;
    }
    else if (!currentGroupIsVisible) {
      continue;
    }
    else if (currentGroup) {
      currentGroup.entries.push([key, definition]);
    }
    else {
      ungrouped.push([key, definition]);
    }
  }

  return { groups, ungrouped };
});
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0 basis-44 grow">
        <h2 class="text-[15px] font-semibold tracking-[-0.01em] text-we-text">
          User properties
        </h2>
        <CallbackStatus
          class="mt-1"
          :ready="listenerCounts.property"
          ready-label="Property listener registered"
          missing-label="No property callback registered"
        />
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          title="Restore every user property to its configured default"
          @click="store.resetPropertiesToDefaults()"
        >
          <ArrowCounterClockwise class="size-3" />
          Reset defaults
        </UButton>
        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          title="Replay all initial property and runtime values"
          @click="store.deliverAllProperties()"
        >
          <RefreshCw class="size-3" />
          Replay all
        </UButton>
      </div>
    </div>

    <UEmpty
      v-if="layout.ungrouped.length === 0 && layout.groups.length === 0"
      size="sm"
      :description="Object.keys(propDefs).length ? 'No properties match the current display conditions.' : 'No user properties are configured for this wallpaper.'"
    />

    <div
      v-if="layout.ungrouped.length > 0"
      class="we-property-list border-t border-we-border"
      data-ungrouped-properties
    >
      <PropertyRow
        v-for="[key, definition] in layout.ungrouped"
        :key="key"
        :prop-key="key"
        :def="definition"
        :hint="hints.get(key)"
      />
    </div>

    <PanelDisclosure
      v-for="group in layout.groups"
      :key="group.key"
      :data-property-group="group.key"
      :label="group.label"
      :open="openGroups.has(group.key)"
      class="border-t border-we-border"
      @update:open="setGroupOpen(group.key, $event)"
    >
      <div class="we-property-list border-t border-we-border/70 pl-5">
        <PropertyRow
          v-for="[key, definition] in group.entries"
          :key="key"
          :prop-key="key"
          :def="definition"
          :hint="hints.get(key)"
        />
        <p v-if="group.entries.length === 0" class="py-3 text-[12px] text-we-faint">
          No properties in this group.
        </p>
      </div>
    </PanelDisclosure>
  </div>
</template>
