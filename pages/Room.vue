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
        <div class="game-timer">
          <span class="timer-label">游戏时间:</span>
          <span class="timer-value" :class="{ 'game-ended': winner || forbidden }">
            {{ displayGameTime }}
          </span>
        </div>
        <div class="game-status">
          <span v-if="winner || forbidden" class="game-result">
            {{ winner || forbidden }}
          </span>
          <span v-else class="current-turn">
            当前轮次: {{ currentColor === 'black' ? '黑棋' : '白棋' }}
          </span>
        </div>
        <button @click="goHome" class="home-btn">退出房间</button>
      </div>
      
      <div class="main-content">
        <div class="sidebar">
          <ChatBox 
            :connected="connected && gameStarted" 
            :myColor="myColor"
            @sendMessage="sendChatMessage"
            ref="chatBoxRef"
          />
          
          <!-- 游戏控制面板 -->
          <div class="game-controls" v-if="gameStarted">
            <div class="control-section">
              <h4>游戏操作</h4>
              <button 
                @click="requestUndo" 
                :disabled="!canRequestUndo"
                class="undo-btn"
                :title="undoButtonTooltip"
              >
                <i class="undo-icon">↶</i>
                悔棋
              </button>
            </div>
          </div>
        </div>
        
        <div class="game-board">
          <InfoBar :currentColor="currentColor" :gameResult="winner || forbidden" />
          <Board :size="size" :board="board" :lastMove="lastMove" :moves="moves" :onCellClick="handleCellClick" />
        </div>
      </div>
    </div>

    <!-- 游戏结束弹窗 -->
    <div v-if="showGameEndModal" class="modal-overlay" @click="closeGameEndDialog">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>{{ gameEndTitle }}</h3>
        </div>
        <div class="modal-body">
          <p class="game-end-message">{{ gameEndMessage }}</p>
        </div>
        <div class="modal-footer">
          <button @click="closeGameEndDialog" class="modal-confirm-btn">确定</button>
        </div>
      </div>
    </div>

    <!-- 悬浮通知 -->
    <FloatingNotification 
      :message="notification.message"
      :type="notification.type"
      :visible="notification.visible"
      @hide="hideNotification"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'
// @ts-ignore
import { useRoute, useRouter } from 'vue-router'
// @ts-ignore
import { io } from 'socket.io-client'
import Board from '../components/Board.vue'
import InfoBar from '../components/InfoBar.vue'
import ChatBox from '../components/ChatBox.vue'
import FloatingNotification from '../components/FloatingNotification.vue'
import { GameHistoryManager } from '../utils/gameHistory'
import type { Move as GameMove } from '../utils/gameHistory'

interface Move {
  row: number
  col: number
  color: string
}

