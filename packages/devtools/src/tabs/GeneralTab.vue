<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue';
import UFormField from '@nuxt/ui/components/FormField.vue';
import UInputNumber from '@nuxt/ui/components/InputNumber.vue';
import { storeToRefs } from 'pinia';
import Pause from '~icons/ph/pause-duotone';
import Play from '~icons/ph/play-duotone';
import CallbackStatus from '../components/CallbackStatus.vue';
import ExperimentalSettings from '../components/ExperimentalSettings.vue';
import { usePanelStore } from '../panel';
import { useDevtoolsStore } from '../store';

const store = useDevtoolsStore();
const panel = usePanelStore();
const { general, listenerCounts } = storeToRefs(store);

function sendFps(): void {
  if (panel.fpsDraft !== undefined)
    general.value.fps = panel.fpsDraft;
  panel.fpsDraft = undefined;
  store.applyFps();
}
</script>

<template>
  <div class="space-y-4">
    <section class="we-card">
      <div class="we-card-header">
        <div>
          <h2 class="we-card-title">
            Wallpaper runtime
          </h2>
          <p class="we-card-description">
            The wallpaper controls its frame rate. Pausing also stops simulated audio until you resume.
          </p>
        </div>
        <CallbackStatus
          :ready="listenerCounts.property"
          ready-label="Property listener registered"
          missing-label="Waiting for property listener"
        />
      </div>

      <div class="divide-y divide-we-border/70 border-t border-we-border/70">
        <UFormField
          label="FPS limit"
          :description="panel.fpsDraft !== undefined ? 'Unsent edit' : '0 is unlimited'"
          orientation="horizontal"
          size="sm"
          class="we-field py-3.5"
          :ui="{ description: 'text-[11px] text-we-faint' }"
        >
          <div class="flex items-center gap-2">
            <UInputNumber
              id="general-fps"
              disable-wheel-change
              :model-value="panel.fpsDraft ?? general.fps"
              :min="0"
              :max="240"
              size="sm"
              class="min-w-0 flex-1"
              @update:model-value="
                (value) => {
                  if (value != null && Number.isFinite(value)) panel.fpsDraft = value === general.fps ? undefined : value;
                }
              "
            />
            <UButton size="sm" color="primary" @click="sendFps">
              Send
            </UButton>
          </div>
        </UFormField>

        <div class="we-field py-3.5">
          <div>
            <div class="we-field-label">
              Run state
            </div>
            <div class="mt-0.5 text-[11px] text-we-faint">
              Applies immediately
            </div>
          </div>
          <div
            aria-label="Wallpaper run state"
            role="group"
            class="we-segments grid-cols-2"
          >
            <UButton
              size="sm"
              color="neutral"
              variant="ghost"
              :aria-pressed="!general.paused"
              @click="store.applyPaused(false)"
            >
              <Play class="size-3" />
              Running
            </UButton>
            <UButton
              size="sm"
              color="neutral"
              variant="ghost"
              :aria-pressed="general.paused"
              @click="store.applyPaused(true)"
            >
              <Pause class="size-3" />
              Paused
            </UButton>
          </div>
        </div>
      </div>
    </section>

    <ExperimentalSettings />

    <section class="we-card">
      <div class="we-card-header">
        <div>
          <h2 class="we-card-title">
            RGB plugins
          </h2>
          <p class="we-card-description">
            Announce a simulated plugin connection.
          </p>
        </div>
        <CallbackStatus
          :ready="listenerCounts.plugin"
          ready-label="Plugin callback ready"
          missing-label="Waiting for plugin listener"
        />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          @click="store.firePluginLoaded('led')"
        >
          <span class="size-2 rounded-full bg-sky-400" />
          Load LED plugin
        </UButton>
        <UButton
          size="sm"
          color="neutral"
          variant="outline"
          @click="store.firePluginLoaded('cue')"
        >
          <span class="size-2 rounded-full bg-amber-400" />
          Load iCUE plugin
        </UButton>
      </div>
    </section>
  </div>
</template>
