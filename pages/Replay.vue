<template>
  <div class="replay">
    <div class="replay-header">
      <button @click="goBack" class="back-btn">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5"/>
          <path d="m12 19-7-7 7-7"/>
        </svg>
        返回历史
      </button>
      <h1 v-if="gameRecord">{{ gameRecord.name }}</h1>
      <div class="spacer"></div>
    </div>
    
    <div class="replay-content">
      <GameReplay 
        v-if="gameRecord" 
        :game-record="gameRecord" 
        @back-to-history="goBack"
      />
      <div v-else class="loading">
        <p>加载中...</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import GameReplay from '../components/GameReplay.vue'
import { GameHistoryManager } from '../utils/gameHistory'
import type { GameRecord } from '../utils/gameHistory'

const router = useRouter()
const route = useRoute()
const gameRecord = ref<GameRecord | null>(null)

onMounted(() => {
  const gameId = route.params.gameId as string
  if (gameId) {
    gameRecord.value = GameHistoryManager.getRecord(gameId)
    if (!gameRecord.value) {
      // 如果找不到游戏记录，返回历史页面
      router.push('/history')
    }
  } else {
    router.push('/history')
  }
})

function goBack() {
  router.push('/history')
}
</script>

<style scoped>
.replay {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.replay-header {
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
  width: 80px;
}

h1 {
  flex: 1;
  text-align: center;
  margin: 0;
  color: #333;
  font-size: 1.5rem;
  max-width: 400px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.replay-content {
  height: calc(100vh - 80px);
}

.loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: white;
  font-size: 1.2rem;
}

@media (max-width: 768px) {
  .replay-header {
    padding: 1rem;
  }
  
  .spacer {
    width: 60px;
  }
  
  h1 {
    font-size: 1.2rem;
  }
}
</style>