interface LastMove {
  row: number
  col: number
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

// 计时相关状态
const gameStartTime = ref<number | null>(null)
const currentGameTime = ref<number>(0)
const gameDuration = ref<number | null>(null)
const gameTimeInterval = ref<number | null>(null)

// 游戏结束弹窗状态
const showGameEndModal = ref<boolean>(false)
const gameEndMessage = ref<string>('')
const gameEndTitle = ref<string>('')

// 聊天相关
const chatBoxRef = ref<InstanceType<typeof ChatBox> | null>(null)

// 悬浮通知状态
const notification = ref({
  message: '',
  type: 'info' as 'success' | 'error' | 'warning' | 'info' | 'chat' | 'join' | 'disconnect' | 'reconnect',
  visible: false
})

// Socket.IO 相关
const socket = ref<any>(null)

// 分享链接
const shareUrl = computed(() => {
  return `${window.location.origin}/room/${roomId}`
})

// 格式化游戏时间显示
const formatGameTime = (duration: number): string => {
  const seconds = Math.floor(duration / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  
  if (hours > 0) {
    return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`
  } else {
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`
  }
}

// 显示的游戏时间
const displayGameTime = computed(() => {
  if (gameDuration.value !== null) {
    return formatGameTime(gameDuration.value)
  } else if (currentGameTime.value > 0) {
    return formatGameTime(currentGameTime.value)
  }
  return '0:00'
})

// 悔棋相关计算属性
const canRequestUndo = computed(() => {
  if (!gameStarted.value || winner.value || forbidden.value) return false
  if (moves.value.length === 0) return false
  return true
})

const undoButtonTooltip = computed(() => {
  if (!gameStarted.value) return '游戏未开始'
  if (winner.value || forbidden.value) return '游戏已结束'
  if (moves.value.length === 0) return '没有可悔的棋步'
  
  return '请求悔棋'
})

// 计时器管理函数
const startGameTimer = (startTime?: number) => {
  console.log('开始游戏计时', startTime ? new Date(startTime).toISOString() : '现在')
  gameStartTime.value = startTime || Date.now()
  gameDuration.value = null
  
  if (gameTimeInterval.value) {
    clearInterval(gameTimeInterval.value)
  }
  
  // 立即更新一次时间
  if (gameStartTime.value && !winner.value && !forbidden.value) {
    currentGameTime.value = Date.now() - gameStartTime.value
  }
  
  gameTimeInterval.value = window.setInterval(() => {
    if (gameStartTime.value && !winner.value && !forbidden.value) {
      currentGameTime.value = Date.now() - gameStartTime.value
    }
  }, 1000)
}

const stopGameTimer = (finalDuration?: number) => {
  console.log('停止游戏计时', finalDuration ? `最终时长: ${formatGameTime(finalDuration)}` : '')
  if (gameTimeInterval.value) {
    clearInterval(gameTimeInterval.value)
    gameTimeInterval.value = null
  }
  
  if (finalDuration !== undefined) {
    gameDuration.value = finalDuration
    currentGameTime.value = finalDuration
  }
}


// 通知相关函数
const showNotification = (message: string, type: 'success' | 'error' | 'warning' | 'info' | 'chat' | 'join' | 'disconnect' | 'reconnect') => {
  notification.value = {
    message,
    type,
    visible: true
  }
}

const hideNotification = () => {
  notification.value.visible = false
}

// 悔棋相关方法
const requestUndo = () => {
  if (!canRequestUndo.value) {
    console.log('悔棋请求被阻止:', { gameStarted: gameStarted.value, winner: winner.value, forbidden: forbidden.value, movesLength: moves.value.length })
    return
  }
  
  console.log('发送悔棋请求:', { roomId, requesterId: socket.value?.id })
  
  socket.value?.emit('request-undo', {
    roomId,
    requesterId: socket.value.id
  })
  
  showNotification('正在执行悔棋...', 'info')
}



// 显示游戏结束弹窗
const showGameEndDialog = (result: string, duration?: number) => {
  let title = ''
  let message = ''
  
  if (result.includes('胜利')) {
    title = '游戏结束'
    if (result === '黑棋胜利') {
      message = '🎉 黑棋获胜！'
    } else if (result === '白棋胜利') {
      message = '🎉 白棋获胜！'
    }
  } else if (result.includes('禁手')) {
    title = '禁手判负'
    if (result === '黑棋长连禁手') {
      message = '❌ 黑棋长连禁手，黑棋判负！'
    } else if (result === '黑棋三三禁手') {
      message = '❌ 黑棋三三禁手，黑棋判负！'
    } else if (result === '黑棋四四禁手') {
      message = '❌ 黑棋四四禁手，黑棋判负！'
    } else {
      message = `❌ ${result}，黑棋判负！`
    }
  }
  
  if (duration) {
    message += `\n\n🕐 游戏时长: ${formatGameTime(duration)}`
  }
  
  gameEndTitle.value = title
  gameEndMessage.value = message
  showGameEndModal.value = true
  
  // 保存游戏记录
  saveGameRecord(result, duration)
}

// 保存游戏记录
const saveGameRecord = (result: string, duration?: number) => {
  try {
    if (!gameStartTime.value || moves.value.length === 0) {
      console.log('游戏记录不完整，跳过保存')
      return
    }

    const endTime = Date.now()
    const finalDuration = duration || (endTime - gameStartTime.value)
    
    // 转换moves格式
    const gameMoves: GameMove[] = moves.value.map((move, index) => ({
      row: move.row,
      col: move.col,
      color: move.color as 'black' | 'white',
      timestamp: gameStartTime.value! + (index * 1000) // 简化的时间戳
    }))

    // 确定获胜者和禁手信息
    let winnerResult: string | null = null
    let forbiddenResult: string | null = null
    
    if (result.includes('胜利')) {
      winnerResult = result
    } else if (result.includes('禁手')) {
      forbiddenResult = result
    }

    // 创建游戏记录
    const gameRecord: import('../utils/gameHistory').GameRecord = {
      id: generateId(),
      name: GameHistoryManager.generateDefaultName(endTime),
      moves: gameMoves,
      winner: winnerResult,
      forbidden: forbiddenResult,
      startTime: gameStartTime.value!,
      endTime,
      duration: finalDuration,
      createdAt: Date.now(),
      updatedAt: Date.now()
    }

    GameHistoryManager.saveRecord(gameRecord)
    
    console.log('游戏记录已保存:', result)
  } catch (error) {
    console.error('保存游戏记录失败:', error)
  }
}

// 生成简单的ID
const generateId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5)
}

