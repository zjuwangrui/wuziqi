<template>
  <div class="game-replay">
    <div class="replay-container">
      <!-- 顶部标题栏 -->
      <div class="replay-header">
        <div class="game-info">
          <h2 class="game-title">{{ gameRecord.name }}</h2>
          <div class="game-meta">
            <span class="final-result" :class="getResultClass()">{{ getFinalResult() }}</span>
            <span class="total-moves">共 {{ gameRecord.moves.length }} 步</span>
            <span class="game-duration">用时 {{ formatDuration(gameRecord.duration) }}</span>
          </div>
        </div>
        <div class="header-actions">
          <button @click="toggleEditMode" class="edit-btn" :class="{ active: editMode }">
            {{ editMode ? '退出编辑' : '编辑棋局' }}
          </button>
          <button @click="$emit('back')" class="back-btn">返回列表</button>
        </div>
      </div>

      <div class="main-content">
        <!-- 左侧控制面板 -->
        <div class="control-panel">
          <!-- 步数控制 -->
          <div class="move-controls">
            <h3>步数控制</h3>
            <div class="step-info">
              <span>当前: {{ currentMoveIndex + 1 }} / {{ gameRecord.moves.length }}</span>
            </div>
            <div class="control-buttons">
              <button @click="goToStart" class="control-btn" :disabled="currentMoveIndex < 0">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 6L6 6"/>
                  <path d="M6 6l6 6 6-6"/>
                </svg>
                开局
              </button>
              <button @click="previousMove" class="control-btn" :disabled="currentMoveIndex < 0">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M15 18l-6-6 6-6"/>
                </svg>
                上一步
              </button>
              <button @click="nextMove" class="control-btn" :disabled="currentMoveIndex >= gameRecord.moves.length - 1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M9 18l6-6-6-6"/>
                </svg>
                下一步
              </button>
              <button @click="goToEnd" class="control-btn" :disabled="currentMoveIndex >= gameRecord.moves.length - 1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M6 18L18 18"/>
                  <path d="M18 18l-6-6-6 6"/>
                </svg>
                终局
              </button>
            </div>
            
            <!-- 自动播放控制 -->
            <div class="auto-play">
              <button @click="toggleAutoPlay" class="auto-play-btn" :class="{ active: isAutoPlaying }">
                <svg v-if="!isAutoPlaying" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M8 5v14l11-7z"/>
                </svg>
                <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="6" y="4" width="4" height="16"/>
                  <rect x="14" y="4" width="4" height="16"/>
                </svg>
                {{ isAutoPlaying ? '暂停' : '自动播放' }}
              </button>
              <div class="speed-control">
                <label>播放速度:</label>
                <select v-model="playSpeed">
                  <option value="2000">慢速</option>
                  <option value="1000">正常</option>
                  <option value="500">快速</option>
                </select>
              </div>
            </div>
          </div>

          <!-- 编辑控制 -->
          <div v-if="editMode" class="edit-controls">
            <h3>编辑模式</h3>
            <div class="edit-info">
              <p>当前轮次: <span :class="currentTurn === 'black' ? 'black-text' : 'white-text'">{{ currentTurn === 'black' ? '黑棋' : '白棋' }}</span></p>
              <p>已修改: {{ hasChanges ? '是' : '否' }}</p>
            </div>
            <div class="edit-actions">
              <button @click="resetToOriginal" class="reset-btn" :disabled="!hasChanges">重置修改</button>
              <button @click="saveAsNew" class="save-new-btn" :disabled="!hasChanges">另存新局</button>
              <button @click="saveOverwrite" class="save-btn" :disabled="!hasChanges">保存覆盖</button>
            </div>
          </div>

          <!-- 棋局信息 -->
          <div class="game-details">
            <h3>棋局详情</h3>
            <div class="detail-item">
              <span class="label">开始时间:</span>
              <span class="value">{{ formatDateTime(gameRecord.startTime) }}</span>
            </div>
            <div class="detail-item">
              <span class="label">结束时间:</span>
              <span class="value">{{ formatDateTime(gameRecord.endTime) }}</span>
            </div>
            <div class="detail-item">
              <span class="label">创建时间:</span>
              <span class="value">{{ formatDateTime(gameRecord.createdAt) }}</span>
            </div>
            <div v-if="gameRecord.updatedAt !== gameRecord.createdAt" class="detail-item">
              <span class="label">修改时间:</span>
              <span class="value">{{ formatDateTime(gameRecord.updatedAt) }}</span>
            </div>
          </div>
        </div>

        <!-- 中间棋盘区域 -->
        <div class="board-area">
          <div class="current-info">
            <span v-if="!editMode && currentMoveIndex >= 0" class="move-info">
              第 {{ currentMoveIndex + 1 }} 步: {{ getCurrentMoveInfo() }}
            </span>
            <span v-else-if="editMode" class="edit-info">
              编辑模式 - 点击空白处下棋
            </span>
            <span v-else class="start-info">
              开局状态
            </span>
          </div>
          <Board 
            :size="15" 
            :board="gameState.board" 
            :lastMove="gameState.lastMove" 
            :moves="gameState.moves"
            :onCellClick="editMode ? handleCellClick : undefined"
            :highlightMove="!editMode && currentMoveIndex >= 0 ? gameRecord.moves[currentMoveIndex] : null"
            :showCoordinates="true"
          />
        </div>

        <!-- 右侧移动列表 -->
        <div class="moves-panel">
          <h3>着法记录</h3>
          <div class="moves-list">
            <div 
              v-for="(move, index) in displayMoves" 
              :key="index"
              :class="['move-item', { 
                active: index === currentMoveIndex,
                modified: index >= originalMoveCount && editMode
              }]"
              @click="jumpToMove(index)"
            >
              <span class="move-number">{{ index + 1 }}.</span>
              <span class="move-color" :class="move.color">{{ move.color === 'black' ? '●' : '○' }}</span>
              <span class="move-pos">{{ getMovePosition(move) }}</span>
              <span class="move-time">{{ formatMoveTime(move.timestamp) }}</span>
              <button 
                v-if="editMode && index >= originalMoveCount" 
                @click.stop="deleteMove(index)"
                class="delete-move-btn"
                title="删除此步"
              >×</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 保存对话框 -->
    <div v-if="showSaveDialog" class="modal-overlay" @click="closeSaveDialog">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>{{ saveDialogTitle }}</h3>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label for="gameName">棋局名称:</label>
            <input 
              id="gameName"
              v-model="newGameName" 
              @keyup.enter="confirmSave"
              class="name-input"
              placeholder="请输入棋局名称"
              ref="nameInput"
            />
          </div>
        </div>
        <div class="modal-footer">
          <button @click="closeSaveDialog" class="modal-cancel-btn">取消</button>
          <button @click="confirmSave" class="modal-confirm-btn" :disabled="!newGameName.trim()">
            {{ saveDialogConfirmText }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive, watch, onMounted, onUnmounted, nextTick } from 'vue'
