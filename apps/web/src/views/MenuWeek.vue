<script setup lang="ts">
import { MAX_MIN_PER_WEEK, addWeeks, evaluateMenu, weekStartOf } from '@menus/shared';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';
import { api } from '../api/client';
import type { components } from '../api/generated/schema';
import { dayHeading, describeViolation, weekLabel } from '../menu/describe';
import ExtraPicker from '../menu/ExtraPicker.vue';
import SlotCell from '../menu/SlotCell.vue';

type Week = components['schemas']['MenuWeekDto'];

function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const weekStart = ref(weekStartOf(today()));
const week = ref<Week | null>(null);
const loadFailed = ref(false);
const actionError = ref('');
const busy = ref(false);
const confirming = ref(false);
const picking = ref(false);

// A slow answer for a week left behind must not replace the week on screen.
let loading = 0;
async function load() {
  const asked = ++loading;
  loadFailed.value = false;
  try {
    const { data } = await api.GET('/api/menu-weeks/{weekStart}', {
      params: { path: { weekStart: weekStart.value } },
    });
    if (asked !== loading) return;
    if (data) week.value = data;
    else loadFailed.value = true;
  } catch {
    if (asked === loading) loadFailed.value = true;
  }
}
onMounted(load);

function go(weeks: number) {
  weekStart.value = addWeeks(weekStart.value, weeks);
  actionError.value = '';
  confirming.value = false;
  picking.value = false;
  load();
}

/** Runs an action that answers with the whole week; the answer replaces what is shown. */
async function act(request: () => Promise<{ data?: Week }>, failure: string): Promise<boolean> {
  actionError.value = '';
  busy.value = true;
  try {
    const { data } = await request();
    if (!data) throw new Error('failed');
    week.value = data;
    return true;
  } catch {
    actionError.value = failure;
    return false;
  } finally {
    busy.value = false;
  }
}

const path = () => ({ weekStart: weekStart.value });

function propose() {
  confirming.value = false;
  return act(
    () => api.POST('/api/menu-weeks/{weekStart}/proposal', { params: { path: path() } }),
    'La proposition a échoué. Réessayez.',
  );
}

function setActive(day: number, meal: string, active: boolean) {
  return act(
    () =>
      api.PUT('/api/menu-weeks/{weekStart}/slots/{day}/{meal}', {
        params: { path: { ...path(), day, meal } },
        body: { active },
      }),
    'Le créneau n’a pas pu être modifié. Réessayez.',
  );
}

async function setPreferences(patch: Partial<Week['preferences']>) {
  if (!week.value) return;
  const next = { ...week.value.preferences, ...patch };
  next.minQuick = Math.min(MAX_MIN_PER_WEEK, Math.max(0, next.minQuick));
  next.minFreezable = Math.min(MAX_MIN_PER_WEEK, Math.max(0, next.minFreezable));
  const before = week.value.preferences;
  week.value.preferences = next;
  actionError.value = '';
  try {
    const { data } = await api.PUT('/api/preferences', { body: next });
    if (!data) throw new Error('failed');
  } catch {
    if (week.value) week.value.preferences = before;
    actionError.value = 'Les préférences n’ont pas pu être enregistrées. Réessayez.';
  }
}

async function addExtra(recipeId: number) {
  picking.value = false;
  await act(
    () =>
      api.POST('/api/menu-weeks/{weekStart}/extras', {
        params: { path: path() },
        body: { recipeId },
      }),
    'La recette n’a pas pu être ajoutée. Réessayez.',
  );
}

function removeExtra(id: number) {
  return act(
    () =>
      api.DELETE('/api/menu-weeks/{weekStart}/extras/{id}', {
        params: { path: { ...path(), id } },
      }),
    'La recette n’a pas pu être retirée. Réessayez.',
  );
}

const days = computed(() =>
  Array.from({ length: 7 }, (_, day) => ({
    day,
    heading: dayHeading(weekStart.value, day),
    slots: (week.value?.slots ?? []).filter((s) => s.day === day),
  })),
);

