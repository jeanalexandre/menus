import { registerSW } from 'virtual:pwa-register';
import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import { routes } from './router/routes';
import './styles/main.css';

registerSW({ immediate: true });

createApp(App)
  .use(createRouter({ history: createWebHistory(), routes }))
  .mount('#app');