import Board from './Board.vue'
import { GameRecord, Move, GameState, GameHistoryManager } from '../utils/gameHistory'

// 生成简单的唯一ID
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9)
}

const props = defineProps<{
  gameRecord: GameRecord
}>()

const emit = defineEmits<{
  back: []
  updated: [record: GameRecord]
}>()

// 组件状态
const currentMoveIndex = ref(-1) // -1 表示开局状态
const editMode = ref(false)
const hasChanges = ref(false)
const isAutoPlaying = ref(false)
const playSpeed = ref(1000)
const autoPlayTimer = ref<number | null>(null)

// 保存对话框状态
const showSaveDialog = ref(false)
const saveDialogType = ref<'new' | 'overwrite'>('new')
const newGameName = ref('')
const nameInput = ref<HTMLInputElement>()

// 游戏状态
const gameState = reactive<GameState>({
  board: Array.from({ length: 15 }, () => Array(15).fill('')),
  moves: [],
  currentColor: 'black',
  lastMove: null,
  winner: null,
  forbidden: null,
  moveIndex: -1
})

const originalMoveCount = ref(0)

// 计算属性
const displayMoves = computed(() => {
  return editMode.value ? gameState.moves : props.gameRecord.moves
})

const currentTurn = computed(() => {
  return gameState.moves.length % 2 === 0 ? 'black' : 'white'
})

