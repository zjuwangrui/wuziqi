<template>
  <div class="board">
    <div v-for="row in size" :key="row" class="board-row">
      <div
        v-for="col in size"
        :key="col"
        class="cell"
        :class="getCellClass(row - 1, col - 1)"
        @click="handleClick(row - 1, col - 1)"
      >
        <span v-if="board[row - 1][col - 1]">
          <span :class="['piece', board[row - 1][col - 1]]"></span>
          <span v-if="isLastMove(row - 1, col - 1)" class="red-dot"></span>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">

interface LastMove {
  row: number
  col: number
}

const props = defineProps<{
  size?: number
  board: string[][]
  lastMove?: LastMove
  onCellClick?: (row: number, col: number) => void
}>()

function handleClick(row: number, col: number) {
  if (props.onCellClick) props.onCellClick(row, col)
}

function getCellClass(row: number, col: number) {
  return {
    'cell-active': isLastMove(row, col)
  }
}

function isLastMove(row: number, col: number) {
  return props.lastMove?.row === row && props.lastMove?.col === col
}
</script>

<style scoped>
.board {
  display: flex;
  flex-direction: column;
  background: #f8f8f8;
  border: 1px solid #ddd;
  width: 480px;
  margin: 0 auto;
  box-shadow: 0 2px 8px #eee;
}
.board-row {
  display: flex;
}
.cell {
  width: 32px;
  height: 32px;
  border: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  background: #fff;
  cursor: pointer;
}
.piece {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: inline-block;
}
.piece.black {
  background: #222;
}
.piece.red {
  background: #e44;
}
.red-dot {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 8px;
  height: 8px;
  background: red;
  border-radius: 50%;
  box-shadow: 0 0 2px #c00;
}
.cell-active {
  box-shadow: 0 0 4px #e44;
}
</style>
