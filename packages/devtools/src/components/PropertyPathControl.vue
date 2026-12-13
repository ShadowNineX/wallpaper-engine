<script setup lang="ts">
import type {
  WallpaperDirectoryProperty,
  WallpaperFileProperty,
} from '../../../wallpaper-engine/src/types/project';
import UButton from '@nuxt/ui/components/Button.vue';
import UInput from '@nuxt/ui/components/Input.vue';
import { computed, ref } from 'vue';
import FolderOpen from '~icons/ph/folder-open';
import X from '~icons/ph/x';
import { WALLPAPER_IMAGE_EXTENSIONS, WALLPAPER_VIDEO_EXTENSIONS } from '../../../wallpaper-engine/src/types/dev-files';
import { isRemoteFrontend, sendRemoteCommand } from '../bridge/remote';
import {
  devFilePickerAvailable,
  pickBrowserSelection,
  pickDevDirectory,
  pickDevFile,
  releaseDevDirectory,
  releaseDevFile,
} from '../dev-files';
import { notify as toast } from '../notifications';
import { useDevtoolsStore } from '../store';

type PathPropertyDefinition
  = | WallpaperDirectoryProperty
    | WallpaperFileProperty;

const props = defineProps<{
  propKey: string;
  def: PathPropertyDefinition;
  label: string;
}>();

const store = useDevtoolsStore();
const browsing = ref(false);
const fileCount = computed(() => {
  const selection = store.directorySelections[props.propKey];
  return selection?.files ? selection.files.length : selection?.fileCount;
});
const formats = computed(() => {
  if (props.def.fileType === 'video')
    return WALLPAPER_VIDEO_EXTENSIONS.join(', ');
  if (props.def.fileType === 'image')
    return WALLPAPER_IMAGE_EXTENSIONS.join(', ');
  return 'image or video files';
});

async function browseRemotePath(): Promise<void> {
  const selection = await pickBrowserSelection(props.def.type, props.def.fileType);
  if (!selection)
    return;
  sendRemoteCommand({
    type: props.def.type === 'file' ? 'select-file' : 'select-directory',
    key: props.propKey,
    selection,
  });
}

async function browseLocalFile(): Promise<void> {
  const previousUrl = store.currentValues[props.propKey]?.value;
  const selection = await pickDevFile(props.def.fileType);
  if (!selection)
    return;
  store.setFileSelection(props.propKey, selection);
  if (typeof previousUrl === 'string')
    releaseDevFile(previousUrl);
}

async function browseLocalDirectory(): Promise<void> {
  const selection = await pickDevDirectory(
    props.def.fileType,
    store.directorySelections[props.propKey]?.id,
  );
  if (selection)
    store.setDirectorySelection(props.propKey, selection);
}

async function browsePath(): Promise<void> {
  browsing.value = true;
  try {
    if (isRemoteFrontend())
      await browseRemotePath();
    else if (props.def.type === 'file')
      await browseLocalFile();
    else
      await browseLocalDirectory();
  }
  catch (error) {
    toast(
      error instanceof Error ? error.message : 'Unable to browse local files.',
    );
  }
  finally {
    browsing.value = false;
  }
}

function clearPath(): void {
  if (props.def.type === 'file') {
    const previousUrl = store.currentValues[props.propKey]?.value;
    store.clearFileSelection(props.propKey);
    if (typeof previousUrl === 'string')
      releaseDevFile(previousUrl);
    return;
  }

  const directoryId = store.directorySelections[props.propKey]?.id;
  store.clearDirectorySelection(props.propKey);
  if (directoryId)
    releaseDevDirectory(directoryId);
}
</script>

<template>
  <div class="space-y-1.5">
    <div class="flex items-center gap-2">
      <UInput
        :id="propKey"
        type="text"
        readonly
        :placeholder="
          def.type === 'file' ? 'No file selected' : 'No folder selected'
        "
        :model-value="store.propertyDisplayPaths[propKey] ?? ''"
        :aria-describedby="`${propKey}-selection-info`"
        class="h-9 min-w-0 flex-1 font-mono text-[11px]"
      />
      <UButton
        type="button"
        size="sm"
        variant="outline"
        class="h-9 shrink-0 gap-1.5 px-3 text-[12px]"
        :disabled="browsing || !devFilePickerAvailable"
        :loading="browsing"
        data-browse-path
        @click="browsePath"
      >
        <FolderOpen v-if="!browsing" class="size-3" />
        Browse
      </UButton>
      <UButton
        v-if="store.propertyDisplayPaths[propKey]"
        type="button"
        size="sm"
        square
        variant="outline"
        class="size-9 shrink-0"
        :aria-label="`Clear ${label}`"
        :disabled="browsing"
        data-clear-path
        @click="clearPath"
      >
        <X class="size-3" />
      </UButton>
    </div>
    <p :id="`${propKey}-selection-info`" role="status" class="text-[11px] leading-4 text-we-faint">
      <template v-if="!devFilePickerAvailable">
        This browser cannot expose selected local files.
      </template>
      <span v-else-if="fileCount === 0" class="text-amber-300">No matching files. Choose a folder with {{ formats }}.</span>
      <template v-else-if="fileCount !== undefined">
        {{ fileCount }} {{ fileCount === 1 ? 'file' : 'files' }} available. Browse again to refresh.
      </template>
      <template v-else-if="def.type === 'directory'">
        Choose a folder with {{ formats }}.
      </template>
      <template v-else>
        Supported formats include {{ formats }}.
      </template>
    </p>
  </div>
</template>
