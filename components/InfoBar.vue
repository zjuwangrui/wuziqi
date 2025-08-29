<template>
  <div class="info-bar">
    <span>当前轮到：</span>
    <span :class="currentColor">{{ currentColor === 'black' ? '黑棋' : '红棋' }}</span>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ currentColor: string }>()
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
</style>
