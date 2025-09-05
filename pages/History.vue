<template>
  <div class="history">
    <div class="history-header">
      <button @click="goBack" class="back-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5"/>
          <path d="m12 19-7-7 7-7"/>
        </svg>
        返回
      </button>
      <h1>棋局历史</h1>
      <div class="spacer"></div>
    </div>
    
    <div class="history-content">
      <GameHistoryList @select-game="selectGame" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import GameHistoryList from '../components/GameHistoryList.vue'
import type { GameRecord } from '../utils/gameHistory'

const router = useRouter()

function goBack() {
  router.push('/')
}

function selectGame(game: GameRecord) {
  // 跳转到游戏回放页面
  router.push(`/replay/${game.id}`)
}
</script>

<style scoped>
.history {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.history-header {
  background: rgba(255, 255, 255, 0.95);
  padding: 1rem 2rem;
  display: flex;
  align-items: center;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(10px);
}

.back-btn {
  background: #6c757d;
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  transition: all 0.2s;
}

.back-btn:hover {
  background: #5a6268;
  transform: translateY(-1px);
}

.spacer {
  width: 60px; /* 与back-btn相同宽度保持居中 */
}

h1 {
  flex: 1;
  text-align: center;
  margin: 0;
  color: #333;
  font-size: 1.8rem;
}

.history-content {
  padding: 2rem;
}

@media (max-width: 768px) {
  .history-header {
    padding: 1rem;
  }
  
  .spacer {
    width: 40px;
  }
  
  h1 {
    font-size: 1.5rem;
  }
  
  .history-content {
    padding: 1rem;
  }
}
</style>
