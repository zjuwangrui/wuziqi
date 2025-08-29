<template>
  <div class="container">
    <InfoBar :currentColor="currentColor" />
    <Board
      :size="size"
      :board="board"
      :lastMove="lastMove"
      :onCellClick="handleCellClick"
    />
    <MoveList :moves="moves" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import Board from './components/Board.vue'
import MoveList from './components/MoveList.vue'
import InfoBar from './components/InfoBar.vue'

interface Move {
  row: number
  col: number
  color: string
}
interface LastMove {
  row: number
  col: number
}

const size = 15
const board = ref<string[][]>(Array.from({ length: size }, () => Array(size).fill('')))
const moves = ref<Move[]>([])
const currentColor = ref<'black' | 'red'>('black')
const lastMove = ref<LastMove | null>(null)

function handleCellClick(row: number, col: number) {
  if (board.value[row][col]) return
  board.value[row][col] = currentColor.value
  moves.value.push({ row, col, color: currentColor.value })
  lastMove.value = { row, col }
  currentColor.value = currentColor.value === 'black' ? 'red' : 'black'
}
</script>

<style scoped>
.container {
  min-height: 100vh;
  background: #f3f3f3;
  padding: 32px 0;
}
</style>
