<template>
  <div class="container">
    <div v-if="winner || forbidden" class="result-bar">
      <span v-if="winner">{{ winner }}</span>
      <span v-else>{{ forbidden }}</span>
    </div>
    <div class="main-row">
      <ChatBox :currentColor="currentColor" />
      <div class="center-col">
        <InfoBar :currentColor="currentColor" />
        <Board
          :size="size"
          :board="board"
          :lastMove="lastMove"
          :onCellClick="handleCellClick"
        />
      </div>
      <MoveList :moves="moves" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import Board from './components/Board.vue'
import MoveList from './components/MoveList.vue'
import InfoBar from './components/InfoBar.vue'
import ChatBox from './components/ChatBox.vue'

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
const currentColor = ref<'black' | 'white'>('black')
const lastMove = ref<LastMove | null>(null)
const winner = ref<string | null>(null)
const forbidden = ref<string | null>(null)

function handleCellClick(row: number, col: number) {
  if (board.value[row][col] || winner.value) return
  board.value[row][col] = currentColor.value
  moves.value.push({ row, col, color: currentColor.value })
  lastMove.value = { row, col }

  // 判断胜负和禁手
  const result = checkWinAndForbidden(row, col, currentColor.value)
  if (result.winner) {
    winner.value = result.winner
  } else if (result.forbidden) {
    forbidden.value = result.forbidden
  } else {
    forbidden.value = null
    currentColor.value = currentColor.value === 'black' ? 'white' : 'black'
  }
}

function checkWinAndForbidden(row: number, col: number, color: string) {
  const directions = [
    [0, 1], [1, 0], [1, 1], [1, -1]
  ]
  let win = false
  let longLink = false
  let threeCount = 0
  let fourCount = 0

  for (const [dx, dy] of directions) {
    let count = 1
    let blocks = 0
    for (let step = 1; step < 6; step++) {
      const r = row + dx * step
      const c = col + dy * step
      if (r < 0 || r >= size || c < 0 || c >= size) break
      if (board.value[r][c] === color) {
        count++
      } else {
        if (board.value[r][c]) blocks++
        break
      }
    }
    for (let step = 1; step < 6; step++) {
      const r = row - dx * step
      const c = col - dy * step
      if (r < 0 || r >= size || c < 0 || c >= size) break
      if (board.value[r][c] === color) {
        count++
      } else {
        if (board.value[r][c]) blocks++
        break
      }
    }
    if (count >= 5) win = true
    if (count > 5) longLink = true

    if (color === 'black') {
      if (count === 3 && blocks === 0) threeCount++
      if (count === 4 && blocks === 0) fourCount++
    }
  }
  if (color === 'black') {
    if (longLink) return { winner: null, forbidden: '黑棋长连禁手' }
    if (threeCount >= 2) return { winner: null, forbidden: '黑棋三三禁手' }
    if (fourCount >= 2) return { winner: null, forbidden: '黑棋四四禁手' }
    if (win) return { winner: '黑棋胜利', forbidden: null }
  } else {
    if (win) return { winner: '白棋胜利', forbidden: null }
  }
  return { winner: null, forbidden: null }
}
</script>

<style scoped>
.container {
  min-height: 100vh;
  background: #f3f3f3;
  padding: 32px 0;
}
.main-row {
  display: flex;
  flex-direction: row;
  justify-content: center;
  align-items: flex-start;
  gap: 16px;
  margin-top: 24px;
}
.center-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
}
.result-bar {
  width: 480px;
  margin: 24px auto 0 auto;
  padding: 12px;
  background: #fffbe6;
  border: 1px solid #ffe58f;
  border-radius: 8px;
  text-align: center;
  font-size: 22px;
  color: #b77c2a;
  font-weight: bold;
  box-shadow: 0 1px 4px #eee;
}
</style>
