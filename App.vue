<template>
  <div class="app">
    <!-- 连接面板 -->
    <div v-if="!connected" class="connection-panel">
      <h2>五子棋双人对战</h2>
      <div class="connection-options">
        <div class="option">
          <h3>创建房间</h3>
          <button @click="createRoom" :disabled="loading">{{ loading ? '创建中...' : '创建房间' }}</button>
          <div v-if="myId" class="room-id">房间号：{{ myId }}</div>
        </div>
        <div class="option">
          <h3>加入房间</h3>
          <input v-model="roomId" placeholder="输入房间号" />
          <button @click="joinRoom" :disabled="!roomId || loading">{{ loading ? '连接中...' : '加入房间' }}</button>
        </div>
      </div>
      <div v-if="error" class="error">{{ error }}</div>
    </div>

    <!-- 游戏界面 -->
    <div v-else class="game-container">
      <div class="game-header">
        <div class="room-info">房间号：{{ myId || roomId }} | 我是：{{ myColor === 'black' ? '黑棋' : '白棋' }}</div>
        <div class="connection-status">{{ peer ? '已连接' : '等待对手...' }}</div>
      </div>
      
      <div v-if="winner || forbidden" class="result-bar">
        <span v-if="winner">{{ winner }}</span>
        <span v-else>{{ forbidden }}</span>
      </div>
      
      <div class="main-content">
        <div class="game-board">
          <InfoBar :currentColor="currentColor" />
          <Board :size="size" :board="board" :lastMove="lastMove" :onCellClick="handleCellClick" />
        </div>
        <MoveList :moves="moves" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import Peer from 'peerjs'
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

// 游戏状态
const size = 15
const board = ref<string[][]>(Array.from({ length: size }, () => Array(size).fill('')))
const moves = ref<Move[]>([])
const currentColor = ref<'black' | 'white'>('black')
const lastMove = ref<LastMove | null>(null)
const winner = ref<string | null>(null)
const forbidden = ref<string | null>(null)

// 连接状态
const connected = ref(false)
const loading = ref(false)
const error = ref('')
const myId = ref('')
const roomId = ref('')
const myColor = ref<'black' | 'white' | null>(null)

// PeerJS 相关
const peer = ref<any>(null)
const conn = ref<any>(null)

// 创建房间（作为主机）
function createRoom() {
  loading.value = true
  error.value = ''
  
  try {
    peer.value = new Peer()
    
    peer.value.on('open', (id: string) => {
      myId.value = id
      myColor.value = 'black' // 房主默认黑棋
      connected.value = true
      loading.value = false
      console.log('房间创建成功，房间号：', id)
    })
    
    peer.value.on('connection', (connection: any) => {
      conn.value = connection
      console.log('对手已连接')
      
      connection.on('data', (data: any) => {
        handleRemoteMove(data)
      })
    })
    
    peer.value.on('error', (err: any) => {
      error.value = '创建房间失败：' + err.message
      loading.value = false
      console.error('PeerJS 错误：', err)
    })
  } catch (err: any) {
    error.value = '创建房间失败：' + err.message
    loading.value = false
  }
}

// 加入房间
function joinRoom() {
  if (!roomId.value) return
  
  loading.value = true
  error.value = ''
  
  try {
    peer.value = new Peer()
    
    peer.value.on('open', () => {
      conn.value = peer.value.connect(roomId.value)
      myColor.value = 'white' // 加入者默认白棋
      
      conn.value.on('open', () => {
        connected.value = true
        loading.value = false
        console.log('成功连接到房间：', roomId.value)
      })
      
      conn.value.on('data', (data: any) => {
        handleRemoteMove(data)
      })
      
      conn.value.on('error', (err: any) => {
        error.value = '连接失败：' + err.message
        loading.value = false
      })
    })
    
    peer.value.on('error', (err: any) => {
      error.value = '连接失败：' + err.message
      loading.value = false
      console.error('PeerJS 错误：', err)
    })
  } catch (err: any) {
    error.value = '连接失败：' + err.message
    loading.value = false
  }
}

