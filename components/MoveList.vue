<template>
  <div class="move-list">
    <h3>下棋记录</h3>
    <ul>
      <li v-for="(move, idx) in moves" :key="idx">
        <span :class="move.color">{{ move.color === 'black' ? '黑棋' : '红棋' }}</span>
        ：({{ move.row + 1 }}, {{ move.col + 1 }})
        <span v-if="idx === moves.length - 1" class="red-dot"></span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
interface Move {
  row: number
  col: number
  color: string
}
const props = defineProps<{ moves: Move[] }>()
</script>

<style scoped>
.move-list {
  margin: 16px auto;
  width: 480px;
  background: #fafafa;
  border-radius: 6px;
  box-shadow: 0 1px 4px #eee;
  padding: 12px;
}
ul {
  list-style: none;
  padding: 0;
  margin: 0;
}
li {
  padding: 4px 0;
  font-size: 15px;
  display: flex;
  align-items: center;
}
.black {
  color: #222;
  font-weight: bold;
}
.red {
  color: #e44;
  font-weight: bold;
}
.red-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  background: red;
  border-radius: 50%;
  margin-left: 8px;
}
</style>
