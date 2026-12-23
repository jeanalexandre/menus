<script setup lang="ts">
import { addWeeks, weekStartOf } from '@menus/shared';
import { Check, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import { photoUrl } from '../api/photo';
import { weekLabel } from '../menu/describe';
import { AISLE_ICONS, AISLE_LABELS } from '../recipes/labels';
import Thumb from '../recipes/Thumb.vue';
import {
  checkItem,
  counts,
  formatAmounts,
  groupByAisle,
  openList,
  type Item,
  type List,
  type Step,
} from '../shopping/shopping';

const STORAGE_KEY = 'menus.shopping';

function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The week and step last seen on this device, so that reopening offline finds a copy. */
function remembered(): { week: string; step: Step } {
  const current = weekStartOf(today());
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    const week = typeof saved.week === 'string' && saved.week >= current ? saved.week : current;
    return { week, step: saved.step === 'store' ? 'store' : 'stock' };
  } catch {
    return { week: current, step: 'stock' };
  }
}

const start = remembered();
const weekStart = ref(start.week);
const step = ref<Step>(start.step);
// Shallow: the list goes to IndexedDB, which cannot clone reactive proxies.
const list = shallowRef<List | null>(null);
const offline = ref(false);
const networkDown = ref(!navigator.onLine);
const loadFailed = ref(false);

function remember() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ week: weekStart.value, step: step.value }));
}

// A slow answer for a week left behind, or older than a check just made, must not replace the list.
let loading = 0;
let checksMade = 0;
async function load() {
  const asked = ++loading;
  const checksAtStart = checksMade;
  const opened = await openList(weekStart.value);
  if (asked !== loading || checksAtStart !== checksMade) return;
  offline.value = opened.offline;
  list.value = opened.list;
  loadFailed.value = opened.list === null;
}

function go(weeks: number) {
  weekStart.value = addWeeks(weekStart.value, weeks);
  list.value = null;
  remember();
  load();
}

function setStep(next: Step) {
  step.value = next;
  remember();
}

// Toggles follow one another: each one starts from the list the previous one produced.
let toggling: Promise<unknown> = Promise.resolve();
function toggle(item: Item) {
  const kind = step.value === 'stock' ? 'stock' : 'taken';
  const checked = !(kind === 'stock' ? item.inStock : item.taken);
  checksMade++;
  toggling = toggling.then(async () => {
    if (list.value) list.value = await checkItem(list.value, item.ingredientId, kind, checked);
  });
}

const onOnline = () => {
  networkDown.value = false;
  load();
};
const onOffline = () => (networkDown.value = true);
const onVisible = () => {
  if (document.visibilityState === 'visible') load();
};

onMounted(() => {
  load();
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisible);
});
onUnmounted(() => {
  window.removeEventListener('online', onOnline);
  window.removeEventListener('offline', onOffline);
  document.removeEventListener('visibilitychange', onVisible);
});

const items = computed(() => list.value?.items ?? []);
const tally = computed(() => counts(items.value));
const groups = computed(() => groupByAisle(items.value, step.value));
const finished = computed(() => step.value === 'store' && tally.value.taken === tally.value.toBuy);
const plural = (n: number, one: string, many: string) => `${n} ${n < 2 ? one : many}`;
const isChecked = (item: Item) => (step.value === 'stock' ? item.inStock : item.taken);
</script>

