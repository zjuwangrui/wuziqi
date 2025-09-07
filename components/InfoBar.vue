<template>
  <div class="info-bar">
    <span v-if="gameResult" class="game-result-text">{{ gameResult }}</span>
    <template v-else>
      <span>当前轮到：</span>
      <span :class="currentColor">{{ currentColor === 'black' ? '黑棋' : '白棋' }}</span>
    </template>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ 
  currentColor: string
  gameResult?: string | null
}>()
</script>

<style scoped>
.info-bar {
  width: 480px;
  margin: 16px auto 0 auto;
  padding: 8px 0;
  text-align: center;
  font-size: 18px;
  background: #f5f5f5;
  border-radius: 6px;
  box-shadow: 0 1px 4px #eee;
}

.black {
  color: #222;
  font-weight: bold;
}

.red {
  color: #e44;
  font-weight: bold;
}

.game-result-text {
  color: #dc3545;
  font-weight: bold;
  font-size: 20px;
  text-shadow: 0 1px 2px rgba(220, 53, 69, 0.2);
}
</style>