const saveDialogTitle = computed(() => {
  return saveDialogType.value === 'new' ? '另存为新棋局' : '保存覆盖'
})

const saveDialogConfirmText = computed(() => {
  return saveDialogType.value === 'new' ? '另存' : '保存'
})

// 生命周期
onMounted(() => {
  originalMoveCount.value = props.gameRecord.moves.length
  goToEnd()
})

onUnmounted(() => {
  stopAutoPlay()
})

// 监听器
watch(currentMoveIndex, (newIndex) => {
  updateGameState(newIndex)
})

watch(() => props.gameRecord, () => {
  originalMoveCount.value = props.gameRecord.moves.length
  currentMoveIndex.value = -1
  resetGameState()
  goToEnd()
}, { deep: true })

// 方法
function updateGameState(moveIndex: number) {
  if (editMode.value) return // 编辑模式下不更新游戏状态
  
  const targetMoves = props.gameRecord.moves.slice(0, moveIndex + 1)
  const newState = GameHistoryManager.replayToMove(props.gameRecord.moves, moveIndex)
  
  Object.assign(gameState, newState)
}

function resetGameState() {
  gameState.board = Array.from({ length: 15 }, () => Array(15).fill(''))
  gameState.moves = []
  gameState.currentColor = 'black'
  gameState.lastMove = null
  gameState.winner = null
  gameState.forbidden = null
  gameState.moveIndex = -1
}

function goToStart() {
  currentMoveIndex.value = -1
  stopAutoPlay()
}

function previousMove() {
  if (currentMoveIndex.value > -1) {
    currentMoveIndex.value--
    stopAutoPlay()
  }
}

function nextMove() {
  if (currentMoveIndex.value < props.gameRecord.moves.length - 1) {
    currentMoveIndex.value++
  } else {
    stopAutoPlay()
  }
}

function goToEnd() {
  currentMoveIndex.value = props.gameRecord.moves.length - 1
  stopAutoPlay()
}

function jumpToMove(index: number) {
  currentMoveIndex.value = index
  stopAutoPlay()
}

function toggleAutoPlay() {
  if (isAutoPlaying.value) {
    stopAutoPlay()
  } else {
    startAutoPlay()
  }
}

function startAutoPlay() {
  if (currentMoveIndex.value >= props.gameRecord.moves.length - 1) {
    currentMoveIndex.value = -1
  }
  
  isAutoPlaying.value = true
  autoPlayTimer.value = window.setInterval(() => {
    nextMove()
  }, playSpeed.value)
}

function stopAutoPlay() {
  isAutoPlaying.value = false
  if (autoPlayTimer.value) {
    clearInterval(autoPlayTimer.value)
    autoPlayTimer.value = null
  }
}

function toggleEditMode() {
  if (editMode.value) {
    // 退出编辑模式
    editMode.value = false
    if (hasChanges.value) {
      // 如果有修改，询问是否保存
      if (confirm('有未保存的修改，是否放弃？')) {
        resetToOriginal()
      } else {
        editMode.value = true
        return
      }
    }
    // 回到原始状态
    currentMoveIndex.value = props.gameRecord.moves.length - 1
    updateGameState(currentMoveIndex.value)
  } else {
    // 进入编辑模式
    editMode.value = true
    // 从当前步数开始编辑
    const targetMoves = props.gameRecord.moves.slice(0, currentMoveIndex.value + 1)
    gameState.moves = [...targetMoves]
    gameState.currentColor = targetMoves.length % 2 === 0 ? 'black' : 'white'
    updateBoardFromMoves()
    hasChanges.value = false
  }
}

