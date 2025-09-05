<template>
  <div class="home">
    <div class="home-container">
      <h1>五子棋双人对战</h1>
      <div class="options">
        <div class="option-card">
          <h3>创建房间</h3>
          <p>创建新房间并邀请朋友加入</p>
          <button @click="createRoom" :disabled="loading" class="btn-primary">
            {{ loading ? '创建中...' : '创建房间' }}
          </button>
        </div>
        
        <div class="option-card">
          <h3>加入房间</h3>
          <p>输入房间号加入现有房间</p>
          <input 
            v-model="roomId" 
            placeholder="请输入房间号" 
            class="room-input"
            @keyup.enter="joinRoom"
          />
          <button @click="joinRoom" :disabled="!roomId || loading" class="btn-secondary">
            {{ loading ? '加入中...' : '加入房间' }}
          </button>
        </div>

        <div class="option-card">
          <h3>棋局历史</h3>
          <p>查看和回放历史棋局</p>
          <button @click="openGameHistory" class="btn-history">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/>
              <path d="M21 3v5h-5"/>
              <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/>
              <path d="M3 21v-5h5"/>
            </svg>
            棋局历史
          </button>
        </div>
      </div>
      
      <div v-if="error" class="error-message">
        {{ error }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
// @ts-ignore
import { useRouter } from 'vue-router'

const router = useRouter()
const roomId = ref('')
const loading = ref(false)
const error = ref('')

// 创建房间
function createRoom() {
  loading.value = true
  error.value = ''
  
  // 生成房间ID (简单实现，实际项目中可能需要更复杂的逻辑)
  const newRoomId = generateRoomId()
  
  // 跳转到房间页面，作为房主
  router.push(`/room/${newRoomId}?host=true`)
}

// 加入房间
function joinRoom() {
  if (!roomId.value.trim()) {
    error.value = '请输入房间号'
    return
  }
  
  loading.value = true
  error.value = ''
  
  // 跳转到房间页面，作为客人
  router.push(`/room/${roomId.value.trim()}`)
}

// 打开棋局历史
function openGameHistory() {
  router.push('/history')
}

// 生成房间ID
function generateRoomId(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase()
}
</script>

<style scoped>
.home {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 2rem;
}

.home-container {
  background: white;
  border-radius: 16px;
  padding: 3rem;
  box-shadow: 0 20px 40px rgba(0,0,0,0.1);
  max-width: 70%;
  width: 100%;
  text-align: center;
}

h1 {
  color: #333;
  margin-bottom: 3rem;
  font-size: 2.5rem;
  font-weight: bold;
}

.options {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 2rem;
  margin-bottom: 2rem;
}

.option-card {
  background: #f8f9fa;
  border-radius: 12px;
  padding: 2rem;
  border: 2px solid transparent;
  transition: all 0.3s ease;
}

.option-card:hover {
  border-color: #667eea;
  transform: translateY(-2px);
}

.option-card h3 {
  color: #333;
  margin-bottom: 0.5rem;
  font-size: 1.3rem;
}

.option-card p {
  color: #666;
  margin-bottom: 1.5rem;
  font-size: 0.9rem;
}

.room-input {
  width: 100%;
  padding: 0.8rem;
  border: 2px solid #ddd;
  border-radius: 8px;
  font-size: 1rem;
  margin-bottom: 1rem;
  transition: border-color 0.3s;
}

.room-input:focus {
  outline: none;
  border-color: #667eea;
}

.btn-primary, .btn-secondary {
  width: 100%;
  padding: 0.8rem 1.5rem;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-primary {
  background: #667eea;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #5a6fd8;
  transform: translateY(-1px);
}

.btn-secondary {
  background: #28a745;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #218838;
  transform: translateY(-1px);
}

.btn-history {
  width: 100%;
  padding: 0.8rem 1.5rem;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  background: #17a2b8;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.btn-history:hover {
  background: #138496;
  transform: translateY(-1px);
}

.btn-primary:disabled, .btn-secondary:disabled {
  background: #ccc;
  cursor: not-allowed;
  transform: none;
}

.error-message {
  background: #f8d7da;
  color: #721c24;
  padding: 1rem;
  border-radius: 8px;
  border: 1px solid #f5c6cb;
}

@media (max-width: 768px) {
  .home-container {
    padding: 2rem;
    margin: 1rem;
  }
  
  .options {
    grid-template-columns: 1fr;
  }
  
  h1 {
    font-size: 2rem;
  }
}
</style>
