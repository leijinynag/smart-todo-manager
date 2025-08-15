import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: () => import('@/views/DashBoard.vue'),
    },
    {
      path: '/tasks',
      name: 'tasks',
      component:()=>import ('@/views/TaskList.vue')
    },
    {
      path: '/analytics',
      name: 'analytics',
      component: () => import('../views/Analytics.vue'),
    },
    {
      path: '/pomodoro',
      name: 'pomodoro',
      component: () => import('../views/Pomodoro.vue'),
    },
    {
      path: '/ai-settings',
      name: 'ai-settings',
      component: () => import('../views/AISettingsPage.vue'),
    },
    {
      path: '/ai-insights',
      name: 'ai-insights',
      component: () => import('../views/AIInsights.vue'),
    },
    {
      path: '/database-status',
      name: 'database-status',
      component: () => import('../views/DatabaseStatus.vue'),
    },
  ],
})

export default router
