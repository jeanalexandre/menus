<script setup lang="ts">
import type { Component } from 'vue';

defineProps<{ src: string | null; icon: Component; large?: boolean }>();
</script>

<template>
  <img
    v-if="src"
    :src="src"
    alt=""
    :class="['rounded-s object-cover', large ? 'aspect-video w-full' : 'size-thumb flex-none']"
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
