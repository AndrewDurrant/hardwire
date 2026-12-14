import { createRouter, createWebHashHistory } from 'vue-router'
import { useProgressStore } from './stores/progress'
import TrainView from './views/TrainView.vue'

export function createAppRouter() {
  return createRouter({
    // Hash history needs no server rewrites, so the static build runs on GitHub Pages as-is.
    history: createWebHashHistory(),
    routes: [
      {
        path: '/',
        redirect: () => {
          const progress = useProgressStore()
          const rec = progress.recommendation
          // First visit goes straight to the calibration test.
          if (rec.title === 'Calibration run') {
            progress.setSettings(rec.action.settings ?? {})
            return '/test'
          }
          return '/learn'
        },
      },
      { path: '/:mode(learn|practice|test|code)', component: TrainView, props: true },
      { path: '/stats', component: () => import('./views/StatsView.vue') },
      { path: '/:rest(.*)*', redirect: '/' },
    ],
  })
}
