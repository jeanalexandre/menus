<script setup lang="ts">
import { formatQuantity, scaleQuantity } from '@menus/shared';
import { Minus, Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api/client';
import type { components } from '../api/generated/schema';
import { photoUrl } from '../api/photo';
import {
  AISLE_ICONS,
  AISLE_LABELS,
  PROTEIN_LABELS,
  STARCH_LABELS,
  TYPE_ICONS,
  TYPE_LABELS,
  unitLabel,
} from '../recipes/labels';
import Thumb from '../recipes/Thumb.vue';

type Recipe = components['schemas']['RecipeDto'];

const route = useRoute();
const router = useRouter();
const id = Number(route.params.id);

const recipe = ref<Recipe | null>(null);
const failed = ref(false);
// Display only: the saved recipe keeps its own number of servings.
const servings = ref(1);
const confirming = ref(false);
const deleteFailed = ref(false);
// Meals and extras of the current and later weeks that use this recipe.
const menuUses = ref(0);

async function load() {
  failed.value = false;
  try {
    const { data } = await api.GET('/api/recipes/{id}', { params: { path: { id } } });
    if (data) {
      recipe.value = data;
      servings.value = data.servings;
    } else failed.value = true;
  } catch {
    failed.value = true;
  }
}
onMounted(load);

const lines = computed(() =>
  (recipe.value?.lines ?? []).map((line) => {
    const quantity = scaleQuantity(line.quantity, recipe.value!.servings, servings.value);
    return {
      ingredient: line.ingredient,
      amount: `${formatQuantity(quantity)} ${unitLabel(line.unit, Math.round(quantity * 4) / 4)}`,
    };
  }),
);

async function askDelete() {
  confirming.value = true;
  menuUses.value = 0;
  try {
    const { data } = await api.GET('/api/recipes/{id}/menu-uses', { params: { path: { id } } });
    menuUses.value = data?.count ?? 0;
  } catch {
    // The warning is a courtesy: deleting stays possible.
  }
}

async function remove() {
  deleteFailed.value = false;
  try {
    const { error } = await api.DELETE('/api/recipes/{id}', { params: { path: { id } } });
    if (error) throw new Error('delete failed');
    await router.push('/livre');
  } catch {
    deleteFailed.value = true;
  }
}
</script>

<template>
  <section class="flex flex-col gap-gap p-pad">
    <div v-if="failed" role="alert" class="flex flex-col items-start gap-gap text-danger">
      <p>La recette n’a pas pu être chargée.</p>
      <button
        type="button"
        class="min-h-target rounded-base border border-border-strong px-pad font-semibold text-ink"
        @click="load"
      >
        Réessayer
      </button>
    </div>

    <template v-else-if="recipe">
      <Thumb
        large
        :src="recipe.hasPhoto ? photoUrl('recipes', recipe.id, 'large') : null"
        :icon="TYPE_ICONS[recipe.type]"
      />
      <div class="flex items-start justify-between gap-gap">
        <div>
          <h1 class="text-[20px] font-bold">{{ recipe.name }}</h1>
          <p class="text-[11px] text-muted">
            {{ TYPE_LABELS[recipe.type] }}
            <template v-if="recipe.protein"> · {{ PROTEIN_LABELS[recipe.protein] }}</template>
            <template v-if="recipe.starch"> · {{ STARCH_LABELS[recipe.starch] }}</template>
            <template v-if="recipe.quick"> · rapide</template>
            <template v-if="recipe.freezable"> · peut être congelé</template>
          </p>
        </div>
        <div class="flex gap-gap-s">
          <RouterLink
            :to="`/livre/${recipe.id}/modifier`"
            class="flex min-h-target items-center gap-gap-s rounded-base border border-border-strong px-pad font-semibold"
          >
            <Pencil :size="16" aria-hidden="true" />
            Modifier
          </RouterLink>
          <button
            type="button"
            data-action="delete"
            class="flex min-h-target items-center gap-gap-s rounded-base border border-border-strong px-pad font-semibold"
            @click="askDelete"
          >
            <Trash2 :size="16" aria-hidden="true" />
            Supprimer
          </button>
        </div>
      </div>

      <div
        v-if="confirming"
        role="alertdialog"
        aria-label="Confirmer la suppression"
        class="flex flex-col gap-gap rounded-base border border-border-strong bg-surface-raised p-pad"
      >
        <p class="font-semibold">Supprimer cette recette ?</p>
        <p class="text-muted">La recette « {{ recipe.name }} » sera supprimée définitivement.</p>
        <p v-if="menuUses > 0" data-testid="menu-warning" class="font-semibold text-warning">
          Elle est prévue {{ menuUses }} fois au menu de la semaine en cours ou d’une semaine à
          venir : ses créneaux seront vidés.
        </p>
        <p v-if="deleteFailed" role="alert" class="text-danger">
          La suppression a échoué. Réessayez.
        </p>
        <div class="flex gap-gap">
          <button
            type="button"
            data-action="confirm-delete"
            class="min-h-target rounded-base bg-brand px-pad font-semibold text-brand-ink"
            @click="remove"
          >
            Supprimer
          </button>
          <button
            type="button"
            data-action="cancel-delete"
            class="min-h-target rounded-base border border-border-strong px-pad font-semibold"
            @click="confirming = false"
          >
            Annuler
          </button>
        </div>
      </div>

      <div class="flex items-center gap-gap" data-testid="servings">
        <button
          type="button"
          aria-label="Une part de moins"
          :disabled="servings <= 1"
          class="flex size-target items-center justify-center rounded-base border border-border-strong disabled:opacity-40"
          @click="servings--"
        >
          <Minus :size="16" aria-hidden="true" />
        </button>
        <span class="min-w-[8ch] text-center font-semibold" aria-live="polite">
          {{ servings }} {{ servings > 1 ? 'parts' : 'part' }}
        </span>
        <button
          type="button"
          aria-label="Une part de plus"
          class="flex size-target items-center justify-center rounded-base border border-border-strong"
          @click="servings++"
        >
          <Plus :size="16" aria-hidden="true" />
        </button>
      </div>

      <ul class="flex flex-col gap-gap-s">
        <li
          v-for="line in lines"
          :key="line.ingredient.id"
          data-testid="line"
          class="flex min-h-target items-center gap-gap rounded-base border border-border bg-surface-raised p-gap"
        >
          <Thumb
            :src="line.ingredient.hasPhoto ? photoUrl('ingredients', line.ingredient.id) : null"
            :icon="AISLE_ICONS[line.ingredient.aisle]"
          />
          <span class="flex-1">
            {{ line.ingredient.name }}
            <span class="sr-only">, {{ AISLE_LABELS[line.ingredient.aisle] }}</span>
          </span>
          <span data-testid="amount" class="font-semibold">{{ line.amount }}</span>
        </li>
      </ul>

      <h2 class="text-[11px] font-semibold uppercase text-muted">Préparation</h2>
      <p class="whitespace-pre-line">{{ recipe.instructions }}</p>
    </template>
  </section>
</template>
