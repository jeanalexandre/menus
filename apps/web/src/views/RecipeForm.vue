<script setup lang="ts">
import {
  PROTEINS,
  RECIPE_TYPES,
  STARCHES,
  UNITS,
  validateRecipeDraft,
  type Protein,
  type RecipeDraft,
  type RecipeType,
  type Starch,
} from '@menus/shared';
import { Plus, Trash2 } from 'lucide-vue-next';
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { unsavedInput } from '../router/reload';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api/client';
import type { components } from '../api/generated/schema';
import { uploadPhoto, validatePhoto } from '../api/photo';
import IngredientField from '../recipes/IngredientField.vue';
import { PROTEIN_LABELS, STARCH_LABELS, TYPE_LABELS, unitLabel } from '../recipes/labels';

type Ingredient = components['schemas']['IngredientDto'];

interface Line {
  ingredient: Ingredient | null;
  quantity: string;
  unit: string;
}

const route = useRoute();
const router = useRouter();
// Set when editing, and after a first save whose photo failed: the next save updates.
const recipeId = ref<number | null>(route.params.id ? Number(route.params.id) : null);

const form = reactive({
  name: '',
  type: 'dish' as RecipeType,
  quick: false,
  freezable: false,
  servings: '4',
  instructions: '',
  protein: '' as Protein | '',
  starch: '' as Starch | '',
});
const lines = ref<Line[]>([{ ingredient: null, quantity: '', unit: '' }]);
const photo = ref<File | null>(null);
const errors = ref<Record<string, string>>({});
const pending = ref(false);
const loadFailed = ref(false);

// Any edit marks the form as holding unsaved input, so an update never reloads the page over it.
onBeforeUnmount(() => {
  unsavedInput.value = false;
});

onMounted(async () => {
  if (recipeId.value === null) return;
  try {
    const { data } = await api.GET('/api/recipes/{id}', {
      params: { path: { id: recipeId.value } },
    });
    if (!data) throw new Error('load failed');
    Object.assign(form, {
      name: data.name,
      type: data.type,
      quick: data.quick,
      freezable: data.freezable,
      servings: String(data.servings),
      instructions: data.instructions,
      protein: data.protein ?? '',
      starch: data.starch ?? '',
    });
    lines.value = data.lines.map((l) => ({
      ingredient: l.ingredient,
      quantity: String(l.quantity).replace('.', ','),
      unit: l.unit,
    }));
  } catch {
    loadFailed.value = true;
  }
});

const toNumber = (text: string): number | null => {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() === '' || Number.isNaN(value) ? null : value;
};

function draft(): RecipeDraft {
  return {
    name: form.name,
    type: form.type,
    quick: form.quick,
    freezable: form.freezable,
    servings: toNumber(form.servings) ?? 0,
    instructions: form.instructions,
    protein: form.protein || null,
    starch: form.starch || null,
    lines: lines.value.map((l) => ({
      ingredientId: l.ingredient?.id ?? null,
      quantity: toNumber(l.quantity),
      unit: l.unit || null,
    })),
  };
}

function onPhoto(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null;
  const message = file ? validatePhoto(file) : null;
  photo.value = file && !message ? file : null;
  if (message) errors.value = { ...errors.value, photo: message };
  else {
    errors.value = Object.fromEntries(
      Object.entries(errors.value).filter(([key]) => key !== 'photo'),
    );
  }
}

async function submit() {
  const found = validateRecipeDraft(draft());
  errors.value = found;
  if (Object.keys(found).length > 0) return;

  pending.value = true;
  try {
    const body = draft() as unknown as components['schemas']['RecipeInputDto'];
    const { data } =
      recipeId.value === null
        ? await api.POST('/api/recipes', { body })
        : await api.PUT('/api/recipes/{id}', { params: { path: { id: recipeId.value } }, body });
    if (!data) throw new Error('save failed');
    recipeId.value = data.id;
    if (photo.value) {
      const message = await uploadPhoto('recipes', data.id, photo.value);
      if (message) {
        errors.value = { photo: message };
        photo.value = null;
        return;
      }
    }
    await router.push(`/livre/${data.id}`);
  } catch {
    errors.value = { form: 'La recette n’a pas été enregistrée. Réessayez.' };
  } finally {
    pending.value = false;
  }
}

const field =
  'min-h-target rounded-base border border-border-strong bg-surface-raised px-pad text-[14px] font-normal normal-case text-ink';
const label = 'flex flex-col gap-gap-s text-[11px] font-semibold uppercase text-muted';
</script>

