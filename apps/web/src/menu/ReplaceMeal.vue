<script setup lang="ts">
import type { MenuViolation, RankedCandidate } from '@menus/shared';
import { useEventListener } from '@vueuse/core';
import { computed, ref } from 'vue';
import { photoUrl } from '../api/photo';
import type { components } from '../api/generated/schema';
import { PROTEIN_LABELS, STARCH_LABELS, TYPE_ICONS } from '../recipes/labels';
import Thumb from '../recipes/Thumb.vue';
import { describeViolation } from './describe';

type Summary = components['schemas']['RecipeSummaryDto'];

const props = defineProps<{
  /** "Lundi soir" */
  slotLabel: string;
  /** The dish being replaced, if the slot has one. */
  current: string | null;
  candidates: RankedCandidate<Summary>[];
  busy: boolean;
}>();
const emit = defineEmits<{ keep: [recipeId: number]; book: []; close: [] }>();

/** Distance, in pixels, from which a swipe counts. */
const SWIPE = 80;

const index = ref(0);
const dx = ref(0);
let grabbed: { x: number } | null = null;

const candidate = computed(() => props.candidates[index.value] ?? null);
const outOfRules = computed(() => (candidate.value?.violations.length ?? 0) > 0);

function criteria(recipe: Summary): string[] {
  return [
    recipe.protein && PROTEIN_LABELS[recipe.protein],
    recipe.starch && STARCH_LABELS[recipe.starch],
    recipe.quick && 'Rapide',
    recipe.freezable && 'Congelable',
  ].filter((tag): tag is string => Boolean(tag));
}

const reasons = (violations: MenuViolation[]) => violations.map(describeViolation);

function next() {
  index.value += 1;
}

function keep() {
  if (candidate.value && !props.busy) emit('keep', candidate.value.recipe.id);
}

// Swiping is for fingers and pens: with a mouse there are the two buttons and the arrow keys.
function down(event: PointerEvent) {
  if (event.pointerType === 'mouse' || !candidate.value) return;
  grabbed = { x: event.clientX };
  dx.value = 0;
}
useEventListener(window, 'pointermove', (event: PointerEvent) => {
  if (grabbed) dx.value = event.clientX - grabbed.x;
});
useEventListener(window, 'pointerup', (event: PointerEvent) => {
  if (!grabbed) return;
  const moved = event.clientX - grabbed.x;
  grabbed = null;
  dx.value = 0;
  if (moved >= SWIPE) keep();
  else if (moved <= -SWIPE) next();
});
useEventListener(window, 'pointercancel', () => {
  grabbed = null;
  dx.value = 0;
});

useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (event.target instanceof Element && event.target.closest('input, textarea, select')) return;
  if (event.key === 'Escape') emit('close');
  if (!candidate.value) return;
  if (event.key === 'ArrowRight') keep();
  if (event.key === 'ArrowLeft') next();
});

const button =
  'min-h-target rounded-base border border-border-strong px-pad font-semibold disabled:opacity-40';
const primary =
  'min-h-target rounded-base bg-brand px-pad font-semibold text-brand-ink disabled:opacity-40';
</script>

<template>
  <div
    role="dialog"
    aria-label="Remplacer"
    class="fixed inset-0 z-20 flex flex-col gap-gap overflow-auto bg-surface p-pad"
  >
    <div class="flex items-center justify-between gap-gap">
      <button type="button" data-action="back" :class="button" @click="emit('close')">
        ‹ Menu
      </button>
      <h2 class="text-[16px] font-bold">Remplacer</h2>
      <span class="min-w-[6ch]"></span>
    </div>
    <p class="text-muted">
      {{ slotLabel }}<template v-if="current"> · à la place de {{ current }}</template>
    </p>

    <template v-if="candidate">
      <div class="mx-auto flex w-full max-w-3xl flex-col gap-gap md:flex-row md:items-start">
        <div class="relative flex flex-1 flex-col gap-gap">
          <div
            data-testid="candidate"
            :style="{
              transform: dx ? `translateX(${dx}px) rotate(${dx / 20}deg)` : undefined,
            }"
            class="relative flex touch-pan-y select-none flex-col gap-gap rounded-base border border-border bg-surface-raised p-pad"
            @pointerdown="down"
          >
            <span
              v-if="Math.abs(dx) >= SWIPE"
              aria-hidden="true"
              class="absolute right-pad top-pad rounded-base border-2 border-brand-text px-pad font-bold uppercase text-brand-text"
            >
              {{ dx > 0 ? 'Garder' : 'Suivant' }}
            </span>
            <Thumb
              :src="candidate.recipe.hasPhoto ? photoUrl('recipes', candidate.recipe.id) : null"
              :icon="TYPE_ICONS.dish"
              large
            />
            <h3 class="text-[14px] font-semibold">{{ candidate.recipe.name }}</h3>
            <ul class="flex flex-wrap gap-gap-s">
              <li
                v-for="tag in criteria(candidate.recipe)"
                :key="tag"
                class="rounded-base border border-border px-gap-s text-[11px] text-muted"
              >
                {{ tag }}
              </li>
            </ul>
            <div
              :class="[
                'rounded-base p-gap',
                outOfRules ? 'bg-warning-surface text-warning' : 'bg-success-surface text-success',
              ]"
            >
              <template v-if="!outOfRules">
                Respecte les règles : aucune règle de plus n’est enfreinte.
              </template>
              <template v-else>
                <strong>
                  Enfreint {{ candidate.violations.length }}
                  {{ candidate.violations.length > 1 ? 'règles' : 'règle' }} :
                </strong>
                <ul>
                  <li v-for="reason in reasons(candidate.violations)" :key="reason">
                    {{ reason }}
                  </li>
                </ul>
              </template>
            </div>
          </div>
          <p data-testid="counter" class="text-center text-muted">
            Candidat {{ index + 1 }} sur {{ candidates.length
            }}<template v-if="outOfRules"> · hors règles</template>
          </p>
        </div>

        <div class="flex flex-col gap-gap md:w-48">
          <div class="flex gap-gap md:flex-col-reverse">
            <button
              type="button"
              data-action="next"
              :class="`${button} flex-1 md:min-h-[64px] md:after:ml-gap-s md:after:content-['←']`"
              @click="next"
            >
              Suivant
            </button>
            <button
              type="button"
              data-action="keep"
              :disabled="busy"
              :class="`${primary} flex-1 md:min-h-[64px] md:after:ml-gap-s md:after:content-['→']`"
              @click="keep"
            >
              {{ outOfRules ? 'Garder quand même' : 'Garder' }}
            </button>
          </div>
          <button type="button" data-action="book" :class="button" @click="emit('book')">
            Choisir dans le livre
          </button>
        </div>
      </div>
    </template>

    <div v-else class="mx-auto flex w-full max-w-md flex-col gap-gap">
      <h3 class="text-[16px] font-bold">Tous les plats ont défilé</h3>
      <p class="text-muted">
        {{ candidates.length }} {{ candidates.length > 1 ? 'plats vus' : 'plat vu' }}.
        <template v-if="current">{{ slotLabel }} garde {{ current }}.</template>
        <template v-else>{{ slotLabel }} reste vide.</template>
      </p>
      <button type="button" data-action="restart" :class="primary" @click="index = 0">
        Revoir depuis le début
      </button>
      <button type="button" data-action="book" :class="button" @click="emit('book')">
        Choisir dans le livre
      </button>
      <button type="button" data-action="back-to-menu" :class="button" @click="emit('close')">
        Revenir au menu
      </button>
    </div>
  </div>
</template>
