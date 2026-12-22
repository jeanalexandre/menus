<script setup lang="ts">
import { BookOpen, CalendarDays, Settings as SettingsIcon, ShoppingCart } from 'lucide-vue-next';

const sections = [
  { to: '/livre', label: 'Livre', icon: BookOpen },
  { to: '/menu', label: 'Menu', icon: CalendarDays },
  { to: '/courses', label: 'Courses', icon: ShoppingCart },
  { to: '/reglages', label: 'Réglages', icon: SettingsIcon },
];
</script>

<template>
  <div class="flex min-h-screen flex-col md:flex-row-reverse">
    <main class="mx-auto w-full max-w-3xl flex-1 pb-20 md:pb-0">
      <slot />
    </main>
    <nav
      aria-label="Sections"
      class="fixed inset-x-0 bottom-0 flex border-t border-border bg-surface-raised md:static md:w-40 md:flex-col md:gap-gap-s md:border-t-0 md:border-r md:p-pad"
    >
      <RouterLink
        v-for="section in sections"
        :key="section.to"
        :to="section.to"
        class="flex min-h-target flex-1 flex-col items-center justify-center gap-gap-s text-[11px] font-semibold uppercase text-muted aria-[current=page]:text-brand-text md:flex-none md:flex-row md:justify-start md:gap-gap md:rounded-base md:px-pad"
      >
        <component :is="section.icon" :size="20" aria-hidden="true" />
        {{ section.label }}
      </RouterLink>
    </nav>
  </div>
</template>
