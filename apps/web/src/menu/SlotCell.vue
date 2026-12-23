<script setup lang="ts">
import { GripVertical } from 'lucide-vue-next';
import { computed } from 'vue';
import { photoUrl } from '../api/photo';
import type { components } from '../api/generated/schema';
import { PROTEIN_LABELS, STARCH_LABELS, TYPE_ICONS } from '../recipes/labels';
import Thumb from '../recipes/Thumb.vue';
import { dayName } from './describe';

type Slot = components['schemas']['MenuSlotDto'];

const props = defineProps<{
  cell: Slot;
  proposed: boolean;
  /** This slot is the one being dragged. */
  dragging?: boolean;
  /** What a drop here would do while another slot is dragged. */
  drop?: 'ok' | 'blocked' | null;
}>();
const emit = defineEmits<{
  toggle: [active: boolean];
  open: [];
  grab: [event: PointerEvent];
}>();

const meal = computed(() => (props.cell.meal === 'lunch' ? 'Midi' : 'Soir'));
const criteria = computed(() => {
  const recipe = props.cell.recipe;
  if (!recipe) return '';
  return [
    recipe.protein && PROTEIN_LABELS[recipe.protein],
    recipe.starch && STARCH_LABELS[recipe.starch],
    recipe.quick && 'rapide',
    recipe.freezable && 'congelable',
    `${props.cell.servings} ${props.cell.servings === 1 ? 'part' : 'parts'}`,
  ]
    .filter(Boolean)
    .join(' · ');
});
</script>

<template>
  <div
    data-testid="slot"
    :data-day="cell.day"
    :data-meal="cell.meal"
    :data-dragging="dragging ? '' : undefined"
    :data-drop="drop ?? undefined"
    :class="[
      'flex min-h-[52px] items-center gap-gap rounded-base border p-gap-s md:flex-col md:items-stretch',
      cell.recipe ? 'border-border bg-surface-raised' : 'border-dashed border-border-strong',
      dragging ? 'opacity-60' : '',
      drop === 'ok' ? 'border-2 border-brand-text' : '',
      drop === 'blocked' ? 'cursor-not-allowed opacity-60' : '',
    ]"
  >
    <span class="w-9 flex-none text-[11px] font-semibold uppercase text-muted">{{ meal }}</span>

    <template v-if="cell.recipe">
      <button
        type="button"
        data-action="open-slot"
        :aria-label="`${dayName(cell.day)} ${meal.toLowerCase()} : ${cell.recipe.name}. Ouvrir`"
        class="flex min-h-target min-w-0 flex-1 items-center gap-gap text-left"
        @click="emit('open')"
      >
        <Thumb
          :src="cell.recipe.hasPhoto ? photoUrl('recipes', cell.recipe.id) : null"
          :icon="TYPE_ICONS.dish"
        />
        <span class="flex min-w-0 flex-1 flex-col">
          <span data-testid="meal-name" class="font-semibold">{{ cell.recipe.name }}</span>
          <span class="text-[11px] text-muted">{{ criteria }}</span>
        </span>
      </button>
      <span
        v-if="cell.part"
        data-testid="pair"
        class="flex-none rounded-base border border-brand-text px-gap-s text-[11px] font-semibold text-brand-text"
      >
        {{ cell.part }}/2
      </span>
      <button
        type="button"
        data-testid="handle"
        :aria-label="`Déplacer ${cell.recipe.name}`"
        class="flex size-target flex-none cursor-grab touch-none select-none items-center justify-center rounded-base text-muted md:self-end"
        @pointerdown="emit('grab', $event)"
      >
        <GripVertical :size="16" aria-hidden="true" />
      </button>
    </template>

    <button
      v-else-if="!proposed"
      type="button"
      role="switch"
      :aria-checked="cell.active"
      :aria-label="`${dayName(cell.day)} ${meal.toLowerCase()} à la maison`"
      class="flex min-h-target flex-1 items-center justify-between gap-gap text-left"
      @click="emit('toggle', !cell.active)"
    >
      <span :class="cell.active ? '' : 'text-muted'">
        {{ cell.active ? 'À la maison' : 'Pas de repas à la maison' }}
      </span>
      <span
        aria-hidden="true"
        :class="[
          'relative h-5 w-9 flex-none rounded-full border',
          cell.active ? 'border-brand bg-brand' : 'border-border-strong',
        ]"
      >
        <span
          :class="[
            'absolute top-[2px] size-[14px] rounded-full',
            cell.active ? 'right-[2px] bg-brand-ink' : 'left-[2px] bg-border-strong',
          ]"
        />
      </span>
    </button>

    <button
      v-else-if="cell.active"
      type="button"
      data-action="open-slot"
      :aria-label="`${dayName(cell.day)} ${meal.toLowerCase()} : créneau vide. Ouvrir`"
      class="flex min-h-target flex-1 items-center text-left text-muted"
      @click="emit('open')"
    >
      Créneau vide
    </button>

    <span v-else class="flex-1 text-muted">Pas de repas à la maison</span>
  </div>
</template>
