// @ts-ignore
import { createRouter, createWebHistory } from 'vue-router'
// @ts-ignore
import Home from '../pages/Home.vue'
// @ts-ignore
import Room from '../pages/Room.vue'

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
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