<template>
  <section class="flex flex-col gap-gap p-pad">
    <div class="flex items-center justify-between gap-gap">
      <h1 class="text-[20px] font-bold">Courses</h1>
      <div class="flex items-center gap-gap">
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

    <p
      v-if="offline || networkDown"
      data-testid="offline"
      role="status"
      class="rounded-base bg-ink p-gap text-surface"
    >
      Hors connexion. Vos coches sont enregistrées sur cet appareil et seront envoyées au retour du
      réseau.
    </p>

    <div v-if="loadFailed" role="alert" class="flex flex-col items-start gap-gap text-danger">
      <p>
        La liste n’a pas pu être chargée.
        {{ offline ? 'Cette semaine n’a pas encore été ouverte sur cet appareil. ' : '' }}Réessayez.
      </p>
      <button
        type="button"
        class="min-h-target rounded-base border border-border-strong px-pad font-semibold text-ink"
        @click="load"
      >
        Réessayer
      </button>
    </div>

    <div
      v-else-if="list && items.length === 0"
      class="flex flex-col items-center gap-gap py-pad text-center"
    >
      <h2 class="text-[16px] font-bold">Pas de liste cette semaine</h2>
      <p class="text-muted">La liste se calcule à partir du menu. Aucun plat n’est encore prévu.</p>
      <RouterLink
        to="/menu"
        class="flex min-h-target items-center rounded-base bg-brand px-pad font-semibold text-brand-ink"
      >
        Préparer le menu
      </RouterLink>
    </div>

    <template v-else-if="list">
      <div role="tablist" class="flex border-b border-border">
        <button
          v-for="tab in [
            { step: 'stock', label: '1. J’ai déjà' },
            { step: 'store', label: '2. Au magasin' },
          ] as const"
          :key="tab.step"
          type="button"
          role="tab"
          :aria-selected="step === tab.step"
          :class="[
            'min-h-target flex-1 border-b-[3px] text-center',
            step === tab.step
              ? 'border-brand-text font-bold text-ink'
              : 'border-transparent text-muted',
          ]"
          @click="setStep(tab.step)"
        >
          {{ tab.label }}
        </button>
      </div>

      <div v-if="finished" class="flex flex-col items-center gap-gap py-pad text-center">
        <h2 class="text-[16px] font-bold">Courses terminées</h2>
        <p class="text-muted">
          {{ plural(tally.taken, 'article pris', 'articles pris') }}, {{ tally.inStock }} déjà en
          stock.
        </p>
        <button
          type="button"
          class="min-h-target rounded-base border border-border-strong px-pad font-semibold"
          @click="setStep('stock')"
        >
          Revoir la liste
        </button>
        <RouterLink
          to="/menu"
          class="flex min-h-target items-center rounded-base bg-brand px-pad font-semibold text-brand-ink"
        >
          Voir le menu
        </RouterLink>
      </div>

      <template v-else>
        <p v-if="step === 'stock'" class="text-muted">
          {{ plural(items.length, 'article', 'articles') }}. Cochez ce qui est en stock.
        </p>
        <div v-for="group in groups" :key="group.aisle">
          <div
            data-testid="aisle"
            class="flex justify-between pt-gap text-[11px] font-semibold uppercase text-muted"
          >
            <span>{{ AISLE_LABELS[group.aisle] }}</span>
            <span>{{ step === 'stock' ? group.total : `${group.done} sur ${group.total}` }}</span>
          </div>
          <button
            v-for="item in group.items"
            :key="item.ingredientId"
            type="button"
            role="checkbox"
            :aria-checked="isChecked(item)"
            :data-testid="`item-${item.ingredientId}`"
            :class="[
              'flex min-h-target w-full items-center gap-gap border-b border-border py-gap-s text-left',
              isChecked(item) ? 'text-muted' : '',
            ]"
            @click="toggle(item)"
          >
            <span
              data-testid="box"
              :class="[
                'flex size-check flex-none items-center justify-center rounded-base border-2',
                isChecked(item)
                  ? 'border-brand bg-brand text-brand-ink'
                  : 'border-ink text-transparent',
              ]"
            >
              <Check :size="16" aria-hidden="true" />
            </span>
            <span :class="isChecked(item) ? 'opacity-40' : ''">
              <Thumb
                :src="item.hasPhoto ? photoUrl('ingredients', item.ingredientId) : null"
                :icon="AISLE_ICONS[item.aisle]"
              />
            </span>
            <span class="flex-1">
              <span
                data-testid="name"
                :class="[
                  'block text-[15px]',
                  step === 'store' && item.taken ? 'font-normal line-through' : 'font-semibold',
                ]"
              >
                {{ item.name }}
              </span>
              <span v-if="step === 'stock'" class="block text-[12px] text-muted">
                {{ item.recipes.join(', ') }}
              </span>
            </span>
            <span
              v-if="step === 'stock' && item.inStock"
              class="rounded-base border border-border-strong px-gap text-[12px]"
            >
              en stock
            </span>
            <span
              v-else
              :class="[
                'font-semibold whitespace-nowrap',
                step === 'store' && item.taken ? 'line-through' : '',
              ]"
            >
              {{ formatAmounts(item.amounts) }}
            </span>
          </button>
        </div>

        <div class="flex items-center gap-gap border-t border-border pt-gap">
          <template v-if="step === 'stock'">
            <span data-testid="counter" class="flex-1 text-[13px]">
              {{ tally.inStock }} en stock · {{ tally.toBuy }} à acheter
            </span>
            <button
              type="button"
              class="min-h-target rounded-base bg-brand px-pad font-semibold text-brand-ink"
              @click="setStep('store')"
            >
              Aller au magasin
            </button>
          </template>
          <div v-else data-testid="progress" class="flex-1 text-[13px]">
            {{ tally.taken }} pris sur {{ tally.toBuy }}
            <div class="mt-gap-s h-1.5 rounded-s bg-border">
              <div
                class="h-full rounded-s bg-brand-text"
                :style="{ width: `${(tally.taken / tally.toBuy) * 100}%` }"
              />
            </div>
          </div>
        </div>
      </template>
    </template>
  </section>
</template>
