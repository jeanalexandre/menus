<script setup lang="ts">
import { Check } from 'lucide-vue-next';
import { ACCENTS, THEMES, appearance, setAccent, setTheme } from '../appearance/appearance';
</script>

<template>
  <section class="flex flex-col gap-pad p-pad">
    <h1 class="text-[20px] font-bold">Réglages</h1>

    <div class="flex flex-col gap-gap">
      <h2 class="text-[11px] font-semibold uppercase text-muted">Apparence</h2>
      <div role="radiogroup" aria-label="Thème" class="flex flex-wrap gap-gap">
        <label
          v-for="theme in THEMES"
          :key="theme.value"
          :data-selected="appearance.theme === theme.value"
          class="flex min-h-target cursor-pointer items-center gap-gap rounded-base border border-border-strong bg-surface-raised px-pad font-semibold has-[:checked]:border-2 has-[:checked]:border-brand-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-text"
        >
          <input
            type="radio"
            name="theme"
            class="sr-only"
            :value="theme.value"
            :checked="appearance.theme === theme.value"
            @change="setTheme(theme.value)"
          />
          <Check
            :size="16"
            aria-hidden="true"
            :class="appearance.theme === theme.value ? 'text-brand-text' : 'invisible'"
          />
          {{ theme.label }}
        </label>
      </div>
    </div>

    <div class="flex flex-col gap-gap">
      <h2 class="text-[11px] font-semibold uppercase text-muted">Accent</h2>
      <div role="radiogroup" aria-label="Accent" class="flex flex-wrap gap-gap">
        <label
          v-for="accent in ACCENTS"
          :key="accent.value"
          :data-selected="appearance.accent === accent.value"
          class="flex min-h-target cursor-pointer items-center gap-gap rounded-base border border-border-strong bg-surface-raised px-pad font-semibold has-[:checked]:border-2 has-[:checked]:border-brand-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-text"
        >
          <input
            type="radio"
            name="accent"
            class="sr-only"
            :value="accent.value"
            :checked="appearance.accent === accent.value"
            @change="setAccent(accent.value)"
          />
          <span
            :data-accent="accent.value"
            aria-hidden="true"
            class="flex size-6 items-center justify-center rounded-full bg-brand text-brand-ink"
          >
            <Check v-if="appearance.accent === accent.value" :size="16" />
          </span>
          {{ accent.label }}
        </label>
      </div>
    </div>
  </section>
</template>