// 关闭游戏结束弹窗
const closeGameEndDialog = () => {
  showGameEndModal.value = false
  gameEndTitle.value = ''
  gameEndMessage.value = ''
}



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
    socket.value = io('http://10.195.220.182:3001')
    
    // 设置连接事件监听
    socket.value.on('connect', () => {
      console.log('连接到服务器成功')
      connected.value = true
      
      // 检查是否需要尝试重连
      checkAndHandleConnection()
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

// 检查并处理连接逻辑
function checkAndHandleConnection() {
  // 检查是否是页面刷新（重连场景）
  const isPageRefresh = checkIfPageRefresh()
  
  if (isPageRefresh) {
    console.log('检测到页面刷新，尝试重连')
    tryReconnectToRoom()
  } else {
    console.log('正常连接，按原流程处理')
    // 标记这次连接，以便后续页面刷新时能识别
    markConnection()
    
    if (isHost.value) {
      createRoom()
    } else {
      joinRoom()
    }
  }
}

// 检查是否是页面刷新
function checkIfPageRefresh(): boolean {
  // 使用 sessionStorage 来判断是否是同一会话中的重连
  const roomConnectionKey = `room_connection_${roomId}`
  const wasConnected = sessionStorage.getItem(roomConnectionKey)
  
  // 检查页面性能导航类型
  const navigation = (performance as any).navigation || performance.getEntriesByType('navigation')[0]
  const isReload = navigation && navigation.type === 'reload'
  
  return !!(wasConnected && isReload)
}

// 标记连接状态
function markConnection() {
  const roomConnectionKey = `room_connection_${roomId}`
  sessionStorage.setItem(roomConnectionKey, Date.now().toString())
}

// 清除连接标记（在正常退出时调用）
function clearConnectionMark() {
  const roomConnectionKey = `room_connection_${roomId}`
  sessionStorage.removeItem(roomConnectionKey)
}

// 尝试重连到已存在的房间
function tryReconnectToRoom() {
  console.log('尝试重连到房间:', roomId)
  
  socket.value.emit('reconnect-to-room', roomId, (response: any) => {
    if (response.success) {
      console.log('重连成功，恢复房间状态:', response.room)
      
      // 恢复游戏状态
      restoreRoomState(response.room, response.isHost)
      
      // 根据isHost设置正确的颜色
      if (response.isHost) {
        myColor.value = 'black'
        console.log('以房主身份重连，使用黑棋')
      } else {
        myColor.value = 'white' 
        console.log('以客人身份重连，使用白棋')
      }
      
      // 设置连接状态
      opponentConnected.value = true
      
    } else {
      console.log('重连失败，尝试正常加入:', response.error)
      // 重连失败，尝试正常创建或加入房间
      if (isHost.value) {
        createRoom()
      } else {
        joinRoom()
      }
    }
  })
}

// 恢复房间状态
function restoreRoomState(roomData: any, isHostPlayer: boolean) {
  console.log('恢复房间状态:', roomData)
  
  // 恢复基本游戏状态
  gameStarted.value = roomData.gameStarted || false
  board.value = roomData.board || Array.from({ length: size }, () => Array(size).fill(''))
  moves.value = roomData.moves || []
  currentColor.value = roomData.currentColor || 'black'
  lastMove.value = roomData.lastMove || null
  winner.value = roomData.winner || null
  forbidden.value = roomData.forbidden || null
  
  // 恢复计时状态
  if (roomData.gameStartTime) {
    gameStartTime.value = roomData.gameStartTime
    
    if (roomData.gameDuration && (winner.value || forbidden.value)) {
      // 游戏已结束，显示最终时长
      gameDuration.value = roomData.gameDuration
      currentGameTime.value = roomData.gameDuration
    } else if (gameStarted.value && !winner.value && !forbidden.value) {
      // 游戏正在进行中，恢复计时
      const currentTime = Date.now()
      const elapsedTime = currentTime - roomData.gameStartTime
      currentGameTime.value = elapsedTime
      startGameTimer(roomData.gameStartTime)
    }
  }
  
  // 恢复聊天记录
  if (roomData.chatMessages && roomData.chatMessages.length > 0) {
    console.log('准备恢复聊天记录，消息数量:', roomData.chatMessages.length)
    
    // 使用 nextTick 确保 DOM 已经渲染
    nextTick(() => {
      if (chatBoxRef.value) {
        console.log('ChatBox 组件已就绪，开始恢复聊天记录')
        // 先清空现有消息
        chatBoxRef.value.clearMessages()
        // 恢复历史消息
        roomData.chatMessages.forEach((msg: any, index: number) => {
          console.log(`恢复消息 ${index}:`, msg)
          chatBoxRef.value?.addMessage(msg.color, msg.text, msg.timestamp)
        })
        console.log('聊天记录恢复完成')
      } else {
        console.error('ChatBox 组件未就绪，无法恢复聊天记录')
        // 如果组件还没准备好，延迟一会再试
        setTimeout(() => {
          if (chatBoxRef.value && roomData.chatMessages) {
            console.log('延迟恢复聊天记录')
            chatBoxRef.value.clearMessages()
            roomData.chatMessages.forEach((msg: any) => {
              chatBoxRef.value?.addMessage(msg.color, msg.text, msg.timestamp)
            })
          }
        }, 500)
      }
    })
  } else {
    console.log('没有聊天记录需要恢复')
  }
  
  console.log('房间状态恢复完成')
}

function setupGameEventListeners() {
  if (!socket.value) return
  
  // 玩家加入事件
  socket.value.on('player-joined', (playerId: string) => {
    console.log('有玩家加入:', playerId)
    opponentConnected.value = true
    
    // 显示玩家加入提示
    const joinedPlayerColor = isHost.value ? 'white' : 'black'
    const joinedPlayerName = joinedPlayerColor === 'black' ? '黑棋' : '白棋'
    showNotification(`${joinedPlayerName}玩家已加入房间`, 'join')
  })
  
  // 游戏开始事件
  socket.value.on('game-started', (data: any) => {
    console.log('游戏开始事件收到:', data)
    gameStarted.value = true
    
    // 无论是否有服务器时间戳，都启动计时器
    if (data && data.gameStartTime) {
      console.log('使用服务器时间启动计时器:', new Date(data.gameStartTime).toISOString())
      startGameTimer(data.gameStartTime)
    } else {
      console.log('使用本地时间启动计时器')
      startGameTimer()
    }
  })
  
  // 棋步事件
  socket.value.on('move-made', (data: any) => {
    console.log('收到棋步:', data)
    handleRemoteMove(data.row, data.col, data.color)
    currentColor.value = data.currentColor
    lastMove.value = data.lastMove
    
    // 检查游戏是否结束
    if (data.winner) {
      winner.value = data.winner
      const finalDuration = data.gameDuration !== undefined ? data.gameDuration : currentGameTime.value
      stopGameTimer(finalDuration)
      // 显示胜利弹窗
      showGameEndDialog(data.winner, finalDuration)
    } else if (data.forbidden) {
      forbidden.value = data.forbidden
      const finalDuration = data.gameDuration !== undefined ? data.gameDuration : currentGameTime.value
      stopGameTimer(finalDuration)
      // 显示禁手弹窗
      showGameEndDialog(data.forbidden, finalDuration)
    } else {
      // 游戏继续进行，更新当前时间
      if (data && data.gameTime) {
        currentGameTime.value = data.gameTime
      }
    }
  })
  
  // 游戏重置事件
  socket.value.on('game-reset', (data: any) => {
    console.log('游戏重置', data)
    resetGameState()
    if (data && data.gameStartTime) {
      gameStartTime.value = data.gameStartTime
      currentGameTime.value = 0
      gameDuration.value = null
      startGameTimer(data.gameStartTime)
    } else {
      startGameTimer()
    }
  })
  
  // 游戏时间更新事件
  socket.value.on('game-time-update', (data: any) => {
    if (data && data.gameTime && !winner.value && !forbidden.value) {
      currentGameTime.value = data.gameTime
    }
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

  // 房主断线事件
  socket.value.on('host-disconnected', () => {
    console.log('房主断线')
    // 显示房主断线的提示
    showNotification('黑棋玩家已断开连接', 'disconnect')
  })
  
  // 客人断线事件
  socket.value.on('guest-disconnected', () => {
    console.log('客人断线')
    // 显示客人断线的提示
    showNotification('白棋玩家已断开连接', 'disconnect')
  })
  
  // 房主重连事件
  socket.value.on('host-reconnected', (data: any) => {
    console.log('房主重连', data)
    showNotification('黑棋玩家已重新连接', 'reconnect')
    if (data.newHost) {
      console.log('新房主接管房间')
    }
  })
  
  // 客人重连事件
  socket.value.on('guest-reconnected', (data: any) => {
    console.log('客人重连', data)
    showNotification('白棋玩家已重新连接', 'reconnect')
  })
  
  // 玩家重连事件
  socket.value.on('player-reconnected', (data: any) => {
    console.log('玩家重连', data)
    opponentConnected.value = true
  })
  
  // 房间因房主离开而重置
  socket.value.on('room-reset-due-to-host-left', (data: any) => {
    console.log('房间因房主离开而重置', data)
    alert(data.message || '房主已离开，房间已重置')
    // 返回首页
    router.push('/')
  })

  // 玩家重连事件
  socket.value.on('player-reconnected', (data: any) => {
    console.log('玩家重连:', data)
    const reconnectedColor = data.color === 'black' ? '房主' : '客人'
    console.log(`${reconnectedColor} 重新连接`)
    // 可以显示重连成功的提示
  })

  // 聊天消息接收事件
  socket.value.on('chat-message-received', (message: any) => {
    console.log('收到聊天消息:', message)
    if (chatBoxRef.value) {
      chatBoxRef.value.addMessage(message.color, message.text)
      
      // 如果不是自己发的消息，显示悬浮通知
      if (message.color !== myColor.value) {
        const senderName = message.color === 'black' ? '黑棋' : '白棋'
        showNotification(`${senderName}: ${message.text}`, 'chat')
      }
    }
  })

  // 悔棋执行事件
  socket.value.on('undo-executed', (data: any) => {
    console.log('悔棋执行:', data)
    if (data.board && data.moves && data.currentColor) {
      board.value = data.board
      moves.value = data.moves
      currentColor.value = data.currentColor
      lastMove.value = data.lastMove || null
      
      // 重置游戏结束状态
      winner.value = null
      forbidden.value = null
      
      showNotification('悔棋成功', 'success')
    }
  })
}

function createRoom() {
  myColor.value = 'black'
  
  socket.value.emit('create-room', roomId, (response: any) => {
    if (response.success) {
      console.log('房间创建成功:', roomId)
      if (response.room) {
        // 如果服务器返回了房间状态，恢复它（可能是重连的情况）
        restoreRoomState(response.room, true)
      }
    } else {
      console.error('创建房间失败:', response.error)
      error.value = response.error
    }
  })
}

function joinRoom() {
  // 先不设置颜色，等服务器响应后根据 isHost 来决定
  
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
      
      // 根据服务器返回的 isHost 设置颜色
      if (response.isHost) {
        myColor.value = 'black'  // 成为房主，使用黑棋
        console.log('我成为了房主，使用黑棋')
      } else {
        myColor.value = 'white'  // 成为客人，使用白棋
        console.log('我成为了客人，使用白棋')
      }
      
      if (response.room) {
        // 恢复房间状态
        restoreRoomState(response.room, response.isHost || false)
      }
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
      // 立即启动本地计时器，作为备用方案
      startGameTimer()
    } else {
      console.error('开始游戏失败:', response.error)
      error.value = response.error
    }
  })
}

function sendChatMessage(text: string) {
  if (!socket.value || !myColor.value) {
    console.error('无法发送聊天消息：未连接或未分配颜色')
    return
  }

  socket.value.emit('send-chat-message', {
    roomId,
    text
  }, (response: any) => {
    if (response.success) {
      console.log('聊天消息发送成功')
    } else {
      console.error('发送聊天消息失败:', response.error)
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
}

function goHome() {
  // 清除连接标记
  clearConnectionMark()
  
  // 断开socket连接
  if (socket.value) {
    socket.value.disconnect()
  }
  
  // 返回首页
  router.push('/')
}

function resetGameState() {
  board.value = Array.from({ length: size }, () => Array(size).fill(''))
  moves.value = []
  currentColor.value = 'black'
  lastMove.value = null
  winner.value = null
  forbidden.value = null
  currentGameTime.value = 0
  gameDuration.value = null
  stopGameTimer()
  
  // 清空聊天记录
  if (chatBoxRef.value) {
    chatBoxRef.value.clearMessages()
  }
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

// 胜负判断逻辑已移到服务器端处理

onUnmounted(() => {
  // 清除连接标记
  clearConnectionMark()
  
  if (connectionTimeout.value) {
    clearTimeout(connectionTimeout.value)
  }
  if (gameTimeInterval.value) {
    clearInterval(gameTimeInterval.value)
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
  border: 1px solid rgba(0,0,0,0.05);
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
  font-weight: 600;
  color: #2c3e50;
  padding: 0.5rem 1rem;
  border-radius: 8px;
}

.game-timer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
}

.timer-label {
  font-weight: bold;
  color: #495057;
  font-size: 0.9rem;
  font-weight: 600;
}

.timer-value {
  font-family: 'Courier New', monospace;
  font-size: 1.2rem;
  font-weight: bold;
  color: #007bff;
  min-width: 60px;
  text-align: center;
}

.timer-value.game-ended {
  color: #dc3545;
  background: #f8d7da;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
}

.game-status {
  flex: 1;
  text-align: center;
  visibility: hidden;
  padding: 0.5rem 1rem;
  border-radius: 8px;
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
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

.home-btn {
  background: #6c757d;
  color: white;
  border: none;
  border-radius: 6px;
  padding: 0.6rem 1.2rem;
  cursor: pointer;
  transition: background 0.3s;
}

.home-btn:hover {
  background: #5a6268;
}

.main-content {
  display: flex;
  gap: 2rem;
  align-items: flex-start;
  justify-content: center;
  max-width: 900px;
  margin: 0 auto;
}

/* 侧边栏：包含聊天框和控制面板 */
.sidebar {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 300px;
  max-width: 350px;
}

.game-board {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  flex: 1;
  max-width: 600px;
}

/* 游戏控制面板样式 */
.game-controls {
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  padding: 1rem;
}

.control-section h4 {
  margin: 0 0 1rem 0;
  color: #2c3e50;
  font-size: 1rem;
  font-weight: 600;
  text-align: center;
  border-bottom: 1px solid #e9ecef;
  padding-bottom: 0.5rem;
}

.undo-btn {
  width: 100%;
  background: linear-gradient(135deg, #ff9f43 0%, #ff6b6b 100%);
  color: white;
  border: none;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 600;
  transition: all 0.3s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.undo-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #ff8c00 0%, #ff5252 100%);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(255, 107, 107, 0.3);
}

.undo-btn:disabled {
  background: #cbd5e0;
  color: #a0aec0;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.undo-icon {
  font-size: 1.2rem;
  font-weight: bold;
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
    max-width: calc(100vw - 2rem);
  }
  
  .main-content {
    flex-direction: column;
    gap: 1.5rem;
    max-width: none;
  }
  
  .sidebar {
    min-width: auto;
    max-width: none;
    order: 1;
  }
  
  .game-controls {
    margin-top: 0; /* 在移动端紧跟聊天框 */
  }
  
  .game-board {
    max-width: none;
    order: 2; /* 确保棋盘在侧边栏之后 */
  }
  
  .game-header {
    flex-direction: column;
    text-align: center;
    gap: 0.8rem;
  }
  
  .game-timer {
    order: -1; /* 在移动端将计时器显示在最上方 */
  }
  
  .timer-value {
    font-size: 1.1rem;
  }
}

/* 游戏结束弹窗样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.3s ease-out;
}

.modal-content {
  background: white;
  border-radius: 16px;
  padding: 0;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
  max-width: 400px;
  width: 90%;
  max-height: 80vh;
  overflow: hidden;
  animation: slideUp 0.3s ease-out;
}

.modal-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 1.5rem;
  text-align: center;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 600;
}

.modal-body {
  padding: 2rem;
  text-align: center;
}

.game-end-message {
  font-size: 1.1rem;
  line-height: 1.6;
  color: #333;
  margin: 0;
  white-space: pre-line;
}

.modal-footer {
  padding: 1.5rem;
  text-align: center;
  border-top: 1px solid #eee;
}

.modal-confirm-btn {
  background: #667eea;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 0.8rem 2rem;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
  min-width: 100px;
}

.modal-confirm-btn:hover {
  background: #5a6fd8;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.modal-confirm-btn:active {
  transform: translateY(0);
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    transform: translateY(30px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

/* 移动端弹窗适配 */
@media (max-width: 768px) {
  .modal-content {
    width: 95%;
    margin: 1rem;
  }
  
  .modal-header {
    padding: 1.2rem;
  }
  
  .modal-header h3 {
    font-size: 1.2rem;
  }
  
  .modal-body {
    padding: 1.5rem;
  }
  
  .game-end-message {
    font-size: 1rem;
  }
  
  .modal-footer {
    padding: 1.2rem;
  }
}
</style>
