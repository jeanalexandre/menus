<script setup lang="ts">
import {
  MAX_MIN_PER_WEEK,
  PLAT_SERVINGS,
  addWeeks,
  assignParts,
  evaluateMenu,
  rankCandidates,
  slotIndex,
  weekStartOf,
  type Meal,
} from '@menus/shared';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';
import { api } from '../api/client';
import type { components } from '../api/generated/schema';
import { dayHeading, dayName, describeViolation, weekLabel } from '../menu/describe';
import BookPicker from '../menu/BookPicker.vue';
import ExtraPicker from '../menu/ExtraPicker.vue';
import ReplaceMeal from '../menu/ReplaceMeal.vue';
import SlotCell from '../menu/SlotCell.vue';
import SlotPanel from '../menu/SlotPanel.vue';
import { useSlotDrag, type SlotRef } from '../menu/useSlotDrag';

type Week = components['schemas']['MenuWeekDto'];
type Slot = components['schemas']['MenuSlotDto'];
type Summary = components['schemas']['RecipeSummaryDto'];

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
/** Re-runs the retouche that failed to save. */
const retry = ref<(() => void) | null>(null);
/** The slot whose panel is open, and which screen is open for it. */
const selected = ref<SlotRef | null>(null);
const screen = ref<'panel' | 'replace' | 'book' | null>(null);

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
  retry.value = null;
  confirming.value = false;
  picking.value = false;
  closeSlot();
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

/** Applies a retouche at once, saves it, and goes back to the saved state if that fails. */
async function retouch(
  local: (slots: Slot[]) => void,
  request: () => Promise<{ data?: Week }>,
  failure = 'La retouche n’a pas été enregistrée. Réessayez.',
) {
  const saved = week.value;
  if (!saved || busy.value) return;
  retry.value = null;
  const slots = saved.slots.map((slot) => ({ ...slot }));
  local(slots);
  const parts = assignParts(slots.map((slot) => slot.recipe?.id ?? null));
  slots.forEach((slot, i) => (slot.part = parts[i]));
  week.value = { ...saved, slots };
  if (!(await act(request, failure))) {
    week.value = saved;
    retry.value = () => retouch(local, request, failure);
  }
}

const slotAt = (ref: SlotRef) =>
  week.value?.slots.find((s) => s.day === ref.day && s.meal === ref.meal);
const slotsOf = (slots: Slot[], ref: SlotRef) => slots[slotIndex(ref.day, ref.meal)];
const slotLabel = (slot: SlotRef) =>
  `${dayName(slot.day)} ${slot.meal === 'lunch' ? 'midi' : 'soir'}`;

function swap(from: SlotRef, to: SlotRef) {
  closeSlot();
  return retouch(
    (slots) => {
      const a = slotsOf(slots, from);
      const b = slotsOf(slots, to);
      [a.recipe, b.recipe] = [b.recipe, a.recipe];
      [a.servings, b.servings] = [b.servings, a.servings];
    },
    () =>
      api.POST('/api/menu-weeks/{weekStart}/swap', {
        params: { path: path() },
        body: { from: { day: from.day, meal: from.meal }, to: { day: to.day, meal: to.meal } },
      }),
  );
}

/** Puts a dish (or nothing) in one slot, with its servings. */
function setMeal(slot: SlotRef, recipe: Summary | null, servings: number | null) {
  const body = recipe
    ? { recipeId: recipe.id, servings: servings ?? PLAT_SERVINGS }
    : { recipeId: null };
  return retouch(
    (slots) => {
      const target = slotsOf(slots, slot);
      target.recipe = recipe
        ? {
            id: recipe.id,
            name: recipe.name,
            protein: recipe.protein,
            starch: recipe.starch,
            quick: recipe.quick,
            freezable: recipe.freezable,
            hasPhoto: recipe.hasPhoto,
          }
        : null;
      target.servings = recipe ? body.servings! : null;
    },
    () =>
      api.PUT('/api/menu-weeks/{weekStart}/slots/{day}/{meal}/meal', {
        params: { path: { ...path(), day: slot.day, meal: slot.meal as Meal } },
        body,
      }),
  );
}

