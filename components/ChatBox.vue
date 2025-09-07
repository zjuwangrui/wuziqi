<template>
  <div class="chat-box">
    <div class="chat-header">聊天室</div>
    <div class="chat-messages" ref="messagesContainer">
      <div v-for="(msg, idx) in messages" :key="idx" :class="['chat-msg', msg.color]">
        <span class="chat-user">{{ msg.color === 'black' ? '黑棋' : '白棋' }}</span>：{{ msg.text }}
        <span class="chat-time">{{ formatTime(msg.timestamp) }}</span>
      </div>
      <div v-if="messages.length === 0" class="no-messages">
        暂无消息
      </div>
    </div>
    <form class="chat-form" @submit.prevent="sendMsg">
      <input 
        v-model="input" 
        placeholder="输入消息..." 
        :disabled="!connected || !myColor" 
        maxlength="200"
      />
      <button type="submit" :disabled="!connected || !myColor || !input.trim()">发送</button>
    </form>
    <div v-if="tip" class="chat-tip">{{ tip }}</div>
  </div>

  <!-- 悬浮消息提示 -->
  <div v-if="floatingMessage.show" :class="['floating-message', floatingMessage.type]">
    <div class="floating-content">
      <i :class="floatingMessage.icon"></i>
      <span>{{ floatingMessage.text }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick, watch } from 'vue'

interface ChatMessage {
  color: 'black' | 'white'
  text: string
  timestamp: number
}

interface FloatingMessage {
  show: boolean
  text: string
  type: 'chat' | 'disconnect' | 'reconnect' | 'join'
  icon: string
}

const messages = ref<ChatMessage[]>([])
const input = ref('')
const tip = ref('')
const messagesContainer = ref<HTMLElement>()

// 悬浮消息状态
const floatingMessage = ref<FloatingMessage>({
  show: false,
  text: '',
  type: 'chat',
  icon: ''
})

const props = defineProps<{ 
  connected: boolean
  myColor: 'black' | 'white' | null
}>()

const emit = defineEmits<{
  sendMessage: [text: string]
}>()

function sendMsg() {
  if (!input.value.trim()) {
    tip.value = '消息不能为空！'
    setTimeout(() => (tip.value = ''), 2000)
    return
  }
  
  if (!props.myColor) {
    tip.value = '请等待游戏开始后再发送消息！'
    setTimeout(() => (tip.value = ''), 2000)
    return
  }
  
  emit('sendMessage', input.value.trim())
  input.value = ''
}

function addMessage(color: 'black' | 'white', text: string, timestamp?: number) {
  messages.value.push({
    color,
    text,
    timestamp: timestamp || Date.now()
  })
  
  // 如果不是自己发的消息，显示悬浮提示
  if (color !== props.myColor) {
    showFloatingMessage(`${color === 'black' ? '黑棋' : '白棋'}: ${text}`, 'chat', '💬')
  }
  
  // 滚动到底部
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  })
}

// 显示悬浮消息
function showFloatingMessage(text: string, type: 'chat' | 'disconnect' | 'reconnect' | 'join', icon: string) {
  floatingMessage.value = {
    show: true,
    text,
    type,
    icon
  }
  
  // 3秒后自动隐藏
  setTimeout(() => {
    floatingMessage.value.show = false
  }, 3000)
}

// 显示断连提示
function showDisconnectMessage(playerType: 'black' | 'white') {
  const playerName = playerType === 'black' ? '黑棋' : '白棋'
  showFloatingMessage(`${playerName}玩家已断开连接`, 'disconnect', '⚠️')
}

// 显示重连提示
function showReconnectMessage(playerType: 'black' | 'white') {
  const playerName = playerType === 'black' ? '黑棋' : '白棋'
  showFloatingMessage(`${playerName}玩家已重新连接`, 'reconnect', '✅')
}

// 显示玩家加入提示
function showJoinMessage(playerType: 'black' | 'white', customMessage?: string) {
  const playerName = playerType === 'black' ? '黑棋' : '白棋'
  const message = customMessage || `${playerName}玩家已加入房间`
  showFloatingMessage(message, 'join', '👋')
}

