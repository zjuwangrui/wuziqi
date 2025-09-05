<template>
  <div class="game-history-list">
    <div class="history-header">
      <h2>棋局历史</h2>
      <div class="header-actions">
        <button @click="refreshList" class="refresh-btn" title="刷新">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/>
            <path d="M21 3v5h-5"/>
            <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/>
            <path d="M3 21v-5h5"/>
          </svg>
        </button>
        <button @click="clearAllRecords" class="clear-btn" title="清空历史">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 6h18"/>
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="search-box">
      <input 
        v-model="searchKeyword" 
        placeholder="搜索棋局名称..." 
        class="search-input"
      />
    </div>

    <div class="history-content">
      <div v-if="filteredRecords.length === 0" class="no-records">
        <div class="no-records-icon">🎮</div>
        <p v-if="records.length === 0">还没有棋局历史记录</p>
        <p v-else>没有找到匹配的棋局</p>
      </div>

      <div v-else class="records-list">
        <div 
          v-for="record in filteredRecords" 
          :key="record.id"
          class="record-item"
          @click="selectRecord(record)"
        >
          <div class="record-main">
            <div class="record-title">{{ record.name }}</div>
            <div class="record-info">
              <span class="record-result" :class="getResultClass(record)">
                {{ getResultText(record) }}
              </span>
              <span class="record-moves">{{ record.moves.length }} 步</span>
              <span class="record-duration">{{ formatDuration(record.duration) }}</span>
            </div>
            <div class="record-time">{{ formatTime(record.endTime) }}</div>
          </div>
          
          <div class="record-actions" @click.stop>
            <button 
              @click="renameRecord(record)" 
              class="action-btn rename-btn"
              title="重命名"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 20h9"/>
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
              </svg>
            </button>
            <button 
              @click="deleteRecord(record)" 
              class="action-btn delete-btn"
              title="删除"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 6h18"/>
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="history-footer">
      <button @click="$emit('close')" class="back-btn">返回首页</button>
    </div>

    <!-- 重命名对话框 -->
    <div v-if="showRenameDialog" class="modal-overlay" @click="closeRenameDialog">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>重命名棋局</h3>
        </div>
        <div class="modal-body">
          <input 
            v-model="newName" 
            @keyup.enter="confirmRename"
            class="rename-input"
            placeholder="请输入新名称"
            ref="renameInput"
          />
        </div>
        <div class="modal-footer">
          <button @click="closeRenameDialog" class="modal-cancel-btn">取消</button>
          <button @click="confirmRename" class="modal-confirm-btn">确定</button>
        </div>
      </div>
    </div>

    <!-- 确认删除对话框 -->
    <div v-if="showDeleteDialog" class="modal-overlay" @click="closeDeleteDialog">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>确认删除</h3>
        </div>
        <div class="modal-body">
          <p>确定要删除棋局 "{{ recordToDelete?.name }}" 吗？</p>
          <p class="delete-warning">此操作不可恢复！</p>
        </div>
        <div class="modal-footer">
          <button @click="closeDeleteDialog" class="modal-cancel-btn">取消</button>
          <button @click="confirmDelete" class="modal-confirm-btn danger">删除</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import { GameRecord, GameHistoryManager } from '../utils/gameHistory'

const emit = defineEmits<{
  close: []
  selectGame: [record: GameRecord]
}>()

// 数据状态
const records = ref<GameRecord[]>([])
const searchKeyword = ref('')

// 对话框状态
const showRenameDialog = ref(false)
const showDeleteDialog = ref(false)
const recordToRename = ref<GameRecord | null>(null)
const recordToDelete = ref<GameRecord | null>(null)
const newName = ref('')
const renameInput = ref<HTMLInputElement>()

// 计算属性
const filteredRecords = computed(() => {
  if (!searchKeyword.value.trim()) {
    return records.value
  }
  const keyword = searchKeyword.value.toLowerCase()
  return records.value.filter(record => 
    record.name.toLowerCase().includes(keyword)
  )
})

// 生命周期
onMounted(() => {
  loadRecords()
})

// 方法
function loadRecords() {
  records.value = GameHistoryManager.getAllRecords()
}

function refreshList() {
  loadRecords()
}

function clearAllRecords() {
  if (confirm('确定要清空所有棋局历史记录吗？此操作不可恢复！')) {
    GameHistoryManager.clearAllRecords()
    loadRecords()
  }
}

function selectRecord(record: GameRecord) {
  emit('selectGame', record)
}

function renameRecord(record: GameRecord) {
  recordToRename.value = record
  newName.value = record.name
  showRenameDialog.value = true
  nextTick(() => {
    renameInput.value?.focus()
    renameInput.value?.select()
  })
}

function closeRenameDialog() {
  showRenameDialog.value = false
  recordToRename.value = null
  newName.value = ''
}

function confirmRename() {
  if (!recordToRename.value || !newName.value.trim()) return
  
  const updatedRecord = {
    ...recordToRename.value,
    name: newName.value.trim()
  }
  
  GameHistoryManager.saveRecord(updatedRecord)
  loadRecords()
  closeRenameDialog()
}

function deleteRecord(record: GameRecord) {
  recordToDelete.value = record
  showDeleteDialog.value = true
}

function closeDeleteDialog() {
  showDeleteDialog.value = false
  recordToDelete.value = null
}

function confirmDelete() {
  if (!recordToDelete.value) return
  
  GameHistoryManager.deleteRecord(recordToDelete.value.id)
  loadRecords()
  closeDeleteDialog()
}

function getResultClass(record: GameRecord): string {
  if (record.winner) {
    return record.winner.includes('黑棋') ? 'black-win' : 'white-win'
  }
  if (record.forbidden) {
    return 'forbidden'
  }
  return 'draw'
}