function handleCellClick(row: number, col: number) {
  if (!editMode.value || gameState.board[row][col]) return
  
  // 在编辑模式下下棋
  const move: Move = {
    row,
    col,
    color: gameState.currentColor,
    timestamp: Date.now()
  }
  
  gameState.board[row][col] = move.color
  gameState.moves.push(move)
  gameState.lastMove = { row, col }
  gameState.currentColor = move.color === 'black' ? 'white' : 'black'
  hasChanges.value = true
}

function deleteMove(index: number) {
  if (!editMode.value || index < originalMoveCount.value) return
  
  gameState.moves.splice(index, 1)
  updateBoardFromMoves()
  hasChanges.value = true
}

function updateBoardFromMoves() {
  gameState.board = Array.from({ length: 15 }, () => Array(15).fill(''))
  gameState.lastMove = null
  
  for (const move of gameState.moves) {
    gameState.board[move.row][move.col] = move.color
    gameState.lastMove = { row: move.row, col: move.col }
  }
  
  gameState.currentColor = gameState.moves.length % 2 === 0 ? 'black' : 'white'
}

function resetToOriginal() {
  if (!editMode.value) return
  
  const targetMoves = props.gameRecord.moves.slice(0, currentMoveIndex.value + 1)
  gameState.moves = [...targetMoves]
  updateBoardFromMoves()
  hasChanges.value = false
}

function saveAsNew() {
  saveDialogType.value = 'new'
  newGameName.value = `${props.gameRecord.name}_副本`
  showSaveDialog.value = true
  nextTick(() => {
    nameInput.value?.focus()
    nameInput.value?.select()
  })
}

function saveOverwrite() {
  saveDialogType.value = 'overwrite'
  newGameName.value = props.gameRecord.name
  showSaveDialog.value = true
  nextTick(() => {
    nameInput.value?.focus()
    nameInput.value?.select()
  })
}

function closeSaveDialog() {
  showSaveDialog.value = false
  newGameName.value = ''
}

function confirmSave() {
  if (!newGameName.value.trim()) return
  
  const now = Date.now()
  const newRecord: GameRecord = {
    ...props.gameRecord,
    id: saveDialogType.value === 'new' ? generateId() : props.gameRecord.id,
    name: newGameName.value.trim(),
    moves: [...gameState.moves],
    endTime: now,
    updatedAt: now
  }
  
  // 如果是新棋局，更新创建时间
  if (saveDialogType.value === 'new') {
    newRecord.createdAt = now
  }
  
  GameHistoryManager.saveRecord(newRecord)
  emit('updated', newRecord)
  
  hasChanges.value = false
  closeSaveDialog()
  
  if (saveDialogType.value === 'overwrite') {
    // 如果是覆盖保存，更新原始移动数量
    originalMoveCount.value = gameState.moves.length
  }
}

// 辅助方法
function getResultClass(): string {
  if (props.gameRecord.winner) {
    return props.gameRecord.winner.includes('黑棋') ? 'black-win' : 'white-win'
  }
  if (props.gameRecord.forbidden) {
    return 'forbidden'
  }
  return 'draw'
}

function getFinalResult(): string {
  if (props.gameRecord.winner) return props.gameRecord.winner
  if (props.gameRecord.forbidden) return props.gameRecord.forbidden
  return '未完成'
}

function formatDuration(duration: number): string {
  const seconds = Math.floor(duration / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  
  if (hours > 0) {
    return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`
  } else {
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`
  }
}

function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
}

function getCurrentMoveInfo(): string {
  if (currentMoveIndex.value < 0 || currentMoveIndex.value >= props.gameRecord.moves.length) return ''
  
  const move = props.gameRecord.moves[currentMoveIndex.value]
  const colorText = move.color === 'black' ? '黑棋' : '白棋'
  const position = getMovePosition(move)
  
  return `${colorText} ${position}`
}

function getMovePosition(move: Move): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  return `${letters[move.col]}${15 - move.row}`
}

