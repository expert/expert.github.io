import { createWebHistory, createRouter, type RouteLocationNormalized } from "vue-router";

import HomeView from "./views/HomeView.vue";
import ResumeView from "./views/ResumeView.vue";

const SITE = 'https://expert.github.io'

type Page = { path: string; title: string; description: string; share: string }

const PAGES: Record<'home' | 'games' | 'fullstack', Page> = {
  home: {
    path: '/',
    title: 'Alexei Cernobai · Game developer and technical artist, Three.js and full-stack web',
    description: 'Alexei Cernobai builds games and interactive 3D for the web: HTML5 games under CodeFantasy Games, Three.js, Blender, TypeScript, and 15+ years of front-end and full-stack work. Chișinău, Moldova, remote.',
    share: 'HTML5 games and interactive 3D for the web, with 15+ years of full-stack work behind them.',
  },
  games: {
    path: '/resume/',
    title: 'Alexei Cernobai · CV · Game Developer & Technical Artist',
    description: 'CV of Alexei Cernobai, game developer and technical artist: HTML5 games for Poki and CrazyGames, Three.js, Blender, TypeScript, and 15 years of front-end and full-stack work. PDF download.',
    share: 'Game developer and technical artist: HTML5 games, Three.js, Blender, TypeScript.',
  },
  fullstack: {
    path: '/resume/fullstack/',
    title: 'Alexei Cernobai · CV · Senior Full-Stack Developer',
    description: 'CV of Alexei Cernobai, senior full-stack developer: React, Next.js, Vue, Node.js, AWS and Three.js, 15 years of building web products. PDF download.',
    share: 'Senior full-stack developer: React, Next.js, Vue, Node.js, AWS and Three.js.',
  },
}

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
  },
  {
    path: '/:rest(.*)*',
    redirect: '/',
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

const pageOf = (route: RouteLocationNormalized) =>
  route.path.startsWith('/resume') ? PAGES[route.params.track === 'fullstack' ? 'fullstack' : 'games'] : PAGES.home

const setAttribute = (selector: string, name: string, value: string) =>
  document.head.querySelector(selector)?.setAttribute(name, value)

router.afterEach(route => {
  const page = pageOf(route)
  document.title = page.title
  setAttribute('meta[name="description"]', 'content', page.description)
  setAttribute('link[rel="canonical"]', 'href', SITE + page.path)
  setAttribute('meta[property="og:url"]', 'content', SITE + page.path)
  setAttribute('meta[property="og:title"]', 'content', page.title)
  setAttribute('meta[property="og:description"]', 'content', page.share)
})

export default router
