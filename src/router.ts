import { createWebHashHistory, createRouter, type RouteLocationNormalized } from "vue-router";

import HomeView from "./views/HomeView.vue";
import ResumeView from "./views/ResumeView.vue";

const routes = [
  { 
    path: '/', 
    component: HomeView, 
    meta: { gtm: 'Home' } 
  },
  {
    path: '/resume/:track(games|fullstack)?',
    component: ResumeView,
    props: (route: RouteLocationNormalized) => ({ track: route.params.track || 'games' }),
    meta: { gtm: 'Resume' }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

export default router