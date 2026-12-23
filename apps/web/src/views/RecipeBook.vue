<script setup lang="ts">
import { RECIPE_TYPES, type RecipeType } from '@menus/shared';
import { Plus } from 'lucide-vue-next';
import { onMounted, ref, watch } from 'vue';
import { api } from '../api/client';
import { photoUrl } from '../api/photo';
import type { components } from '../api/generated/schema';
import { TYPE_ICONS, TYPE_LABELS } from '../recipes/labels';
import Thumb from '../recipes/Thumb.vue';

type Summary = components['schemas']['RecipeSummaryDto'];

const recipes = ref<Summary[] | null>(null);
const query = ref('');
const type = ref<RecipeType | ''>('');
const failed = ref(false);

async function load() {
  failed.value = false;
  try {
    const q = query.value.trim();
    const { data } = await api.GET('/api/recipes', {
      params: { query: { ...(q ? { q } : {}), ...(type.value ? { type: type.value } : {}) } },
    });
    if (data) recipes.value = data;
    else failed.value = true;
  } catch {
    failed.value = true;
  }
}

onMounted(load);
watch([query, type], load);

const filtering = () => query.value.trim() !== '' || type.value !== '';
</script>

<template>
  <section class="flex flex-col gap-gap p-pad">
    <div class="flex items-center justify-between gap-gap">
      <h1 class="text-[20px] font-bold">Livre</h1>
      <RouterLink
        v-if="recipes?.length || filtering()"
        to="/livre/nouvelle"
        class="flex min-h-target items-center gap-gap-s rounded-base bg-brand px-pad font-semibold text-brand-ink"
      >
        <Plus :size="16" aria-hidden="true" />
        Ajouter une recette
      </RouterLink>
    </div>

    <div v-if="recipes?.length || filtering()" class="flex flex-wrap gap-gap">
      <input
        v-model="query"
        type="search"
        aria-label="Rechercher une recette"
        placeholder="Rechercher par nom"
        class="min-h-target min-w-0 flex-1 rounded-base border border-border-strong bg-surface-raised px-pad text-ink"
      />
      <select
        v-model="type"
        name="type"
        aria-label="Filtrer par type"
        class="min-h-target rounded-base border border-border-strong bg-surface-raised px-pad text-ink"
      >
        <option value="">Tous les types</option>
        <option v-for="t in RECIPE_TYPES" :key="t" :value="t">{{ TYPE_LABELS[t] }}</option>
      </select>
    </div>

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

    <ul v-else-if="recipes?.length" class="flex flex-col gap-gap-s">
      <li v-for="recipe in recipes" :key="recipe.id">
        <RouterLink
          :to="`/livre/${recipe.id}`"
          class="flex min-h-target items-center gap-gap rounded-base border border-border bg-surface-raised p-gap"
        >
          <Thumb
            :src="recipe.hasPhoto ? photoUrl('recipes', recipe.id) : null"
            :icon="TYPE_ICONS[recipe.type]"
          />
          <span class="flex min-w-0 flex-col">
            <span class="truncate font-semibold">{{ recipe.name }}</span>
            <span class="text-[11px] text-muted">
              {{ TYPE_LABELS[recipe.type] }} · {{ recipe.servings }} parts
              <template v-if="recipe.quick"> · rapide</template>
              <template v-if="recipe.freezable"> · congelable</template>
            </span>
          </span>
        </RouterLink>
      </li>
    </ul>

    <p v-else-if="recipes && filtering()" class="text-muted">
      Aucune recette ne correspond. Modifiez la recherche ou le type.
    </p>

    <div v-else-if="recipes" class="flex flex-col items-start gap-gap py-pad">
      <p class="text-[20px] font-bold">Ajoutez votre première recette</p>
      <p class="text-muted">Le livre est vide. Saisissez une recette pour le remplir.</p>
      <RouterLink
        to="/livre/nouvelle"
        class="flex min-h-target items-center gap-gap-s rounded-base bg-brand px-pad font-semibold text-brand-ink"
      >
        <Plus :size="16" aria-hidden="true" />
        Ajouter une recette
      </RouterLink>
    </div>
  </section>
</template>
