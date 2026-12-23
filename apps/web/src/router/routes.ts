import type { RouteRecordRaw } from 'vue-router';

export const routes: RouteRecordRaw[] = [
  {
    path: '/connexion',
    name: 'login',
    meta: { public: true },
    component: () => import('../views/Login.vue'),
  },
  { path: '/', name: 'home', component: () => import('../views/Home.vue') },
  { path: '/livre', name: 'recipe-book', component: () => import('../views/RecipeBook.vue') },
  {
    path: '/livre/nouvelle',
    name: 'recipe-new',
    component: () => import('../views/RecipeForm.vue'),
  },
  {
    path: '/livre/:id(\\d+)',
    name: 'recipe-detail',
    component: () => import('../views/RecipeDetail.vue'),
  },
  {
    path: '/livre/:id(\\d+)/modifier',
    name: 'recipe-edit',
    component: () => import('../views/RecipeForm.vue'),
  },
  { path: '/menu', name: 'menu-week', component: () => import('../views/MenuWeek.vue') },
  { path: '/courses', name: 'shopping-list', component: () => import('../views/ShoppingList.vue') },
  { path: '/reglages', name: 'settings', component: () => import('../views/Settings.vue') },
];
