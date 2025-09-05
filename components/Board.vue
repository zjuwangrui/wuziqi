<template>
  <div class="board" @contextmenu.prevent @mousedown.right.prevent @mousedown.middle.prevent @selectstart.prevent @dblclick.prevent>
    <svg :width="boardSize" :height="boardSize">
      <!-- 绘制坐标标记 -->
      <g v-if="showCoordinates">
        <!-- 顶部和底部的字母坐标 (A-O) -->
        <text
          v-for="(letter, index) in letters.slice(0, size)"
          :key="'top-' + letter"
          :x="(index + 1) * cellSize"
          :y="cellSize * 0.7"
          class="coordinate-label"
          text-anchor="middle"
          dominant-baseline="central"
        >
          {{ letter }}
        </text>
        <text
          v-for="(letter, index) in letters.slice(0, size)"
          :key="'bottom-' + letter"
          :x="(index + 1) * cellSize"
          :y="(size + 1) * cellSize + cellSize * 0.3"
          class="coordinate-label"
          text-anchor="middle"
          dominant-baseline="central"
        >
          {{ letter }}
        </text>
        
        <!-- 左侧和右侧的数字坐标 (15-1) -->
        <text
          v-for="num in size"
          :key="'left-' + num"
          :x="cellSize * 0.3"
          :y="num * cellSize"
          class="coordinate-label"
          text-anchor="middle"
          dominant-baseline="central"
        >
          {{ size - num + 1 }}
        </text>
        <text
          v-for="num in size"
          :key="'right-' + num"
          :x="(size + 1) * cellSize + cellSize * 0.7"
          :y="num * cellSize"
          class="coordinate-label"
          text-anchor="middle"
          dominant-baseline="central"
        >
          {{ size - num + 1 }}
        </text>
      </g>
      
      <!-- 绘制网格线 -->
      <g>
        <line
          v-for="i in size"
          :key="'h'+i"
          :x1="cellSize"
          :y1="i * cellSize"
          :x2="size * cellSize"
          :y2="i * cellSize"
          stroke="#333"
        />
        <line
          v-for="i in size"
          :key="'v'+i"
          :x1="i * cellSize"
          :y1="cellSize"
          :x2="i * cellSize"
          :y2="size * cellSize"
          stroke="#333"
        />
      </g>
      
      <!-- 绘制星位点（五子棋标准位置标记） -->
      <g>
        <circle
          v-for="star in starPoints"
          :key="`star-${star.row}-${star.col}`"
          :cx="(star.col + 1) * cellSize"
          :cy="(star.row + 1) * cellSize"
          :r="3"
          fill="#000"
        />
      </g>
      
      <!-- 绘制棋子 -->
      <g>
        <g v-for="row in size" :key="'row'+row">
          <g v-for="col in size" :key="'col'+col">
            <circle
              v-if="preview && preview.row === row - 1 && preview.col === col - 1 && !board[row - 1][col - 1]"
              :cx="col * cellSize"
              :cy="row * cellSize"
              :r="pieceRadius"
              class="preview-piece-svg"
            />
            <circle
              v-if="board[row - 1][col - 1]"
              :cx="col * cellSize"
              :cy="row * cellSize"
              :r="pieceRadius"
              :class="'piece-svg ' + board[row - 1][col - 1] + (isHighlightMove(row - 1, col - 1) ? ' highlight' : '')"
              @click="handleClick(row - 1, col - 1)"
              style="cursor:pointer;"
            />
            <!-- 显示红点（最后一步）或序号（之前的步数） -->
            <circle
              v-if="isLastMove(row - 1, col - 1)"
              :cx="col * cellSize"
              :cy="row * cellSize"
              :r="redDotRadius"
              class="red-dot-svg"
            />
            <text
              v-else-if="getMoveNumber(row - 1, col - 1) > 0"
              :x="col * cellSize"
              :y="row * cellSize"
              class="move-number"
              text-anchor="middle"
              dominant-baseline="central"
            >
              {{ getMoveNumber(row - 1, col - 1) }}
            </text>
            <circle
              v-if="!board[row - 1][col - 1]"
              :cx="col * cellSize"
              :cy="row * cellSize"
              :r="clickRadius"
              fill="transparent"
              @click="handleClick(row - 1, col - 1)"
              style="cursor:pointer;pointer-events: auto;"
            />
          </g>
        </g>
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';


interface LastMove {
  row: number
  col: number
}

interface Move {
  row: number
  col: number
  color: string
}

const props = defineProps<{
  size?: number
  board: string[][]
  lastMove?: LastMove | null
  moves?: Move[]
  onCellClick?: (row: number, col: number) => void
  showCoordinates?: boolean
  highlightMove?: { row: number; col: number } | null
}>()

const cellSize = 32
const pieceRadius = 12
const redDotRadius = 4
const clickRadius = 14
const size = props.size ?? 15
const boardSize = (size + 1) * cellSize
const preview = ref<{ row: number; col: number } | null>(null)

// 坐标标记
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

// 定义五子棋标准星位点（天元和四个角星）
const starPoints = [
  { row: 3, col: 3 },   // 左上星位
  { row: 3, col: 11 },  // 右上星位
  { row: 7, col: 7 },   // 天元（中心点）
  { row: 11, col: 3 },  // 左下星位
  { row: 11, col: 11 }, // 右下星位
]

function handleClick(row: number, col: number) {
  if (!preview.value || preview.value.row !== row || preview.value.col !== col) {
    preview.value = { row, col }
    return
  }
  preview.value = null
  if (props.onCellClick) props.onCellClick(row, col)
}

function isLastMove(row: number, col: number) {
  return props.lastMove?.row === row && props.lastMove?.col === col
}

function isHighlightMove(row: number, col: number) {
  return props.highlightMove?.row === row && props.highlightMove?.col === col
}

function getMoveNumber(row: number, col: number): number {
  if (!props.moves) return 0
  
  const moveIndex = props.moves.findIndex(move => move.row === row && move.col === col)
  return moveIndex >= 0 ? moveIndex + 1 : 0
}
</script>

<style scoped>
.board {
  background: #DAA06D;
  border: 1px solid #a97c50;
  width: 512px;
  height: 512px;
  margin: 0 auto;
  box-shadow: 0 2px 8px #bfa27a;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events:none;
}
.piece-svg.black {
  fill: #222;
  stroke: #111;
}
.piece-svg.red, .piece-svg.white {
  fill: #fff;
  stroke: #bbb;
}
.piece-svg.highlight {
  stroke: #00ff00;
  stroke-width: 3;
}
.red-dot-svg {
  fill: #e44;
  stroke: #c00;
}
.preview-piece-svg {
  fill: none;
  stroke: #2196f3;
  stroke-width: 2;
  stroke-dasharray: 4 2;
}

.move-number {
  font-size: 10px;
  font-weight: bold;
  fill: #ff0000;
  pointer-events: none;
  user-select: none;
}

.coordinate-label {
  font-size: 12px;
  font-weight: bold;
  fill: #333;
  pointer-events: none;
  user-select: none;
}
</style>
