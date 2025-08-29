<template>
  <div class="chat-box">
    <div class="chat-header">聊天室 <span v-if="!connected" style="color:#f00">(未连接)</span></div>
    <div class="chat-messages">
      <div v-for="(msg, idx) in messages" :key="idx" :class="['chat-msg', msg.color]">
        <span class="chat-user">{{ msg.color === 'black' ? '黑棋' : '白棋' }}</span>：{{ msg.text }}
      </div>
    </div>
    <form class="chat-form" @submit.prevent="sendMsg">
      <input v-model="input" placeholder="输入消息..." :disabled="!connected" />
      <button type="submit" :disabled="!connected">发送</button>
    </form>
    <div v-if="tip" class="chat-tip">{{ tip }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const messages = ref<{ color: string; text: string }[]>([])
const input = ref('')
const tip = ref('')

const props = defineProps<{ 
  currentColor: string
  ws: WebSocket | null
  connected: boolean
  room: string
}>()

const emit = defineEmits<{
  sendMessage: [data: { type: string; room: string; color: string; text: string }]
}>()

function sendMsg() {
  if (!input.value.trim()) {
    tip.value = '消息不能为空！'
    setTimeout(() => (tip.value = ''), 1200)
    return
  }
  emit('sendMessage', { 
    type: 'chat', 
    room: props.room, 
    color: props.currentColor, 
    text: input.value 
  })
  input.value = ''
}

// 接收来自父组件的聊天消息
defineExpose({
  addMessage: (msg: { color: string; text: string }) => {
    messages.value.push(msg)
    tip.value = '收到新消息'
    setTimeout(() => (tip.value = ''), 1200)
  }
})
</script>

<style scoped>
.chat-box {
  width: 220px;
  background: #f7f7f7;
  border-radius: 8px;
  box-shadow: 0 1px 4px #eee;
  padding: 12px;
  display: flex;
  flex-direction: column;
  margin-right: 16px;
}
.chat-header {
  font-weight: bold;
  font-size: 18px;
  margin-bottom: 8px;
}
.chat-messages {
  flex: 1;
  min-height: 120px;
  max-height: 180px;
  overflow-y: auto;
  margin-bottom: 8px;
}
.chat-msg {
  margin-bottom: 4px;
  font-size: 15px;
}
.chat-user.black {
  color: #222;
  font-weight: bold;
}
.chat-user.white {
  color: #bbb;
  font-weight: bold;
}
.chat-form {
  display: flex;
  gap: 6px;
}
.chat-form input {
  flex: 1;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid #ddd;
}
.chat-form button {
  padding: 4px 12px;
  border-radius: 4px;
  border: none;
  background: #b77c2a;
  color: #fff;
  cursor: pointer;
}
.chat-tip {
  margin-top: 6px;
  color: #b77c2a;
  font-size: 14px;
  text-align: center;
}
</style>