function getResultText(record: GameRecord): string {
  if (record.winner) return record.winner
  if (record.forbidden) return record.forbidden
  return '未完成'
}

function formatDuration(duration: number): string {
  const seconds = Math.floor(duration / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  
  if (hours > 0) {
    return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`
  } else {
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`
  }
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  const now = new Date()
  const diffTime = now.getTime() - timestamp
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
  
  if (diffDays === 0) {
    return `今天 ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
  } else if (diffDays === 1) {
    return `昨天 ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
  } else if (diffDays < 7) {
    return `${diffDays}天前`
  } else {
    return `${date.getMonth() + 1}月${date.getDate()}日`
  }
}
</script>

<style scoped>
.game-history-list {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 1rem;
}

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: white;
  padding: 1rem 1.5rem;
  border-radius: 12px 12px 0 0;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.history-header h2 {
  margin: 0;
  color: #333;
  font-size: 1.5rem;
}

.header-actions {
  display: flex;
  gap: 0.5rem;
}

.refresh-btn, .clear-btn {
  background: #f8f9fa;
  border: 1px solid #dee2e6;
  border-radius: 6px;
  padding: 0.5rem;
  cursor: pointer;
  color: #666;
  transition: all 0.3s;
}

.refresh-btn:hover {
  background: #e9ecef;
  color: #495057;
}

.clear-btn:hover {
  background: #dc3545;
  color: white;
  border-color: #dc3545;
}

.search-box {
  background: white;
  padding: 0 1.5rem 1rem;
}

.search-input {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 0.9rem;
  outline: none;
  transition: border-color 0.3s;
}

.search-input:focus {
  border-color: #667eea;
  box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.2);
}

.history-content {
  background: white;
  min-height: 400px;
  max-height: 60vh;
  overflow-y: auto;
}

.no-records {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
  color: #999;
}

.no-records-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.records-list {
  padding: 0 0.5rem;
}

.record-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1rem;
  margin: 0.5rem 0;
  border-radius: 8px;
  background: #f8f9fa;
  cursor: pointer;
  transition: all 0.3s;
  border-left: 4px solid transparent;
}

.record-item:hover {
  background: #e9ecef;
  border-left-color: #667eea;
  transform: translateX(2px);
}

.record-main {
  flex: 1;
}

.record-title {
  font-weight: bold;
  font-size: 1rem;
  color: #333;
  margin-bottom: 0.25rem;
}

.record-info {
  display: flex;
  gap: 1rem;
  margin-bottom: 0.25rem;
}

.record-result {
  font-weight: 500;
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-size: 0.8rem;
}

.record-result.black-win {
  background: #333;
  color: white;
}

.record-result.white-win {
  background: #f0f0f0;
  color: #333;
  border: 1px solid #ddd;
}

.record-result.forbidden {
  background: #dc3545;
  color: white;
}

.record-result.draw {
  background: #6c757d;
  color: white;
}

.record-moves, .record-duration {
  font-size: 0.85rem;
  color: #666;
}

.record-time {
  font-size: 0.8rem;
  color: #999;
}

.record-actions {
  display: flex;
  gap: 0.25rem;
  opacity: 0;
  transition: opacity 0.3s;
}

.record-item:hover .record-actions {
  opacity: 1;
}

.action-btn {
  background: none;
  border: none;
  padding: 0.375rem;
  border-radius: 4px;
  cursor: pointer;
  color: #666;
  transition: all 0.3s;
}

.rename-btn:hover {
  background: #007bff;
  color: white;
}

.delete-btn:hover {
  background: #dc3545;
  color: white;
}

.history-footer {
  background: white;
  padding: 1rem 1.5rem;
  border-radius: 0 0 12px 12px;
  box-shadow: 0 -2px 4px rgba(0,0,0,0.1);
  text-align: center;
}

.back-btn {
  background: #6c757d;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 0.75rem 2rem;
  font-size: 1rem;
  cursor: pointer;
  transition: background 0.3s;
}

.back-btn:hover {
  background: #5a6268;
}

/* 模态框样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  max-width: 400px;
  width: 90%;
}

.modal-header {
  padding: 1.5rem 1.5rem 0;
}

.modal-header h3 {
  margin: 0;
  color: #333;
}

.modal-body {
  padding: 1rem 1.5rem;
}

.rename-input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 1rem;
  outline: none;
}

.rename-input:focus {
  border-color: #667eea;
  box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.2);
}

.delete-warning {
  color: #dc3545;
  font-size: 0.9rem;
  margin-top: 0.5rem;
}

.modal-footer {
  padding: 0 1.5rem 1.5rem;
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
}

.modal-cancel-btn, .modal-confirm-btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.3s;
}

.modal-cancel-btn {
  background: #f8f9fa;
  color: #666;
  border: 1px solid #dee2e6;
}

.modal-cancel-btn:hover {
  background: #e9ecef;
}

.modal-confirm-btn {
  background: #667eea;
  color: white;
}

.modal-confirm-btn:hover {
  background: #5a6fd8;
}

.modal-confirm-btn.danger {
  background: #dc3545;
}

.modal-confirm-btn.danger:hover {
  background: #c82333;
}

/* 滚动条样式 */
.history-content::-webkit-scrollbar {
  width: 8px;
}

.history-content::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.history-content::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 4px;
}

.history-content::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}

/* 移动端适配 */
@media (max-width: 768px) {
  .game-history-list {
    padding: 0.5rem;
  }
  
  .history-header {
    padding: 1rem;
  }
  
  .record-info {
    flex-direction: column;
    gap: 0.25rem;
  }
  
  .modal-content {
    width: 95%;
    margin: 1rem;
  }
}
</style>
