// @ts-ignore
import { createRouter, createWebHistory } from 'vue-router'
// @ts-ignore
import Home from '../pages/Home.vue'
// @ts-ignore
import Room from '../pages/Room.vue'
// @ts-ignore
import History from '../pages/History.vue'
// @ts-ignore
import Replay from '../pages/Replay.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home
  },
  {
    path: '/room/:roomId?',
    name: 'Room',
    component: Room,
    props: true
  },
  {
    path: '/history',
    name: 'History',
    component: History
  },
  {
    path: '/replay/:gameId',
    name: 'Replay',
    component: Replay,
    props: true
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