// 清空聊天记录
function clearMessages() {
  messages.value = []
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
}

// 监听消息变化，自动滚动到底部
watch(() => messages.value.length, () => {
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  })
})

// 暴露给父组件的方法
defineExpose({
  addMessage,
  clearMessages,
  showDisconnectMessage,
  showReconnectMessage,
  showJoinMessage
})
</script>

<style scoped>
.chat-box {
  width: 280px;
  height: 500px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-header {
  background: #667eea;
  color: white;
  font-weight: bold;
  font-size: 16px;
  padding: 12px 16px;
  text-align: center;
}

.chat-messages {
  flex: 1;
  padding: 12px;
  overflow-y: auto;
  background: #f8f9fa;
}

.no-messages {
  text-align: center;
  color: #999;
  font-style: italic;
  margin-top: 20px;
}

.chat-msg {
  margin-bottom: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: white;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  position: relative;
}

.chat-msg.black {
  border-left: 4px solid #333;
}

.chat-msg.white {
  border-left: 4px solid #f0f0f0;
}

.chat-user {
  font-weight: bold;
  font-size: 14px;
}

.chat-msg.black .chat-user {
  color: #333;
}

.chat-msg.white .chat-user {
  color: #666;
}

.chat-time {
  font-size: 12px;
  color: #999;
  float: right;
  margin-top: 2px;
}

.chat-form {
  display: flex;
  padding: 12px;
  background: white;
  border-top: 1px solid #eee;
  gap: 8px;
}

.chat-form input {
  flex: 1;
  padding: 8px 12px;
  border-radius: 20px;
  border: 1px solid #ddd;
  outline: none;
  font-size: 14px;
}

.chat-form input:focus {
  border-color: #667eea;
  box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.2);
}

.chat-form input:disabled {
  background: #f5f5f5;
  color: #999;
}

.chat-form button {
  padding: 8px 16px;
  border-radius: 20px;
  border: none;
  background: #667eea;
  color: white;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background 0.3s;
}

.chat-form button:hover:not(:disabled) {
  background: #5a6fd8;
}

.chat-form button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.chat-tip {
  margin: 8px 12px;
  padding: 6px 12px;
  background: #fff3cd;
  border: 1px solid #ffeaa7;
  border-radius: 6px;
  color: #856404;
  font-size: 13px;
  text-align: center;
}

/* 滚动条样式 */
.chat-messages::-webkit-scrollbar {
  width: 6px;
}

.chat-messages::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.chat-messages::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.chat-messages::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}

/* 悬浮消息样式 */
.floating-message {
  position: fixed;
  top: 20px;
  right: 20px;
  max-width: 300px;
  padding: 12px 16px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 1000;
  animation: slideInRight 0.3s ease-out, fadeOut 0.3s ease-in 2.7s forwards;
  font-size: 14px;
  font-weight: 500;
}

.floating-message.chat {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-left: 4px solid #ffffff40;
}

.floating-message.disconnect {
  background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%);
  color: white;
  border-left: 4px solid #ffffff40;
}

.floating-message.reconnect {
  background: linear-gradient(135deg, #51cf66 0%, #40c057 100%);
  color: white;
  border-left: 4px solid #ffffff40;
}

.floating-message.join {
  background: linear-gradient(135deg, #ffd93d 0%, #ff9500 100%);
  color: white;
  border-left: 4px solid #ffffff40;
}

.floating-content {
  display: flex;
  align-items: center;
  gap: 8px;
}

.floating-content i {
  font-size: 16px;
  flex-shrink: 0;
}

@keyframes slideInRight {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

@keyframes fadeOut {
  from {
    opacity: 1;
    transform: translateX(0);
  }
  to {
    opacity: 0;
    transform: translateX(100%);
  }
}

/* 移动端适配 */
@media (max-width: 768px) {
  .floating-message {
    right: 10px;
    top: 10px;
    max-width: calc(100vw - 40px);
    font-size: 13px;
  }
}
</style>