function closeSlot() {
  selected.value = null;
  screen.value = null;
}

function openSlot(slot: SlotRef) {
  selected.value = { day: slot.day, meal: slot.meal };
  screen.value = 'panel';
}

function changeServings(servings: number, slot: SlotRef | null = selected.value) {
  const cell = slot && slotAt(slot);
  if (!cell?.recipe || servings < 1) return;
  const recipe = book.value.find((r) => r.id === cell.recipe!.id);
  // The book holds the dish; if it is not loaded yet, the slot's own copy carries what is needed.
  return setMeal(
    cell,
    recipe ?? { ...cell.recipe, type: 'dish', servings: PLAT_SERVINGS },
    servings,
  );
}

function empty(slot: SlotRef | null = selected.value) {
  closeSlot();
  if (slot) return setMeal(slot, null, null);
}

function place(recipeId: number) {
  const slot = selected.value;
  const recipe = book.value.find((r) => r.id === recipeId);
  const servings = slot ? (slotAt(slot)?.servings ?? null) : null;
  closeSlot();
  if (slot && recipe) return setMeal(slot, recipe, servings);
}

/** The dishes of the book, loaded the first time a replacement is asked. */
const book = ref<Summary[]>([]);
const bookState = ref<'idle' | 'loading' | 'failed' | 'ready'>('idle');
async function loadBook() {
  if (bookState.value === 'ready' || bookState.value === 'loading') return;
  bookState.value = 'loading';
  try {
    const { data } = await api.GET('/api/recipes', { params: { query: {} } });
    if (!data) throw new Error('failed');
    book.value = data.filter((r) => r.type === 'dish');
    bookState.value = 'ready';
  } catch {
    bookState.value = 'failed';
  }
}

/** The cell's own Replace action: opens ReplaceMeal for that slot without the panel. */
function replaceFrom(slot: SlotRef) {
  selected.value = { day: slot.day, meal: slot.meal };
  return openScreen('replace');
}

async function openScreen(next: 'replace' | 'book') {
  screen.value = next;
  await loadBook();
}

const ranked = computed(() => {
  const slot = selected.value;
  if (!slot || !week.value) return [];
  const current = slotAt(slot)?.recipe?.id;
  return rankCandidates(
    activeMeals.value,
    week.value.preferences,
    slotIndex(slot.day, slot.meal),
    book.value.filter((r) => r.id !== current),
  );
});

const drag = useSlotDrag({
  canStart: () => !busy.value,
  accepts: (target) => slotAt(target)?.active ?? false,
  onDrop: swap,
});
const dropOn = (slot: Slot): 'ok' | 'blocked' | null => {
  const over = drag.overState.value;
  return over && over.slot.day === slot.day && over.slot.meal === slot.meal
    ? over.ok
      ? 'ok'
      : 'blocked'
    : null;
};
const isDragged = (slot: Slot) =>
  drag.dragging.value && drag.from.value?.day === slot.day && drag.from.value.meal === slot.meal;

const days = computed(() =>
  Array.from({ length: 7 }, (_, day) => ({
    day,
    heading: dayHeading(weekStart.value, day),
    slots: (week.value?.slots ?? []).filter((s) => s.day === day),
  })),
);

