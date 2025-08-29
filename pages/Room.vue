<template>
  <div class="room">
    <!-- 等待连接状态 -->
    <div v-if="!bothPlayersConnected" class="waiting-container">
      <div class="waiting-card">
        <h2>房间 {{ roomId }}</h2>
        
        <!-- 房主等待对方加入 -->
        <div v-if="isHost && !opponentConnected" class="host-waiting">
          <div class="loading-spinner"></div>
          <h3>等待对手加入...</h3>
          <p>分享下面的链接给朋友:</p>
          <div class="share-section">
            <div class="share-url">{{ shareUrl }}</div>
            <button @click="copyUrl" class="copy-btn">
              {{ urlCopied ? '已复制!' : '复制链接' }}
            </button>
          </div>
          <p class="room-id-info">或者让朋友输入房间号: <strong>{{ roomId }}</strong></p>
        </div>
        
        <!-- 客人连接中 -->
        <div v-else-if="!isHost && !connected" class="guest-connecting">
          <div class="loading-spinner"></div>
          <h3>正在连接到房间...</h3>
          <p>房间号: {{ roomId }}</p>
        </div>
        
        <!-- 双方已连接，自动开始游戏或显示开始按钮 -->
        <div v-else-if="connected && opponentConnected && !gameStarted" class="ready-state">
          <div class="players-status">
            <div class="player-card">
              <div class="player-avatar black"></div>
              <span>黑棋 (房主)</span>
            </div>
            <div class="vs">VS</div>
            <div class="player-card">
              <div class="player-avatar white"></div>
              <span>白棋 (客人)</span>
            </div>
          </div>
          <div v-if="isHost">
            <button @click="startGame" class="start-game-btn">开始游戏</button>
          </div>
          <div v-else>
            <p>等待房主开始游戏...</p>
          </div>
        </div>
        
        <!-- 错误状态 -->
        <div v-if="error" class="error-message">
          {{ error }}
        </div>
        
        <button @click="goHome" class="back-btn">返回首页</button>
      </div>
    </div>
    
    <!-- 游戏界面 -->
    <div v-else class="game-container">
      <div class="game-header">
        <div class="room-info">
          房间号: {{ roomId }} | 我是: {{ myColor === 'black' ? '黑棋' : '白棋' }}
        </div>
        <div class="game-status">
          <span v-if="winner || forbidden" class="game-result">
            {{ winner || forbidden }}
          </span>
          <span v-else class="current-turn">
            当前轮次: {{ currentColor === 'black' ? '黑棋' : '白棋' }}
          </span>
        </div>
        <button @click="resetGame" class="reset-btn">重新开始</button>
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
import { ref, onMounted, onUnmounted, computed } from 'vue'
// @ts-ignore
import { useRoute, useRouter } from 'vue-router'
// @ts-ignore
import { io } from 'socket.io-client'
import Board from '../components/Board.vue'
import MoveList from '../components/MoveList.vue'
import InfoBar from '../components/InfoBar.vue'

interface Move {
  row: number
  col: number
  color: string
}

interface LastMove {
  row: number
  col: number
}

interface GameMessage {
  type: 'move' | 'start' | 'reset'
  row?: number
  col?: number
  color?: 'black' | 'white'
}

const route = useRoute()
const router = useRouter()

// 路由参数
const roomId = route.params.roomId as string
const isHost = computed(() => route.query.host === 'true')

// 连接状态
const connected = ref(false)
const opponentConnected = ref(false)
const bothPlayersConnected = computed(() => connected.value && opponentConnected.value && gameStarted.value)
const gameStarted = ref(false)
const error = ref('')
const urlCopied = ref(false)
const connectionTimeout = ref<number | null>(null)

// 游戏状态
const size = 15
const board = ref<string[][]>(Array.from({ length: size }, () => Array(size).fill('')))
const moves = ref<Move[]>([])
const currentColor = ref<'black' | 'white'>('black')
const lastMove = ref<LastMove | null>(null)
const winner = ref<string | null>(null)
const forbidden = ref<string | null>(null)
const myColor = ref<'black' | 'white' | null>(null)

// Socket.IO 相关
const socket = ref<any>(null)

// 分享链接
const shareUrl = computed(() => {
  return `${window.location.origin}/room/${roomId}`
})



onMounted(() => {
  if (!roomId) {
    error.value = '无效的房间号'
    return
  }
  
  console.log('开始初始化连接...')
  initializeConnection()
})

function initializeConnection() {
  try {
    // 连接到 Socket.IO 服务器
    socket.value = io('http://localhost:3001')
    
    // 设置连接事件监听
    socket.value.on('connect', () => {
      console.log('连接到服务器成功')
      connected.value = true
      
      if (isHost.value) {
        createRoom()
      } else {
        joinRoom()
      }
    })
    
    socket.value.on('disconnect', () => {
      console.log('与服务器断开连接')
      connected.value = false
      opponentConnected.value = false
    })
    
    socket.value.on('connect_error', (err: any) => {
      console.error('连接服务器失败:', err)
      error.value = '无法连接到游戏服务器，请确保服务器正在运行'
    })
    
    // 游戏相关事件监听
    setupGameEventListeners()
    
  } catch (err) {
    error.value = '连接失败: ' + (err instanceof Error ? err.message : '未知错误')
  }
}

