<template>
  <div class="database-status">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>数据库状态</span>
          <el-button @click="refreshStatus">刷新</el-button>
        </div>
      </template>

      <div class="status-info">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="数据库状态">
            <el-tag :type="dbStatus.isOpen ? 'success' : 'danger'">
              {{ dbStatus.isOpen ? '已连接' : '未连接' }}
            </el-tag>
          </el-descriptions-item>

          <el-descriptions-item label="任务总数">
            {{ dbStatus.taskCount }}
          </el-descriptions-item>

          <el-descriptions-item label="数据库名称">
            TodoDatabase
          </el-descriptions-item>

          <el-descriptions-item label="版本">
            1
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <div class="actions" style="margin-top: 20px;">
        <el-button @click="debugDatabase" type="primary">
          调试数据库
        </el-button>

        <el-button @click="clearDatabase" type="danger">
          清空数据库
        </el-button>

        <el-button @click="initSampleData" type="success">
          添加示例数据
        </el-button>
      </div>

      <div v-if="debugInfo" class="debug-info" style="margin-top: 20px;">
        <h4>调试信息</h4>
        <pre>{{ JSON.stringify(debugInfo, null, 2) }}</pre>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { db, debugDatabase as dbDebug } from '../utils/database'
import { useTaskStore } from '../stores/taskStore'
import type { DatabaseDebugInfo } from '../types'

const taskStore = useTaskStore()

const dbStatus = ref({
  isOpen: false,
  taskCount: 0
})

const debugInfo = ref<DatabaseDebugInfo | null>(null)

const refreshStatus = async () => {
  try {
    dbStatus.value.isOpen = db.isOpen()
    dbStatus.value.taskCount = await db.tasks.count()
  } catch (error) {
    console.error('获取数据库状态失败:', error)
    ElMessage.error('获取数据库状态失败')
  }
}

const debugDatabase = async () => {
  try {
    const info = await dbDebug()
    debugInfo.value = info
    ElMessage.success('调试信息已更新')
  } catch (error) {
    console.error('调试数据库失败:', error)
    ElMessage.error('调试数据库失败')
  }
}

const clearDatabase = async () => {
  try {
    await ElMessageBox.confirm(
      '这将删除所有任务数据，确定要继续吗？',
      '确认清空',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    await db.tasks.clear()
    await taskStore.loadTasks()
    await refreshStatus()

    ElMessage.success('数据库已清空')
  } catch (error) {
    if (error !== 'cancel') {
      console.error('清空数据库失败:', error)
      ElMessage.error('清空数据库失败')
    }
  }
}

const initSampleData = async () => {
  // 示例数据功能已移除
  ElMessage.info('示例数据功能已移除，请手动添加任务')
}

onMounted(() => {
  refreshStatus()
})
</script>

<style scoped>
.database-status {
  padding: 20px;
  max-width: 800px;
  margin: 0 auto;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.status-info {
  margin-bottom: 20px;
}

.actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.debug-info {
  background: #f5f5f5;
  padding: 15px;
  border-radius: 4px;
  border: 1px solid #ddd;
}

.debug-info pre {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  max-height: 300px;
  overflow-y: auto;
}
</style>