const activeSlots = computed(() => (week.value?.slots ?? []).filter((s) => s.active));
const proposed = computed(() => activeSlots.value.some((s) => s.recipe));
const activeMeals = computed(() =>
  (week.value?.slots ?? []).flatMap((slot, index) =>
    slot.active ? [{ index, recipe: slot.recipe }] : [],
  ),
);
const report = computed(() =>
  week.value ? evaluateMenu(activeMeals.value, week.value.preferences) : null,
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

      <div
        data-testid="days"
        class="flex flex-col gap-gap md:grid md:grid-cols-[48px_repeat(7,minmax(0,1fr))] md:grid-rows-[auto_auto_auto] md:gap-gap-s"
      >
        <span
          v-for="(meal, row) in ['Midi', 'Soir']"
          :key="meal"
          data-testid="row-label"
          :style="{ gridColumn: 1, gridRow: row + 2 }"
          class="hidden self-center text-[11px] font-semibold uppercase text-muted md:block"
        >
          {{ meal }}
        </span>
        <section
          v-for="day in days"
          :key="day.day"
          data-testid="day"
          class="flex min-w-0 flex-col gap-gap-s md:contents"
        >
          <h3
            data-testid="day-heading"
            :style="{ gridColumn: day.day + 2, gridRow: 1 }"
            class="text-[11px] font-semibold uppercase text-muted md:text-center"
          >
            {{ day.heading }}
          </h3>
          <SlotCell
            v-for="slot in day.slots"
            :key="slot.meal"
            :cell="slot"
            :proposed="proposed"
            :dragging="isDragged(slot)"
            :drop="dropOn(slot)"
            :style="{ gridColumn: slot.day + 2, gridRow: slot.meal === 'lunch' ? 2 : 3 }"
            @toggle="setActive(slot.day, slot.meal, $event)"
            @open="openSlot(slot)"
            @replace="replaceFrom(slot)"
            @empty="empty(slot)"
            @servings="changeServings($event, slot)"
            @grab="drag.grab({ day: slot.day, meal: slot.meal }, $event)"
          />
        </section>
      </div>

      <div v-if="actionError" role="alert" class="flex flex-col items-start gap-gap text-danger">
        <p>{{ actionError }}</p>
        <button
          v-if="retry"
          type="button"
          data-action="retry"
          class="min-h-target rounded-base border border-border-strong px-pad font-semibold text-ink"
          @click="retry()"
        >
          Réessayer
        </button>
      </div>

      <SlotPanel
        v-if="selected && screen === 'panel' && slotAt(selected)"
        :cell="slotAt(selected)!"
        :others="
          week.slots.filter(
            (s) => s.active && !(s.day === selected!.day && s.meal === selected!.meal),
          )
        "
        :busy="busy"
        @close="closeSlot"
        @servings="changeServings($event)"
        @replace="openScreen('replace')"
        @choose="openScreen('book')"
        @empty="empty()"
        @swap="swap(selected!, $event)"
      />
      <template v-if="selected && (screen === 'replace' || screen === 'book')">
        <div
          v-if="bookState !== 'ready'"
          role="dialog"
          aria-label="Chargement du livre"
          class="fixed inset-0 z-20 flex flex-col items-start gap-gap bg-surface p-pad"
        >
          <p v-if="bookState === 'failed'" role="alert" class="text-danger">
            Le livre n’a pas pu être chargé.
          </p>
          <p v-else class="text-muted">Chargement du livre…</p>
          <button
            v-if="bookState === 'failed'"
            type="button"
            class="min-h-target rounded-base border border-border-strong px-pad font-semibold"
            @click="loadBook"
          >
            Réessayer
          </button>
          <button
            type="button"
            class="min-h-target rounded-base border border-border-strong px-pad font-semibold"
            @click="closeSlot"
          >
            Revenir au menu
          </button>
        </div>
        <ReplaceMeal
          v-else-if="screen === 'replace'"
          :slot-label="slotLabel(selected)"
          :current="slotAt(selected)?.recipe?.name ?? null"
          :candidates="ranked"
          :busy="busy"
          @keep="place"
          @book="screen = 'book'"
          @close="closeSlot"
        />
        <BookPicker
          v-else
          :slot-label="slotLabel(selected)"
          :current="slotAt(selected)?.recipe?.name ?? null"
          :candidates="ranked"
          :busy="busy"
          @pick="place"
          @close="closeSlot"
        />
      </template>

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