function setupGameEventListeners() {
  if (!socket.value) return
  
  // 玩家加入事件
  socket.value.on('player-joined', (playerId: string) => {
    console.log('有玩家加入:', playerId)
    opponentConnected.value = true
  })
  
  // 游戏开始事件
  socket.value.on('game-started', () => {
    console.log('游戏开始')
    gameStarted.value = true
  })
  
  // 棋步事件
  socket.value.on('move-made', (data: any) => {
    console.log('收到棋步:', data)
    handleRemoteMove(data.row, data.col, data.color)
    currentColor.value = data.currentColor
    lastMove.value = data.lastMove
    if (data.winner) winner.value = data.winner
    if (data.forbidden) forbidden.value = data.forbidden
  })
  
  // 游戏重置事件
  socket.value.on('game-reset', () => {
    console.log('游戏重置')
    resetGameState()
  })
  
  // 房主离开事件
  socket.value.on('host-left', () => {
    console.log('房主离开')
    error.value = '房主已离开房间'
    opponentConnected.value = false
  })
  
  // 客人离开事件
  socket.value.on('guest-left', () => {
    console.log('客人离开')
    opponentConnected.value = false
    gameStarted.value = false
  })
}

function createRoom() {
  myColor.value = 'black'
  
  socket.value.emit('create-room', roomId, (response: any) => {
    if (response.success) {
      console.log('房间创建成功:', roomId)
    } else {
      console.error('创建房间失败:', response.error)
      error.value = response.error
    }
  })
}

function joinRoom() {
  myColor.value = 'white'
  
  // 设置连接超时
  connectionTimeout.value = window.setTimeout(() => {
    if (!opponentConnected.value) {
      error.value = '连接超时，请检查房间号是否正确'
    }
  }, 15000)
  
  socket.value.emit('join-room', roomId, (response: any) => {
    if (connectionTimeout.value) {
      clearTimeout(connectionTimeout.value)
      connectionTimeout.value = null
    }
    
    if (response.success) {
      console.log('成功加入房间:', roomId)
      opponentConnected.value = true
    } else {
      console.error('加入房间失败:', response.error)
      error.value = response.error
    }
  })
}

function startGame() {
  socket.value.emit('start-game', roomId, (response: any) => {
    if (response.success) {
      gameStarted.value = true
      console.log('游戏开始')
    } else {
      console.error('开始游戏失败:', response.error)
      error.value = response.error
    }
  })
}

function handleCellClick(row: number, col: number) {
  console.log('点击棋盘:', { row, col })
  console.log('游戏状态:', { gameStarted: gameStarted.value, myColor: myColor.value, currentColor: currentColor.value })
  console.log('棋盘状态:', { cell: board.value[row][col], winner: winner.value })
  
  if (!gameStarted.value || !myColor.value) {
    console.log('无法下棋: 游戏未开始或颜色未分配')
    return
  }
  if (board.value[row][col] || winner.value) {
    console.log('无法下棋: 位置已有棋子或游戏已结束')
    return
  }
  if (currentColor.value !== myColor.value) {
    console.log('无法下棋: 不是你的回合，当前轮次:', currentColor.value, '我的颜色:', myColor.value)
    return
  }
  
  // 发送下棋请求到服务器
  socket.value.emit('make-move', {
    roomId,
    row,
    col,
    color: currentColor.value
  }, (response: any) => {
    if (response.success) {
      console.log('下棋成功')
      // 本地更新会通过 move-made 事件处理
    } else {
      console.error('下棋失败:', response.error)
      error.value = response.error
    }
  })
}

function handleRemoteMove(row: number, col: number, color: 'black' | 'white') {
  board.value[row][col] = color
  moves.value.push({ row, col, color })
  lastMove.value = { row, col }
  
  // 检查胜负
  const result = checkWinAndForbidden(row, col, color)
  if (result.winner) {
    winner.value = result.winner
  } else if (result.forbidden) {
    forbidden.value = result.forbidden
  } else {
    currentColor.value = currentColor.value === 'black' ? 'white' : 'black'
  }
}

function resetGame() {
  socket.value.emit('reset-game', roomId, (response: any) => {
    if (response.success) {
      console.log('游戏重置成功')
      // 本地重置会通过 game-reset 事件处理
    } else {
      console.error('重置游戏失败:', response.error)
      error.value = response.error
    }
  })
}

function resetGameState() {
  board.value = Array.from({ length: size }, () => Array(size).fill(''))
  moves.value = []
  currentColor.value = 'black'
  lastMove.value = null
  winner.value = null
  forbidden.value = null
}

function copyUrl() {
  // 检查 clipboard API 是否可用
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareUrl.value).then(() => {
      urlCopied.value = true
      setTimeout(() => {
        urlCopied.value = false
      }, 2000)
    }).catch(err => {
      console.error('复制失败:', err)
      fallbackCopyText(shareUrl.value)
    })
  } else {
    // 兼容旧浏览器的复制方法
    fallbackCopyText(shareUrl.value)
  }
}

