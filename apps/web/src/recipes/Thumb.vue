<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Component } from 'vue';

const props = defineProps<{ src: string | null; icon: Component; large?: boolean }>();

// A photo that cannot load (offline, deleted) gives way to the pictogram.
const failed = ref(false);
watch(
  () => props.src,
  () => (failed.value = false),
);
</script>

<template>
  <img
    v-if="src && !failed"
    :src="src"
    alt=""
    :class="['rounded-s object-cover', large ? 'aspect-video w-full' : 'size-thumb flex-none']"
    @error="failed = true"
  />
  <span
    v-else
    data-pictogram
    aria-hidden="true"
    :class="[
      'flex items-center justify-center rounded-s border border-border bg-surface-raised text-muted',
      large ? 'aspect-video w-full' : 'size-thumb flex-none',
    ]"
  >
    <component :is="icon" :size="large ? 48 : 20" />
  </span>
</template>
