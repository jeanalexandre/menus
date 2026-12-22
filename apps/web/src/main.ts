import { registerSW } from 'virtual:pwa-register';
import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import { routes } from './router/routes';
import { appearance, applyAppearance } from './appearance/appearance';
import './styles/main.css';

applyAppearance(document.documentElement, appearance.value);
registerSW({ immediate: true });

createApp(App)
  .use(createRouter({ history: createWebHistory(), routes }))
  .mount('#app');