// 兼容性复制函数
function fallbackCopyText(text: string) {
  const textArea = document.createElement('textarea')
  textArea.value = text
  textArea.style.position = 'fixed'
  textArea.style.top = '0'
  textArea.style.left = '0'
  textArea.style.width = '2em'
  textArea.style.height = '2em'
  textArea.style.padding = '0'
  textArea.style.border = 'none'
  textArea.style.outline = 'none'
  textArea.style.boxShadow = 'none'
  textArea.style.background = 'transparent'
  document.body.appendChild(textArea)
  textArea.focus()
  textArea.select()
  
  try {
    const successful = document.execCommand('copy')
    if (successful) {
      urlCopied.value = true
      setTimeout(() => {
        urlCopied.value = false
      }, 2000)
    } else {
      console.error('复制失败')
    }
  } catch (err) {
    console.error('复制失败:', err)
  }
  
  document.body.removeChild(textArea)
}

function goHome() {
  router.push('/')
}

// 胜负判断逻辑已移到服务器端处理

onUnmounted(() => {
  if (connectionTimeout.value) {
    clearTimeout(connectionTimeout.value)
  }
  if (socket.value) {
    socket.value.disconnect()
  }
})
</script>

<style scoped>
.room {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 1rem;
}

.waiting-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}

.waiting-card {
  background: white;
  border-radius: 16px;
  padding: 3rem;
  box-shadow: 0 20px 40px rgba(0,0,0,0.1);
  max-width: 500px;
  width: 100%;
  text-align: center;
}

.waiting-card h2 {
  color: #333;
  margin-bottom: 2rem;
  font-size: 1.8rem;
}

.loading-spinner {
  width: 50px;
  height: 50px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #667eea;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin: 0 auto 1.5rem;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.host-waiting h3,
.guest-connecting h3 {
  color: #333;
  margin-bottom: 1rem;
}

.share-section {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 1rem;
  margin: 1rem 0;
}

.share-url {
  background: white;
  border: 1px solid #ddd;
  border-radius: 4px;
  padding: 0.8rem;
  margin-bottom: 0.5rem;
  font-family: monospace;
  font-size: 0.9rem;
  word-break: break-all;
}

.copy-btn {
  background: #28a745;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 0.5rem 1rem;
  cursor: pointer;
  transition: background 0.3s;
}

.copy-btn:hover {
  background: #218838;
}

.room-id-info {
  color: #666;
  font-size: 0.9rem;
  margin-top: 1rem;
}

.local-server-info {
  background: #e3f2fd;
  border: 1px solid #2196f3;
  border-radius: 8px;
  padding: 1rem;
  margin-top: 1rem;
  text-align: left;
}

.local-server-info p {
  margin: 0 0 0.5rem 0;
  color: #1976d2;
  font-weight: bold;
}

.local-server-info ol {
  margin: 0;
  padding-left: 1.5rem;
  color: #424242;
}

.local-server-info li {
  margin-bottom: 0.3rem;
}

.players-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2rem;
  margin: 2rem 0;
}

.player-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.player-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 3px solid #ddd;
}

.player-avatar.black {
  background: #333;
}

.player-avatar.white {
  background: #fff;
}

.vs {
  font-weight: bold;
  font-size: 1.2rem;
  color: #667eea;
}

.start-game-btn {
  background: #667eea;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 1rem 2rem;
  font-size: 1.1rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.3s;
}

.start-game-btn:hover {
  background: #5a6fd8;
}

.back-btn {
  background: #6c757d;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 0.8rem 1.5rem;
  cursor: pointer;
  margin-top: 1rem;
  transition: background 0.3s;
}

.back-btn:hover {
  background: #5a6268;
}

.error-message {
  background: #f8d7da;
  color: #721c24;
  padding: 1rem;
  border-radius: 8px;
  border: 1px solid #f5c6cb;
  margin: 1rem 0;
}

.game-container {
  background: white;
  border-radius: 16px;
  padding: 1.5rem;
  box-shadow: 0 20px 40px rgba(0,0,0,0.1);
  max-width: 1000px;
  margin: 2rem auto;
}

.game-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #eee;
  flex-wrap: wrap;
  gap: 1rem;
}

.room-info {
  font-weight: bold;
  color: #333;
}

.game-status {
  flex: 1;
  text-align: center;
}

.game-result {
  color: #e74c3c;
  font-weight: bold;
  font-size: 1.1rem;
}

.current-turn {
  color: #27ae60;
  font-weight: bold;
}

.reset-btn {
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 6px;
  padding: 0.6rem 1.2rem;
  cursor: pointer;
  transition: background 0.3s;
}

.reset-btn:hover {
  background: #c82333;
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
  .waiting-card {
    padding: 2rem;
    margin: 1rem;
  }
  
  .players-status {
    flex-direction: column;
    gap: 1rem;
  }
  
  .game-container {
    margin: 1rem;
    padding: 1rem;
  }
  
  .main-content {
    flex-direction: column;
  }
  
  .game-header {
    flex-direction: column;
    text-align: center;
  }
}
</style>