const activeSlots = computed(() => (week.value?.slots ?? []).filter((s) => s.active));
const proposed = computed(() => activeSlots.value.some((s) => s.recipe));
const report = computed(() =>
  week.value
    ? evaluateMenu(
        (week.value.slots ?? []).flatMap((slot, index) =>
          slot.active ? [{ index, recipe: slot.recipe }] : [],
        ),
        week.value.preferences,
      )
    : null,
);
const noDish = computed(() => week.value?.dishCount === 0);

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
</script>

<template>
  <section class="flex flex-col gap-gap p-pad">
    <div class="flex flex-wrap items-center justify-between gap-gap">
      <h1 class="text-[20px] font-bold">Menu</h1>
      <div class="flex items-center gap-gap-s">
        <button
          type="button"
          aria-label="Semaine précédente"
          class="flex size-target items-center justify-center rounded-base border border-border-strong"
          @click="go(-1)"
        >
          <ChevronLeft :size="16" aria-hidden="true" />
        </button>
        <span data-testid="week-label" class="min-w-[16ch] text-center text-muted">
          {{ weekLabel(weekStart) }}
        </span>
        <button
          type="button"
          aria-label="Semaine suivante"
          class="flex size-target items-center justify-center rounded-base border border-border-strong"
          @click="go(1)"
        >
          <ChevronRight :size="16" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div v-if="loadFailed" role="alert" class="flex flex-col items-start gap-gap text-danger">
      <p>Le menu n’a pas pu être chargé.</p>
      <button
        type="button"
        class="min-h-target rounded-base border border-border-strong px-pad font-semibold text-ink"
        @click="load"
      >
        Réessayer
      </button>
    </div>

    <template v-else-if="week && report">
      <div
        data-testid="rules"
        :class="[
          'rounded-base p-gap font-semibold',
          !proposed
            ? 'border border-border bg-surface-raised'
            : report.violations.length === 0
              ? 'bg-success-surface text-success'
              : 'bg-warning-surface text-warning',
        ]"
      >
        <template v-if="noDish && !proposed">
          Le livre ne contient aucun plat. Ajoutez des recettes pour obtenir un menu.
        </template>
        <template v-else-if="!proposed">
          {{ activeSlots.length }} créneaux actifs sur 14 · {{ Math.ceil(activeSlots.length / 2) }}
          plats à proposer
        </template>
        <template v-else-if="report.violations.length === 0">
          Règles respectées · {{ plural(report.plats, 'plat', 'plats') }} ·
          {{ plural(report.quick, 'rapide', 'rapides') }} ·
          {{ plural(report.freezable, 'congelable', 'congelables') }}
        </template>
        <template v-else>
          {{ plural(report.violations.length, 'règle non tenue', 'règles non tenues') }}
          <ul class="font-normal">
            <li v-for="(violation, i) in report.violations" :key="i">
              {{ describeViolation(violation) }}
            </li>
          </ul>
        </template>
      </div>

      <div v-if="noDish" class="flex flex-col items-start gap-gap">
        <p class="text-muted">Le livre est vide de plats : aucun créneau ne peut être rempli.</p>
        <RouterLink
          to="/livre/nouvelle"
          class="flex min-h-target items-center gap-gap-s rounded-base bg-brand px-pad font-semibold text-brand-ink"
        >
          <Plus :size="16" aria-hidden="true" />
          Ajouter une recette
        </RouterLink>
      </div>

      <div class="flex flex-col gap-gap-s rounded-base border border-border p-gap">
        <h2 class="text-[11px] font-semibold uppercase text-muted">Préférences du foyer</h2>
        <div
          v-for="pref in [
            { key: 'minQuick', label: 'Plats rapides, au moins', id: 'min-quick', noun: 'rapides' },
            {
              key: 'minFreezable',
              label: 'Plats congelables, au moins',
              id: 'min-freezable',
              noun: 'congelables',
            },
          ] as const"
          :key="pref.key"
          class="flex items-center justify-between gap-gap"
        >
          <span>{{ pref.label }}</span>
          <span class="flex items-center gap-gap-s">
            <button
              type="button"
              :aria-label="`Moins de plats ${pref.noun}`"
              :disabled="week.preferences[pref.key] <= 0"
              class="flex size-target items-center justify-center rounded-base border border-border-strong disabled:opacity-40"
              @click="setPreferences({ [pref.key]: week.preferences[pref.key] - 1 })"
            >
              <Minus :size="16" aria-hidden="true" />
            </button>
            <span :data-testid="pref.id" class="min-w-[3ch] text-center font-semibold">
              {{ week.preferences[pref.key] }}
            </span>
            <button
              type="button"
              :aria-label="`Plus de plats ${pref.noun}`"
              :disabled="week.preferences[pref.key] >= MAX_MIN_PER_WEEK"
              class="flex size-target items-center justify-center rounded-base border border-border-strong disabled:opacity-40"
              @click="setPreferences({ [pref.key]: week.preferences[pref.key] + 1 })"
            >
              <Plus :size="16" aria-hidden="true" />
            </button>
          </span>
        </div>
      </div>

      <div data-testid="days" class="flex flex-col gap-gap md:grid md:grid-cols-7 md:items-start">
        <section
          v-for="day in days"
          :key="day.day"
          data-testid="day"
          class="flex min-w-0 flex-col gap-gap-s"
        >
          <h3 class="text-[11px] font-semibold uppercase text-muted">{{ day.heading }}</h3>
          <SlotCell
            v-for="slot in day.slots"
            :key="slot.meal"
            :cell="slot"
            :proposed="proposed"
            @toggle="setActive(slot.day, slot.meal, $event)"
          />
        </section>
      </div>

      <p v-if="actionError" role="alert" class="text-danger">{{ actionError }}</p>

      <div
        v-if="confirming"
        role="alertdialog"
        aria-label="Confirmer"
        class="flex flex-col gap-gap rounded-base border border-border-strong bg-surface-raised p-pad"
      >
        <p class="font-semibold">Remplacer le menu de la semaine ?</p>
        <p class="text-muted">Le menu actuel sera remplacé par une nouvelle proposition.</p>
        <div class="flex gap-gap">
          <button
            type="button"
            data-action="confirm-repropose"
            class="min-h-target rounded-base bg-brand px-pad font-semibold text-brand-ink"
            @click="propose"
          >
            Reproposer
          </button>
          <button
            type="button"
            data-action="cancel-repropose"
            class="min-h-target rounded-base border border-border-strong px-pad font-semibold"
            @click="confirming = false"
          >
            Annuler
          </button>
        </div>
      </div>

      <div v-if="!noDish" class="flex gap-gap">
        <button
          v-if="!proposed"
          type="button"
          data-action="propose"
          :disabled="busy || activeSlots.length === 0"
          class="min-h-target flex-1 rounded-base bg-brand px-pad font-semibold text-brand-ink disabled:opacity-40"
          @click="propose"
        >
          {{ busy ? 'Proposition en cours…' : 'Proposer un menu' }}
        </button>
        <button
          v-else
          type="button"
          data-action="repropose"
          :disabled="busy"
          class="min-h-target flex-1 rounded-base border border-border-strong px-pad font-semibold disabled:opacity-40"
          @click="confirming = true"
        >
          {{ busy ? 'Proposition en cours…' : 'Reproposer tout' }}
        </button>
      </div>

      <div data-testid="extras" class="flex flex-col gap-gap-s">
        <h2 class="text-[11px] font-semibold uppercase text-muted">Hors menu</h2>
        <ul class="flex flex-wrap items-center gap-gap-s">
          <li
            v-for="extra in week.extras"
            :key="extra.id"
            class="flex items-center gap-gap-s rounded-full border border-border-strong pl-pad"
          >
            <span>{{ extra.recipe.name }} · {{ extra.servings }} parts</span>
            <button
              type="button"
              :aria-label="`Retirer ${extra.recipe.name}`"
              class="flex size-target items-center justify-center"
              @click="removeExtra(extra.id)"
            >
              <X :size="16" aria-hidden="true" />
            </button>
          </li>
          <li>
            <button
              type="button"
              data-action="add-extra"
              class="min-h-target rounded-full border border-border-strong px-pad font-semibold text-brand-text"
              @click="picking = true"
            >
              + Ajouter
            </button>
          </li>
        </ul>
        <ExtraPicker v-if="picking" @pick="addExtra" @close="picking = false" />
      </div>
    </template>
  </section>
</template>
