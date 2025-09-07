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
</template>

<script setup lang="ts">
import { ref, nextTick, watch } from 'vue'

interface ChatMessage {
  color: 'black' | 'white'
  text: string
  timestamp: number
}

const messages = ref<ChatMessage[]>([])
const input = ref('')
const tip = ref('')
const messagesContainer = ref<HTMLElement>()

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
  
  // 滚动到底部
  nextTick(() => {
    if (messagesContainer.value) {
      messagesContainer.value.scrollTop = messagesContainer.value.scrollHeight
    }
  })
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
  clearMessages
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
</style>
