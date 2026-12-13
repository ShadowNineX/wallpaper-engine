<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue';
import UCollapsible from '@nuxt/ui/components/Collapsible.vue';
import CaretRight from '~icons/ph/caret-right';

defineProps<{ label: string }>();
const open = defineModel<boolean>('open', { default: false });
</script>

<template>
  <UCollapsible v-model:open="open" as="section">
    <UButton
      type="button"
      color="neutral"
      variant="ghost"
      size="sm"
      class="w-full justify-start gap-2 rounded-md px-1 py-3 text-left text-xs font-semibold whitespace-normal text-we-text"
    >
      <CaretRight
        aria-hidden="true"
        class="size-3 shrink-0 text-we-faint transition-transform motion-reduce:transition-none"
        :class="{ 'rotate-90': open }"
      />
      <span class="min-w-0 break-words">{{ label }}</span>
      <slot name="status" />
    </UButton>
    <template #content>
      <slot />
    </template>
  </UCollapsible>
</template>
