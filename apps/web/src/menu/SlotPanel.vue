<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';
import { useEventListener } from '@vueuse/core';
import type { components } from '../api/generated/schema';
import { dayName } from './describe';

type Slot = components['schemas']['MenuSlotDto'];

const props = defineProps<{ cell: Slot; others: Slot[]; busy: boolean }>();
const emit = defineEmits<{
  close: [];
  servings: [servings: number];
  replace: [];
  choose: [];
  empty: [];
  swap: [to: { day: number; meal: Slot['meal'] }];
}>();

const label = (slot: Slot) => `${dayName(slot.day)} ${slot.meal === 'lunch' ? 'midi' : 'soir'}`;
const title = computed(() => label(props.cell));
const swapping = ref(false);
const heading = ref<HTMLElement | null>(null);

// The panel takes the focus when it opens; Escape closes it.
onMounted(() => heading.value?.focus());
useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape') emit('close');
});

const button =
  'min-h-target rounded-base border border-border-strong px-pad font-semibold disabled:opacity-40';
</script>

<template>
  <div
    role="dialog"
    :aria-label="title"
    class="fixed inset-x-0 bottom-0 z-10 flex max-h-[80vh] flex-col gap-gap overflow-auto border-t border-border-strong bg-surface-raised p-pad md:left-auto md:max-w-md md:border-l"
  >
    <div class="flex items-center justify-between gap-gap">
      <h2 ref="heading" tabindex="-1" class="text-[16px] font-bold">{{ title }}</h2>
      <button type="button" data-action="close-panel" :class="button" @click="emit('close')">
        Fermer
      </button>
    </div>

    <template v-if="cell.recipe">
      <p class="font-semibold">{{ cell.recipe.name }}</p>

      <div class="flex items-center justify-between gap-gap">
        <span>Parts de ce repas</span>
        <span class="flex items-center gap-gap-s">
          <button
            type="button"
            aria-label="Moins de parts"
            :disabled="busy || (cell.servings ?? 1) <= 1"
            class="flex size-target items-center justify-center rounded-base border border-border-strong disabled:opacity-40"
            @click="emit('servings', (cell.servings ?? 1) - 1)"
          >
            <Minus :size="16" aria-hidden="true" />
          </button>
          <span data-testid="panel-servings" class="min-w-[3ch] text-center font-semibold">
            {{ cell.servings }}
          </span>
          <button
            type="button"
            aria-label="Plus de parts"
            :disabled="busy"
            class="flex size-target items-center justify-center rounded-base border border-border-strong disabled:opacity-40"
            @click="emit('servings', (cell.servings ?? 1) + 1)"
          >
            <Plus :size="16" aria-hidden="true" />
          </button>
        </span>
      </div>

      <button type="button" data-action="replace" :class="button" @click="emit('replace')">
        Remplacer
      </button>
      <button type="button" data-action="swap" :class="button" @click="swapping = !swapping">
        Échanger avec un autre créneau
      </button>
      <ul v-if="swapping" class="flex flex-col gap-gap-s">
        <li v-for="other in others" :key="`${other.day}-${other.meal}`">
          <button
            type="button"
            data-testid="swap-target"
            :data-day="other.day"
            :data-meal="other.meal"
            :disabled="busy"
            class="flex min-h-target w-full items-center justify-between gap-gap rounded-base border border-border p-gap text-left disabled:opacity-40"
            @click="emit('swap', { day: other.day, meal: other.meal })"
          >
            <span class="font-semibold">{{ label(other) }}</span>
            <span class="text-[11px] text-muted">{{ other.recipe?.name ?? 'vide' }}</span>
          </button>
        </li>
      </ul>
      <button
        type="button"
        data-action="empty"
        :disabled="busy"
        :class="button"
        @click="emit('empty')"
      >
        Vider
      </button>
      <RouterLink
        :to="`/livre/${cell.recipe.id}`"
        :class="`${button} flex items-center justify-center`"
      >
        Voir la recette
      </RouterLink>
    </template>

    <template v-else>
      <p class="text-muted">Ce créneau est vide.</p>
      <button type="button" data-action="choose" :class="button" @click="emit('choose')">
        Choisir
      </button>
    </template>
  </div>
</template>
