<template>
  <Teleport to="body">
    <div v-if="visible" :class="['floating-notification', type]">
      <div class="notification-content">
        <i class="notification-icon">{{ icon }}</i>
        <span class="notification-text">{{ message }}</span>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'

interface Props {
  message: string
  type: 'success' | 'error' | 'warning' | 'info' | 'chat' | 'join' | 'disconnect' | 'reconnect'
  duration?: number
  visible: boolean
}

const props = withDefaults(defineProps<Props>(), {
  duration: 3000
})

const emit = defineEmits<{
  hide: []
}>()

// 根据类型自动选择图标
const iconMap = {
  success: '✅',
  error: '❌', 
  warning: '⚠️',
  info: 'ℹ️',
  chat: '💬',
  join: '👋',
  disconnect: '⚠️',
  reconnect: '✅'
}

const icon = computed(() => iconMap[props.type] || 'ℹ️')

// 监听visible变化，自动隐藏
watch(() => props.visible, (newVisible) => {
  if (newVisible && props.duration > 0) {
    setTimeout(() => {
      emit('hide')
    }, props.duration)
  }
})
</script>

<style scoped>
.floating-notification {
  position: fixed;
  top: 20px;
  right: 20px;
  max-width: 350px;
  min-width: 250px;
  padding: 16px 20px;
  border-radius: 12px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
  z-index: 9999;
  animation: slideInRight 0.4s ease-out, fadeOut 0.4s ease-in 2.6s forwards;
  font-size: 15px;
  font-weight: 500;
  backdrop-filter: blur(10px);
}

.floating-notification.success {
  background: linear-gradient(135deg, #51cf66 0%, #40c057 100%);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.floating-notification.error {
  background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.floating-notification.warning {
  background: linear-gradient(135deg, #ffd93d 0%, #ff9500 100%);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.floating-notification.info {
  background: linear-gradient(135deg, #339af0 0%, #1c7ed6 100%);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.floating-notification.chat {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.floating-notification.join {
  background: linear-gradient(135deg, #ffd93d 0%, #ff9500 100%);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.floating-notification.disconnect {
  background: linear-gradient(135deg, #ff6b6b 0%, #ee5a52 100%);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.floating-notification.reconnect {
  background: linear-gradient(135deg, #51cf66 0%, #40c057 100%);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.notification-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.notification-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.notification-text {
  flex: 1;
  line-height: 1.4;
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
  .floating-notification {
    right: 10px;
    top: 10px;
    max-width: calc(100vw - 40px);
    min-width: auto;
    padding: 12px 16px;
    font-size: 14px;
  }
  
  .notification-icon {
    font-size: 18px;
  }
}
</style>