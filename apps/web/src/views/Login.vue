<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../api/client';
import { sessionState } from '../auth/session';
import AppFooter from '../components/AppFooter.vue';

const router = useRouter();
const username = ref('');
const password = ref('');
const message = ref<string | null>(null);
const pending = ref(false);

function lockedMessage(retryAfter: string | null): string {
  const minutes = Math.max(1, Math.ceil(Number(retryAfter) / 60) || 15);
  return `Trop de tentatives échouées. Réessayez dans ${minutes} minute${minutes > 1 ? 's' : ''}.`;
}

async function submit() {
  pending.value = true;
  message.value = null;
  try {
    const { error, response } = await api.POST('/api/auth/login', {
      body: { username: username.value, password: password.value },
    });
    if (!error) {
      sessionState.authenticated = true;
      // A failed navigation (screen file gone after an update) is handled by the router error hook.
      await router.push('/menu').catch(() => {});
      return;
    }
    password.value = '';
    message.value =
      response.status === 429
        ? lockedMessage(response.headers.get('Retry-After'))
        : response.status === 401
          ? 'Identifiant ou mot de passe incorrect. Vérifiez votre saisie.'
          : 'La connexion a échoué. Réessayez.';
  } catch {
    message.value = 'Le serveur ne répond pas. Réessayez.';
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-sm flex-col">
    <main class="flex flex-1 flex-col justify-center p-pad">
      <h1 class="text-[20px] font-bold">Menus</h1>
      <form class="mt-gap flex flex-col gap-gap" @submit.prevent="submit">
        <label class="flex flex-col gap-gap-s text-[11px] font-semibold uppercase text-muted">
          Identifiant
          <input
            v-model="username"
            name="username"
            type="text"
            autocomplete="username"
            autocapitalize="none"
            required
            class="min-h-target rounded-base border border-border-strong bg-surface-raised px-pad text-[14px] font-normal normal-case text-ink"
          />
        </label>
        <label class="flex flex-col gap-gap-s text-[11px] font-semibold uppercase text-muted">
          Mot de passe
          <input
            v-model="password"
            name="password"
            type="password"
            autocomplete="current-password"
            required
            class="min-h-target rounded-base border border-border-strong bg-surface-raised px-pad text-[14px] font-normal normal-case text-ink"
          />
        </label>
        <p v-if="message" role="alert" class="text-danger">{{ message }}</p>
        <button
          type="submit"
          :disabled="pending"
          class="min-h-target rounded-base bg-brand px-pad font-semibold text-brand-ink disabled:opacity-60"
        >
          Se connecter
        </button>
      </form>
    </main>
    <AppFooter />
  </div>
</template>
