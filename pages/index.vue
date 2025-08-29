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

<script setup>
import { ref } from 'vue'
import Board from '~/components/Board.vue'
import MoveList from '~/components/MoveList.vue'
import InfoBar from '~/components/InfoBar.vue'

const size = 15
const board = ref(Array.from({ length: size }, () => Array(size).fill('')))
const moves = ref([])
const currentColor = ref('black')
const lastMove = ref(null)

function handleCellClick(row, col) {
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
