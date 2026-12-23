<script setup lang="ts">
import { GripVertical, Minus, Plus } from 'lucide-vue-next';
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
  replace: [];
  empty: [];
  servings: [servings: number];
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
  ]
    .filter(Boolean)
    .join(' · ');
});
const servings = computed(
  () => `${props.cell.servings} ${props.cell.servings === 1 ? 'part' : 'parts'}`,
);
const where = computed(() => `${dayName(props.cell.day)} ${meal.value.toLowerCase()}`);
const action =
  'flex min-h-target items-center justify-center rounded-base border border-border-strong px-gap text-[11px] font-semibold disabled:opacity-40';
</script>

<template>
  <div
    data-testid="slot"
    :data-day="cell.day"
    :data-meal="cell.meal"
    :data-dragging="dragging ? '' : undefined"
    :data-drop="drop ?? undefined"
    :class="[
      'relative flex min-h-[52px] items-center gap-gap rounded-base border p-gap-s md:min-h-[104px] md:flex-col md:items-stretch md:gap-gap-s',
      cell.recipe ? 'border-border bg-surface-raised' : 'border-dashed border-border-strong',
      dragging ? 'opacity-60' : '',
      drop === 'ok' ? 'border-2 border-brand-text' : '',
      drop === 'blocked' ? 'cursor-not-allowed opacity-60' : '',
    ]"
  >
    <span class="w-9 flex-none text-[11px] font-semibold uppercase text-muted md:hidden">{{
      meal
    }}</span>

    <template v-if="cell.recipe">
      <button
        type="button"
        data-action="open-slot"
        :aria-label="`${dayName(cell.day)} ${meal.toLowerCase()} : ${cell.recipe.name}. Ouvrir`"
        class="flex min-h-target min-w-0 flex-1 items-center gap-gap text-left md:flex-none md:flex-col md:items-stretch md:gap-gap-s"
        @click="emit('open')"
      >
        <Thumb
          class="md:hidden"
          :src="cell.recipe.hasPhoto ? photoUrl('recipes', cell.recipe.id) : null"
          :icon="TYPE_ICONS.dish"
        />
        <span data-testid="slot-photo" class="hidden md:block">
          <Thumb
            large
            :src="cell.recipe.hasPhoto ? photoUrl('recipes', cell.recipe.id) : null"
            :icon="TYPE_ICONS.dish"
          />
        </span>
        <span class="flex min-w-0 flex-1 flex-col md:flex-none">
          <span data-testid="meal-name" class="break-words font-semibold">{{
            cell.recipe.name
          }}</span>
          <span data-testid="slot-criteria" class="text-[11px] text-muted">
            {{ criteria }}<span class="md:hidden">{{ criteria ? ' · ' : '' }}{{ servings }}</span>
          </span>
        </span>
      </button>
      <span
        v-if="cell.part"
        data-testid="pair"
        class="flex-none rounded-base border border-brand-text px-gap-s text-[11px] font-semibold text-brand-text md:absolute md:left-gap-s md:top-gap-s md:bg-surface-raised"
      >
        {{ cell.part }}/2
      </span>
      <div
        data-testid="slot-actions"
        class="hidden flex-wrap items-center gap-gap-s md:mt-auto md:flex"
      >
        <button
          type="button"
          data-action="cell-replace"
          :aria-label="`Remplacer le repas de ${where}`"
          :class="action"
          @click="emit('replace')"
        >
          Remplacer
        </button>
        <button
          type="button"
          data-action="cell-empty"
          :aria-label="`Vider le repas de ${where}`"
          :class="action"
          @click="emit('empty')"
        >
          Vider
        </button>
        <span class="flex items-center gap-gap-s">
          <button
            type="button"
            :aria-label="`Moins de parts, ${where}`"
            :disabled="(cell.servings ?? 1) <= 1"
            :class="action"
            @click="emit('servings', (cell.servings ?? 1) - 1)"
          >
            <Minus :size="12" aria-hidden="true" />
          </button>
          <span data-testid="slot-servings" class="text-[11px]">{{ servings }}</span>
          <button
            type="button"
            :aria-label="`Plus de parts, ${where}`"
            :class="action"
            @click="emit('servings', (cell.servings ?? 1) + 1)"
          >
            <Plus :size="12" aria-hidden="true" />
          </button>
        </span>
      </div>
      <button
        type="button"
        data-testid="handle"
        :aria-label="`Déplacer ${cell.recipe.name}`"
        class="flex size-target flex-none cursor-grab touch-none select-none items-center justify-center rounded-base text-muted md:absolute md:right-gap-s md:top-gap-s md:bg-surface-raised"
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
      class="flex min-h-target flex-1 items-center justify-between gap-gap text-left md:justify-center md:text-center"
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
      class="flex min-h-target flex-1 items-center text-left text-muted md:justify-center md:text-center"
      @click="emit('open')"
    >
      Créneau vide
    </button>

    <span v-else class="flex flex-1 items-center text-muted md:justify-center md:text-center"
      >Pas de repas à la maison</span
    >
  </div>
</template>
