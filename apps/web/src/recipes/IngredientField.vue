<script setup lang="ts">
import { AISLES, normalizeName, type Aisle } from '@menus/shared';
import { ref, watch } from 'vue';
import { api } from '../api/client';
import type { components } from '../api/generated/schema';
import { uploadPhoto, validatePhoto } from '../api/photo';
import { AISLE_LABELS } from './labels';

type Ingredient = components['schemas']['IngredientDto'];

const props = defineProps<{
  modelValue: Ingredient | null;
  label: string;
  error?: string;
  errorKey?: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: Ingredient | null] }>();

const text = ref(props.modelValue?.name ?? '');
const suggestions = ref<Ingredient[]>([]);
const creating = ref(false);
const newName = ref('');
const aisle = ref<Aisle>('grocery');
const photo = ref<File | null>(null);
const photoError = ref<string | null>(null);
const taken = ref<Ingredient | null>(null);
const failure = ref<string | null>(null);
const pending = ref(false);

watch(
  () => props.modelValue,
  (value) => {
    if (value) text.value = value.name;
  },
);

async function onInput() {
  if (props.modelValue) emit('update:modelValue', null);
  creating.value = false;
  const q = text.value.trim();
  if (!q) {
    suggestions.value = [];
    return;
  }
  try {
    const { data } = await api.GET('/api/ingredients', { params: { query: { q } } });
    suggestions.value = data ?? [];
  } catch {
    suggestions.value = [];
  }
}

function choose(ingredient: Ingredient) {
  text.value = ingredient.name;
  suggestions.value = [];
  creating.value = false;
  taken.value = null;
  emit('update:modelValue', ingredient);
}

const canCreate = () =>
  !props.modelValue &&
  text.value.trim() !== '' &&
  !suggestions.value.some((s) => normalizeName(s.name) === normalizeName(text.value));

function startCreating() {
  newName.value = text.value.trim();
  taken.value = null;
  failure.value = null;
  photo.value = null;
  photoError.value = null;
  creating.value = true;
}

function onPhoto(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null;
  photoError.value = file ? validatePhoto(file) : null;
  photo.value = file && !photoError.value ? file : null;
}

async function create() {
  pending.value = true;
  taken.value = null;
  failure.value = null;
  try {
    const { data, error, response } = await api.POST('/api/ingredients', {
      body: { name: newName.value, aisle: aisle.value },
    });
    // The 409 problem carries the ingredient that already exists (not in the generated types).
    const problem = error as unknown as { existing?: Ingredient } | undefined;
    if (data) {
      if (photo.value) photoError.value = await uploadPhoto('ingredients', data.id, photo.value);
      creating.value = false;
      choose(data);
    } else if (response.status === 409 && problem?.existing) {
      taken.value = problem.existing;
    } else {
      failure.value = 'L’ingrédient n’a pas été créé. Réessayez.';
    }
  } catch {
    failure.value = 'Le serveur ne répond pas. Réessayez.';
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="relative flex min-w-0 flex-col gap-gap-s">
    <input
      v-model="text"
      role="combobox"
      type="text"
      autocomplete="off"
      :aria-label="label"
      :aria-expanded="suggestions.length > 0"
      :aria-invalid="error ? true : undefined"
      placeholder="Ingrédient"
      class="min-h-target rounded-base border border-border-strong bg-surface-raised px-pad text-ink"
      @input="onInput"
    />
    <p v-if="error" role="alert" :data-error="errorKey" class="text-danger">{{ error }}</p>

    <ul
      v-if="suggestions.length"
      role="listbox"
      class="flex flex-col rounded-base border border-border-strong bg-surface-raised"
    >
      <li v-for="s in suggestions" :key="s.id" role="presentation">
        <button
          type="button"
          role="option"
          :aria-selected="false"
          class="flex min-h-target w-full items-center justify-between px-pad text-left"
          @click="choose(s)"
        >
          {{ s.name }}
          <span class="text-[11px] text-muted">{{ AISLE_LABELS[s.aisle] }}</span>
        </button>
      </li>
    </ul>

    <button
      v-if="canCreate() && !creating"
      type="button"
      data-action="new-ingredient"
      class="min-h-target rounded-base border border-border-strong px-pad text-left font-semibold"
      @click="startCreating"
    >
      Créer l’ingrédient « {{ text.trim() }} »
    </button>

    <div
      v-if="creating"
      class="flex flex-col gap-gap rounded-base border border-border-strong bg-surface-raised p-pad"
    >
      <label class="flex flex-col gap-gap-s text-[11px] font-semibold uppercase text-muted">
        Nom
        <input
          v-model="newName"
          name="new-name"
          type="text"
          class="min-h-target rounded-base border border-border-strong bg-surface px-pad text-[14px] font-normal normal-case text-ink"
        />
      </label>
      <label class="flex flex-col gap-gap-s text-[11px] font-semibold uppercase text-muted">
        Rayon
        <select
          v-model="aisle"
          name="aisle"
          class="min-h-target rounded-base border border-border-strong bg-surface px-pad text-[14px] font-normal normal-case text-ink"
        >
          <option v-for="a in AISLES" :key="a" :value="a">{{ AISLE_LABELS[a] }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-gap-s text-[11px] font-semibold uppercase text-muted">
        Photo (facultative)
        <input
          type="file"
          accept="image/*"
          class="text-[14px] font-normal normal-case text-ink"
          @change="onPhoto"
        />
      </label>
      <p v-if="photoError" data-error="photo" class="text-danger">{{ photoError }}</p>

      <div v-if="taken" role="alert" class="flex flex-col items-start gap-gap text-danger">
        <p>L’ingrédient « {{ taken.name }} » existe déjà. Utilisez-le plutôt.</p>
        <button
          type="button"
          data-action="use-existing"
          class="min-h-target rounded-base border border-border-strong px-pad font-semibold text-ink"
          @click="choose(taken)"
        >
          Utiliser « {{ taken.name }} »
        </button>
      </div>
      <p v-if="failure" role="alert" class="text-danger">{{ failure }}</p>

      <div class="flex gap-gap">
        <button
          type="button"
          data-action="create-ingredient"
          :disabled="pending"
          class="min-h-target rounded-base bg-brand px-pad font-semibold text-brand-ink disabled:opacity-60"
          @click="create"
        >
          Créer l’ingrédient
        </button>
        <button
          type="button"
          class="min-h-target rounded-base border border-border-strong px-pad font-semibold"
          @click="creating = false"
        >
          Annuler
        </button>
      </div>
    </div>
    <p v-else-if="photoError" data-error="photo" class="text-danger">{{ photoError }}</p>
  </div>
</template>
