import { createRouter, createWebHashHistory } from 'vue-router'
import ContractsView from '@/views/ContractsView.vue'

/**
 * Hash history, deliberately.
 *
 * This ships as static files with nothing in front of them to rewrite unknown
 * paths back to index.html. With web history, reloading on /contract/ct-003
 * would 404. A hash costs one character in the URL and means a link somebody
 * pastes into Slack actually opens.
 */
const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'contracts',
      component: ContractsView,
    },
    {
      path: '/contract/:id',
      name: 'contract',
      // Split out: plenty of visits never open a contract.
      component: () => import('@/views/ContractView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: { name: 'contracts' },
    },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

export default router