function formatMoveTime(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
}
</script>

<style scoped>
.game-replay {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 1rem;
}

.replay-container {
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.1);
  overflow: hidden;
}

.replay-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 1.5rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.game-title {
  margin: 0 0 0.5rem 0;
  font-size: 1.5rem;
}

.game-meta {
  display: flex;
  gap: 1rem;
  font-size: 0.9rem;
  opacity: 0.9;
}

.final-result {
  padding: 0.25rem 0.75rem;
  border-radius: 12px;
  font-weight: 500;
}

.final-result.black-win {
  background: rgba(0,0,0,0.8);
}

.final-result.white-win {
  background: rgba(255,255,255,0.9);
  color: #333;
}

.final-result.forbidden {
  background: rgba(220,53,69,0.8);
}

.header-actions {
  display: flex;
  gap: 0.75rem;
}

.edit-btn, .back-btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 6px;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.3s;
}

.edit-btn {
  background: rgba(255,255,255,0.2);
  color: white;
  border: 1px solid rgba(255,255,255,0.3);
}

.edit-btn:hover {
  background: rgba(255,255,255,0.3);
}

.edit-btn.active {
  background: #28a745;
  border-color: #28a745;
}

.back-btn {
  background: rgba(255,255,255,0.9);
  color: #667eea;
}

.back-btn:hover {
  background: white;
}

.main-content {
  display: flex;
  gap: 1.5rem;
  padding: 1.5rem;
  align-items: flex-start;
}

.control-panel {
  width: 280px;
  flex-shrink: 0;
}

.move-controls, .edit-controls, .game-details {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 1.25rem;
  margin-bottom: 1.5rem;
}

.move-controls h3, .edit-controls h3, .game-details h3 {
  margin: 0 0 1rem 0;
  color: #333;
  font-size: 1.1rem;
}

.step-info {
  margin-bottom: 1rem;
  padding: 0.75rem;
  background: white;
  border-radius: 6px;
  text-align: center;
  font-weight: 500;
  color: #667eea;
}

.control-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.control-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.75rem;
  border: 1px solid #dee2e6;
  border-radius: 6px;
  background: white;
  color: #495057;
  cursor: pointer;
  transition: all 0.3s;
  font-size: 0.85rem;
}

.control-btn:not(:disabled):hover {
  background: #667eea;
  color: white;
  border-color: #667eea;
}

.control-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.auto-play {
  border-top: 1px solid #dee2e6;
  padding-top: 1rem;
}

.auto-play-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #dee2e6;
  border-radius: 6px;
  background: white;
  cursor: pointer;
  transition: all 0.3s;
  justify-content: center;
  margin-bottom: 0.75rem;
}

.auto-play-btn.active {
  background: #dc3545;
  color: white;
  border-color: #dc3545;
}

.auto-play-btn:not(.active):hover {
  background: #28a745;
  color: white;
  border-color: #28a745;
}

.speed-control {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
}

.speed-control select {
  flex: 1;
  padding: 0.5rem;
  border: 1px solid #dee2e6;
  border-radius: 4px;
}

.edit-info {
  background: white;
  padding: 0.75rem;
  border-radius: 6px;
  margin-bottom: 1rem;
}

.black-text {
  color: #333;
  font-weight: bold;
}

.white-text {
  color: #666;
  font-weight: bold;
}

.edit-actions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.reset-btn, .save-new-btn, .save-btn {
  padding: 0.75rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
  font-size: 0.9rem;
}

.reset-btn {
  background: #6c757d;
  color: white;
}

.reset-btn:hover:not(:disabled) {
  background: #5a6268;
}

.save-new-btn {
  background: #17a2b8;
  color: white;
}

.save-new-btn:hover:not(:disabled) {
  background: #138496;
}

.save-btn {
  background: #28a745;
  color: white;
}

.save-btn:hover:not(:disabled) {
  background: #218838;
}