// 处理对手的棋步
function handleRemoteMove(data: any) {
  console.log('收到对手棋步：', data)
  
  if (data.type === 'move') {
    board.value[data.row][data.col] = data.color
    moves.value.push({ row: data.row, col: data.col, color: data.color })
    lastMove.value = { row: data.row, col: data.col }
    
    // 切换轮次
    currentColor.value = currentColor.value === 'black' ? 'white' : 'black'
    
    // 检查胜负
    const result = checkWinAndForbidden(data.row, data.col, data.color)
    if (result.winner) {
      winner.value = result.winner
    } else if (result.forbidden) {
      forbidden.value = result.forbidden
    }
  }
}

// 点击棋盘
function handleCellClick(row: number, col: number) {
  console.log(`点击棋盘位置: (${row}, ${col})`)
  
  if (!connected.value || !myColor.value) {
    console.log('无法下棋：未连接或未分配身份')
    return
  }
  if (board.value[row][col] || winner.value) {
    console.log('无法下棋：位置已有棋子或游戏已结束')
    return
  }
  if (currentColor.value !== myColor.value) {
    console.log('无法下棋：不是你的回合')
    return
  }
  
  // 下棋
  board.value[row][col] = currentColor.value
  moves.value.push({ row, col, color: currentColor.value })
  lastMove.value = { row, col }
  
  // 发送给对手
  const moveData = { 
    type: 'move', 
    row, 
    col, 
    color: currentColor.value
  }
  conn.value?.send(moveData)
  console.log('发送棋步给对手：', moveData)
  
  // 检查胜负
  const result = checkWinAndForbidden(row, col, currentColor.value)
  if (result.winner) {
    winner.value = result.winner
  } else if (result.forbidden) {
    forbidden.value = result.forbidden
  } else {
    // 切换轮次
    currentColor.value = currentColor.value === 'black' ? 'white' : 'black'
  }
}

// 胜负和禁手判断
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
    
    // 向正方向检查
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
    
    // 向负方向检查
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

// 清理资源
onUnmounted(() => {
  peer.value?.destroy()
})
</script>

<style scoped>
.app {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: 'Arial', sans-serif;
}

.connection-panel {
  background: white;
  border-radius: 12px;
  padding: 2rem;
  box-shadow: 0 10px 30px rgba(0,0,0,0.2);
  max-width: 500px;
  width: 100%;
}

.connection-panel h2 {
  text-align: center;
  color: #333;
  margin-bottom: 2rem;
}

.connection-options {
  display: grid;
  gap: 2rem;
}

.option {
  text-align: center;
}

.option h3 {
  color: #555;
  margin-bottom: 1rem;
}

.option input {
  width: 100%;
  padding: 0.8rem;
  margin-bottom: 1rem;
  border: 2px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
}

.option button {
  background: #667eea;
  color: white;
  border: none;
  padding: 0.8rem 2rem;
  border-radius: 6px;
  font-size: 1rem;
  cursor: pointer;
  transition: background 0.3s;
}

.option button:hover:not(:disabled) {
  background: #5a6fd8;
}

.option button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.room-id {
  margin-top: 1rem;
  padding: 0.5rem;
  background: #f0f8ff;
  border-radius: 4px;
  font-weight: bold;
  color: #333;
}

.error {
  color: #e74c3c;
  text-align: center;
  margin-top: 1rem;
  padding: 0.5rem;
  background: #fdf2f2;
  border-radius: 4px;
}

.game-container {
  background: white;
  border-radius: 12px;
  padding: 1.5rem;
  box-shadow: 0 10px 30px rgba(0,0,0,0.2);
  max-width: 900px;
  width: 100%;
}

.game-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #eee;
}

.room-info {
  font-weight: bold;
  color: #333;
}

.connection-status {
  color: #27ae60;
  font-weight: bold;
}

.result-bar {
  text-align: center;
  padding: 1rem;
  margin-bottom: 1rem;
  background: #ffeaa7;
  border-radius: 6px;
  font-size: 1.2rem;
  font-weight: bold;
  color: #d63031;
}

.main-content {
  display: flex;
  gap: 2rem;
  align-items: flex-start;
}

.game-board {
  flex: 1;
}

@media (max-width: 768px) {
  .main-content {
    flex-direction: column;
  }
  
  .connection-panel {
    margin: 1rem;
    padding: 1.5rem;
  }
  
  .game-container {
    margin: 1rem;
    padding: 1rem;
  }
}
</style>
