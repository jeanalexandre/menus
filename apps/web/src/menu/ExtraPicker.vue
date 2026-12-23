<script setup lang="ts">
import type { RecipeType } from '@menus/shared';
import { onMounted, ref } from 'vue';
import { api } from '../api/client';
import type { components } from '../api/generated/schema';
import { TYPE_LABELS } from '../recipes/labels';

type Summary = components['schemas']['RecipeSummaryDto'];

const EXTRA_TYPES: RecipeType[] = ['pastry', 'appetizer', 'other'];

const emit = defineEmits<{ pick: [recipeId: number]; close: [] }>();

const recipes = ref<Summary[] | null>(null);
const type = ref<RecipeType | ''>('');
const failed = ref(false);

async function load() {
  failed.value = false;
  try {
    const { data } = await api.GET('/api/recipes', { params: { query: {} } });
    if (data) recipes.value = data.filter((r) => EXTRA_TYPES.includes(r.type));
    else failed.value = true;
  } catch {
    failed.value = true;
  }
}
onMounted(load);

const shown = () => (recipes.value ?? []).filter((r) => !type.value || r.type === type.value);
</script>

<template>
  <div
    role="dialog"
    aria-label="Ajouter hors menu"
    class="flex flex-col gap-gap rounded-base border border-border-strong bg-surface-raised p-pad"
  >
    <div class="flex items-center justify-between gap-gap">
      <p class="font-semibold">Livre : pâtisserie, apéritif et autres</p>
      <button
        type="button"
        data-action="close-picker"
        class="min-h-target rounded-base border border-border-strong px-pad font-semibold"
        @click="emit('close')"
      >
        Fermer
      </button>
    </div>
    <select
      v-model="type"
      aria-label="Filtrer par type"
      class="min-h-target rounded-base border border-border-strong bg-surface-raised px-pad text-ink"
    >
      <option value="">Pâtisserie, apéritif et autres</option>
      <option v-for="t in EXTRA_TYPES" :key="t" :value="t">{{ TYPE_LABELS[t] }}</option>
    </select>
    <div v-if="failed" role="alert" class="flex flex-col items-start gap-gap text-danger">
      <p>Le livre n’a pas pu être chargé.</p>
      <button
        type="button"
        class="min-h-target rounded-base border border-border-strong px-pad font-semibold text-ink"
        @click="load"
      >
        Réessayer
      </button>
    </div>
    <ul v-else-if="shown().length" class="flex flex-col gap-gap-s">
      <li v-for="recipe in shown()" :key="recipe.id">
        <button
          type="button"
          :data-recipe="recipe.id"
          class="flex min-h-target w-full items-center justify-between gap-gap rounded-base border border-border p-gap text-left"
          @click="emit('pick', recipe.id)"
        >
          <span class="font-semibold">{{ recipe.name }}</span>
          <span class="text-[11px] text-muted">
            {{ TYPE_LABELS[recipe.type] }} · {{ recipe.servings }} parts
          </span>
        </button>
      </li>
    </ul>
    <p v-else-if="recipes" class="text-muted">
      Aucune recette de ce type. Ajoutez-en depuis le livre.
    </p>
  </div>
</template>