<template>
  <section class="p-pad">
    <h1 class="text-[20px] font-bold">
      {{ route.params.id ? 'Modifier la recette' : 'Nouvelle recette' }}
    </h1>
    <p v-if="loadFailed" role="alert" class="mt-gap text-danger">
      La recette n’a pas pu être chargée. Revenez au livre et réessayez.
    </p>
    <form
      v-else
      class="mt-gap flex flex-col gap-pad"
      novalidate
      @input="unsavedInput = true"
      @change="unsavedInput = true"
      @submit.prevent="submit"
    >
      <label :class="label">
        Nom
        <input v-model="form.name" name="name" type="text" :class="field" />
        <span
          v-if="errors.name"
          role="alert"
          data-error="name"
          class="text-[14px] normal-case text-danger"
          >{{ errors.name }}</span
        >
      </label>

      <label :class="label">
        Type
        <select v-model="form.type" name="type" :class="field">
          <option v-for="t in RECIPE_TYPES" :key="t" :value="t">{{ TYPE_LABELS[t] }}</option>
        </select>
      </label>

      <div class="flex flex-wrap gap-pad">
        <label class="flex min-h-target items-center gap-gap">
          <input v-model="form.quick" name="quick" type="checkbox" class="size-5" />
          Rapide
        </label>
        <label class="flex min-h-target items-center gap-gap">
          <input v-model="form.freezable" name="freezable" type="checkbox" class="size-5" />
          Peut être congelé
        </label>
      </div>

      <label :class="label">
        Nombre de parts
        <input
          v-model="form.servings"
          name="servings"
          type="text"
          inputmode="numeric"
          :class="field"
        />
        <span
          v-if="errors.servings"
          role="alert"
          data-error="servings"
          class="text-[14px] normal-case text-danger"
          >{{ errors.servings }}</span
        >
      </label>

      <template v-if="form.type === 'dish'">
        <label :class="label">
          Protéine principale
          <select v-model="form.protein" name="protein" :class="field">
            <option value="">Choisir</option>
            <option v-for="p in PROTEINS" :key="p" :value="p">{{ PROTEIN_LABELS[p] }}</option>
          </select>
          <span
            v-if="errors.protein"
            role="alert"
            data-error="protein"
            class="text-[14px] normal-case text-danger"
            >{{ errors.protein }}</span
          >
        </label>
        <label :class="label">
          Féculent principal
          <select v-model="form.starch" name="starch" :class="field">
            <option value="">Choisir</option>
            <option v-for="s in STARCHES" :key="s" :value="s">{{ STARCH_LABELS[s] }}</option>
          </select>
          <span
            v-if="errors.starch"
            role="alert"
            data-error="starch"
            class="text-[14px] normal-case text-danger"
            >{{ errors.starch }}</span
          >
        </label>
      </template>

      <fieldset class="flex flex-col gap-gap">
        <legend class="text-[11px] font-semibold uppercase text-muted">Ingrédients</legend>
        <p v-if="errors.lines" role="alert" data-error="lines" class="text-danger">
          {{ errors.lines }}
        </p>
        <div
          v-for="(line, i) in lines"
          :key="i"
          class="flex flex-col gap-gap rounded-base border border-border bg-surface-raised p-gap"
        >
          <IngredientField
            v-model="line.ingredient"
            :label="`Ingrédient ${i + 1}`"
            :error="errors[`lines.${i}.ingredient`]"
            :error-key="`lines.${i}.ingredient`"
          />
          <div class="flex flex-wrap items-start gap-gap">
            <div class="flex flex-col gap-gap-s">
              <input
                v-model="line.quantity"
                :name="`quantity-${i}`"
                type="text"
                inputmode="decimal"
                :aria-label="`Quantité ${i + 1}`"
                placeholder="Quantité"
                :class="[field, 'w-28']"
              />
              <span
                v-if="errors[`lines.${i}.quantity`]"
                role="alert"
                :data-error="`lines.${i}.quantity`"
                class="text-danger"
                >{{ errors[`lines.${i}.quantity`] }}</span
              >
            </div>
            <div class="flex flex-col gap-gap-s">
              <select
                v-model="line.unit"
                :name="`unit-${i}`"
                :aria-label="`Unité ${i + 1}`"
                :class="field"
              >
                <option value="">Unité</option>
                <option v-for="u in UNITS" :key="u" :value="u">{{ unitLabel(u) }}</option>
              </select>
              <span
                v-if="errors[`lines.${i}.unit`]"
                role="alert"
                :data-error="`lines.${i}.unit`"
                class="text-danger"
                >{{ errors[`lines.${i}.unit`] }}</span
              >
            </div>
            <button
              type="button"
              :data-action="`remove-line-${i}`"
              :aria-label="`Retirer l’ingrédient ${i + 1}`"
              class="flex size-target items-center justify-center rounded-base border border-border-strong"
              @click="lines.splice(i, 1)"
            >
              <Trash2 :size="16" aria-hidden="true" />
            </button>
          </div>
        </div>
        <button
          type="button"
          data-action="add-line"
          class="flex min-h-target items-center gap-gap-s self-start rounded-base border border-border-strong px-pad font-semibold"
          @click="lines.push({ ingredient: null, quantity: '', unit: '' })"
        >
          <Plus :size="16" aria-hidden="true" />
          Ajouter un ingrédient
        </button>
      </fieldset>

      <label :class="label">
        Préparation
        <textarea
          v-model="form.instructions"
          name="instructions"
          rows="6"
          :class="[field, 'py-gap']"
        />
      </label>

      <label :class="label">
        Photo (facultative)
        <input
          name="photo"
          type="file"
          accept="image/*"
          class="text-[14px] font-normal normal-case text-ink"
          @change="onPhoto"
        />
        <span
          v-if="errors.photo"
          role="alert"
          data-error="photo"
          class="text-[14px] normal-case text-danger"
          >{{ errors.photo }}</span
        >
      </label>

      <p v-if="errors.form" role="alert" data-error="form" class="text-danger">{{ errors.form }}</p>
      <div class="flex gap-gap">
        <button
          type="submit"
          :disabled="pending"
          class="min-h-target rounded-base bg-brand px-pad font-semibold text-brand-ink disabled:opacity-60"
        >
          Enregistrer
        </button>
        <RouterLink
          :to="recipeId ? `/livre/${recipeId}` : '/livre'"
          class="flex min-h-target items-center rounded-base border border-border-strong px-pad font-semibold"
        >
          Annuler
        </RouterLink>
      </div>
    </form>
  </section>
</template>
