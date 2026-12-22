import { registerSW } from 'virtual:pwa-register';
import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import { createAuthGuard } from './router/guard';
import { routes } from './router/routes';
import { appearance, applyAppearance } from './appearance/appearance';
import './styles/main.css';

applyAppearance(document.documentElement, appearance.value);
registerSW({ immediate: true });

const router = createRouter({ history: createWebHistory(), routes });
router.beforeEach(createAuthGuard());

createApp(App).use(router).mount('#app');
