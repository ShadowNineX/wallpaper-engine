import { defineStore } from 'pinia';
import { reactive, ref } from 'vue';

/** Unmount inactive panels without losing local edits or sending them to the host. */
export const usePanelStore = defineStore('devtools-panel', () => {
  const openGroups = reactive(new Set<string>());
  const experimentalOpen = ref(false);
  const paletteOpen = ref(false);
  const experimentalDraft = ref<string>();
  const fpsDraft = ref<number>();
  return { openGroups, experimentalOpen, experimentalDraft, fpsDraft, paletteOpen };
});