.reset-btn:disabled, .save-new-btn:disabled, .save-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  padding: 0.5rem 0;
  border-bottom: 1px solid #eee;
  font-size: 0.9rem;
}

.detail-item:last-child {
  border-bottom: none;
}

.label {
  color: #666;
}

.value {
  color: #333;
  font-weight: 500;
}

.board-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}

.current-info {
  padding: 0.75rem 1.5rem;
  background: #f8f9fa;
  border-radius: 8px;
  color: #495057;
  font-weight: 500;
  min-height: 1.5rem;
  display: flex;
  align-items: center;
}

.moves-panel {
  width: 240px;
  flex-shrink: 0;
}

.moves-panel h3 {
  margin: 0 0 1rem 0;
  color: #333;
  font-size: 1.1rem;
}

.moves-list {
  max-height: 60vh;
  overflow-y: auto;
  background: #f8f9fa;
  border-radius: 8px;
  padding: 0.5rem;
}

.move-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  margin-bottom: 0.25rem;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
  font-size: 0.9rem;
  position: relative;
}

.move-item:hover {
  background: rgba(102, 126, 234, 0.1);
}

.move-item.active {
  background: #667eea;
  color: white;
}

.move-item.modified {
  background: rgba(40, 167, 69, 0.1);
  border-left: 3px solid #28a745;
}

.move-number {
  font-weight: 500;
  min-width: 2rem;
}

.move-color {
  font-size: 1.2rem;
}

.move-color.black {
  color: #333;
}

.move-color.white {
  color: #666;
}

.move-pos {
  flex: 1;
  font-weight: 500;
}

.move-time {
  font-size: 0.8rem;
  opacity: 0.7;
}

.delete-move-btn {
  position: absolute;
  right: 0.25rem;
  top: 50%;
  transform: translateY(-50%);
  width: 1.5rem;
  height: 1.5rem;
  border: none;
  border-radius: 50%;
  background: #dc3545;
  color: white;
  cursor: pointer;
  font-size: 0.8rem;
  display: none;
  align-items: center;
  justify-content: center;
}

.move-item:hover .delete-move-btn {
  display: flex;
}

/* 模态框样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  max-width: 400px;
  width: 90%;
}

.modal-header {
  padding: 1.5rem 1.5rem 0;
}

.modal-header h3 {
  margin: 0;
  color: #333;
}

.modal-body {
  padding: 1rem 1.5rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  color: #333;
  font-weight: 500;
}

.name-input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  outline: none;
}

.name-input:focus {
  border-color: #667eea;
  box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.2);
}

.modal-footer {
  padding: 0 1.5rem 1.5rem;
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
}

.modal-cancel-btn, .modal-confirm-btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.3s;
}

.modal-cancel-btn {
  background: #f8f9fa;
  color: #666;
  border: 1px solid #dee2e6;
}

.modal-cancel-btn:hover {
  background: #e9ecef;
}

.modal-confirm-btn {
  background: #667eea;
  color: white;
}

.modal-confirm-btn:hover:not(:disabled) {
  background: #5a6fd8;
}

.modal-confirm-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 滚动条样式 */
.moves-list::-webkit-scrollbar {
  width: 6px;
}

.moves-list::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.moves-list::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.moves-list::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}

/* 移动端适配 */
@media (max-width: 1200px) {
  .main-content {
    flex-direction: column;
  }
  
  .control-panel, .moves-panel {
    width: 100%;
  }
  
  .game-meta {
    flex-direction: column;
    gap: 0.5rem;
  }
  
  .replay-header {
    flex-direction: column;
    gap: 1rem;
    text-align: center;
  }
}

@media (max-width: 768px) {
  .game-replay {
    padding: 0.5rem;
  }
  
  .main-content {
    padding: 1rem;
    gap: 1rem;
  }
  
  .control-buttons {
    grid-template-columns: 1fr;
  }
  
  .edit-actions {
    flex-direction: row;
    flex-wrap: wrap;
  }
  
  .modal-content {
    width: 95%;
    margin: 1rem;
  }
}
</style>
