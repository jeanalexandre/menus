import type { RouteRecordRaw } from 'vue-router';

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: () => import('../views/Home.vue') },
  { path: '/livre', name: 'recipe-book', component: () => import('../views/RecipeBook.vue') },
  { path: '/menu', name: 'menu-week', component: () => import('../views/MenuWeek.vue') },
  { path: '/courses', name: 'shopping-list', component: () => import('../views/ShoppingList.vue') },
  { path: '/reglages', name: 'settings', component: () => import('../views/Settings.vue') },
];
