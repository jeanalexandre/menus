<script setup lang="ts">
import { normalizeName, type RankedCandidate } from '@menus/shared';
import { useEventListener } from '@vueuse/core';
import { computed, ref } from 'vue';
import type { components } from '../api/generated/schema';
import { PROTEIN_LABELS, STARCH_LABELS } from '../recipes/labels';
import { describeViolation } from './describe';

type Summary = components['schemas']['RecipeSummaryDto'];

const props = defineProps<{
  slotLabel: string;
  current: string | null;
  candidates: RankedCandidate<Summary>[];
  busy: boolean;
}>();
const emit = defineEmits<{ pick: [recipeId: number]; close: [] }>();

const query = ref('');
useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape') emit('close');
});

const shown = computed(() => {
  const needle = normalizeName(query.value);
  return props.candidates.filter((c) => normalizeName(c.recipe.name).includes(needle));
});
const groups = computed(() =>
  [
    {
      key: 'ok',
      title: 'Respectent les règles',
      rows: shown.value.filter((c) => c.violations.length === 0),
    },
    {
      key: 'out',
      title: 'Hors règles',
      rows: shown.value.filter((c) => c.violations.length > 0),
    },
  ].filter((group) => group.rows.length > 0),
);

function meta(candidate: RankedCandidate<Summary>): string {
  if (candidate.violations.length > 0)
    return candidate.violations.map(describeViolation).join(' · ');
  const { protein, starch, quick } = candidate.recipe;
  return [protein && PROTEIN_LABELS[protein], starch && STARCH_LABELS[starch], quick && 'rapide']
    .filter(Boolean)
    .join(' · ');
}
</script>

<template>
  <div
    role="dialog"
    aria-label="Choisir dans le livre"
    class="fixed inset-0 z-20 flex flex-col gap-gap overflow-auto bg-surface p-pad"
  >
    <div class="flex items-center justify-between gap-gap">
      <button
        type="button"
        data-action="close-book"
        class="min-h-target rounded-base border border-border-strong px-pad font-semibold"
        @click="emit('close')"
      >
        ‹ Retour
      </button>
      <h2 class="text-[16px] font-bold">Livre</h2>
      <span class="min-w-[6ch]"></span>
    </div>
    <p class="text-muted">
      {{ slotLabel }}<template v-if="current"> · à la place de {{ current }}</template>
    </p>
    <input
      v-model="query"
      type="search"
      aria-label="Rechercher un plat"
      placeholder="Rechercher un plat…"
      class="min-h-target rounded-base border border-border-strong bg-surface-raised px-pad text-ink"
    />
    <section
      v-for="group in groups"
      :key="group.key"
      data-testid="book-group"
      :data-group="group.key"
      class="flex flex-col gap-gap-s"
    >
      <h3 class="text-[11px] font-semibold uppercase text-muted">
        {{ group.title }} · {{ group.rows.length }}
      </h3>
      <ul class="flex flex-col gap-gap-s">
        <li v-for="row in group.rows" :key="row.recipe.id">
          <button
            type="button"
            :data-recipe="row.recipe.id"
            :disabled="busy"
            class="flex min-h-target w-full flex-col items-start rounded-base border border-border p-gap text-left disabled:opacity-40"
            @click="emit('pick', row.recipe.id)"
          >
            <span class="font-semibold">{{ row.recipe.name }}</span>
            <span class="text-[11px] text-muted">{{ meta(row) }}</span>
          </button>
        </li>
      </ul>
    </section>
    <p v-if="groups.length === 0" class="text-muted">
      Aucun plat ne correspond. Modifiez la recherche ou ajoutez une recette au livre.
    </p>
  </div>
</template>
