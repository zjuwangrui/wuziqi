<template>
  <div id="app">
    <router-view />
  </div>
</template>

<script setup lang="ts">
// App组件现在只负责渲染路由视图
</script>

<style>
#app {
  font-family: 'Arial', sans-serif;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  margin: 0;
  padding: 0;
}
</style>
