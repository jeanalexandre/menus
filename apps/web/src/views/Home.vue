<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { api } from '../api/client';

const greeting = ref<string | null>(null);
const failed = ref(false);

onMounted(async () => {
  const { data } = await api.GET('/api/greetings');
  if (data && data.length > 0) greeting.value = data[0].message;
  else failed.value = true;
});
</script>

<template>
  <section class="p-pad">
    <h1 class="text-[20px] font-bold">Menus</h1>
    <p v-if="greeting" data-testid="greeting" class="mt-gap">{{ greeting }}</p>
    <p v-else-if="failed" role="alert" class="mt-gap text-danger">
      La lecture a échoué. Rechargez la page.
    </p>
  </section>
</template>
