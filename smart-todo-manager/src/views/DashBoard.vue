<template>
  <div class="dashboard">
    <el-row :gutter="20">
      <el-col :span="24">
        <h1>智能待办事项管理器</h1>
      </el-col>
    </el-row>

    <el-row :gutter="20" class="stats-row">
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-number">{{ stats.totalTasks }}</div>
            <div class="stat-label">总任务数</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-number">{{ stats.completedTasks }}</div>
            <div class="stat-label">已完成</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-number">{{ stats.pendingTasks }}</div>
            <div class="stat-label">待完成</div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-number">{{ completionRate }}%</div>
            <div class="stat-label">完成率</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20">
      <el-col :span="12">
        <el-card>
          <template #header>
            <div class="card-header">
              <span>今日任务</span>
              <el-tag size="small">{{ todayTasks.length }}</el-tag>
            </div>
          </template>

          <div v-if="loading" class="loading-container">
            <el-skeleton :rows="3" animated />
          </div>

          <div v-else-if="todayTasks.length === 0" class="empty-container">
            <el-empty description="今日暂无任务" :image-size="80" />
          </div>

          <div v-else class="task-list">
            <div
              v-for="task in todayTasks"
              :key="task.id"
              class="task-item"
            >
              <div class="task-content">
                <div class="task-title">{{ task.title }}</div>
                <div class="task-meta">
                  <el-tag
                    :type="getPriorityType(task.priority)"
                    size="small"
                  >
                    {{ getPriorityText(task.priority) }}
                  </el-tag>
                  <span v-if="task.dueDate" class="due-time">
                    截止: {{ new Date(task.dueDate).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }}
                  </span>
                </div>
              </div>
              <el-button size="small" type="success" circle>
                <el-icon><Check /></el-icon>
              </el-button>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card>
          <template #header>
            <span>任务统计</span>
          </template>

          <div class="stats-overview">
            <div class="stat-item">
              <span class="stat-label">本周完成:</span>
              <span class="stat-value">{{ stats.completedTasks }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">平均完成率:</span>
              <span class="stat-value">{{ completionRate }}%</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">待办任务:</span>
              <span class="stat-value">{{ stats.pendingTasks }}</span>
            </div>
          </div>

          <div class="quick-actions">
            <el-button type="primary" size="small" @click="$router.push('/tasks')">
              查看所有任务
            </el-button>
            <el-button size="small" @click="$router.push('/analytics')">
              详细统计
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTaskStore } from '../stores/taskStore'
import { storeToRefs } from 'pinia'
import { Check } from '@element-plus/icons-vue'

const taskStore = useTaskStore()

// 使用 storeToRefs 保持响应性
const { tasks, loading, stats } = storeToRefs(taskStore)

// 页面加载时获取任务数据
onMounted(async () => {
  await taskStore.loadTasks()
})

// 计算完成率
const completionRate = computed(() => {
  if (stats.value.totalTasks === 0) return 0
  return Math.round(stats.value.completionRate)
})

// 计算今日任务
const todayTasks = computed(() => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return tasks.value.filter(task => {
    if (task.dueDate) {
      const dueDate = new Date(task.dueDate)
      dueDate.setHours(0, 0, 0, 0)
      return dueDate.getTime() === today.getTime() && task.status !== 'completed'
    }
    // 如果没有截止日期，显示今天创建的任务
    const createdDate = new Date(task.createdAt)
    createdDate.setHours(0, 0, 0, 0)
    return createdDate.getTime() === today.getTime() && task.status !== 'completed'
  }).slice(0, 5) // 只显示前5个
})

// 获取优先级显示文本
const getPriorityText = (priority: string) => {
  const texts = {
    urgent: '紧急',
    high: '高',
    medium: '中',
    low: '低'
  }
  return texts[priority as keyof typeof texts] || priority
}

// 获取优先级颜色
const getPriorityType = (priority: string) => {
  const types = {
    urgent: 'danger',
    high: 'warning',
    medium: 'primary',
    low: 'info'
  }
  return types[priority as keyof typeof types] || 'info'
}
</script>

<style scoped>
.dashboard {
  padding: 20px;
}

.stats-row {
  margin: 20px 0;
}

.stat-card {
  text-align: center;
}

.stat-content {
  padding: 20px;
}

.stat-number {
  font-size: 2em;
  font-weight: bold;
  color: #409eff;
}

.stat-label {
  margin-top: 10px;
  color: #666;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.loading-container,
.empty-container {
  padding: 20px;
  text-align: center;
}

.task-list {
  max-height: 300px;
  overflow-y: auto;
}

.task-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #f0f0f0;
}

.task-item:last-child {
  border-bottom: none;
}

.task-content {
  flex: 1;
}

.task-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 4px;
  color: #303133;
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.due-time {
  font-size: 12px;
  color: #909399;
}

.stats-overview {
  margin-bottom: 20px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0f0;
}

.stat-item:last-child {
  border-bottom: none;
}

.stat-label {
  color: #606266;
  font-size: 14px;
}

.stat-value {
  font-weight: 500;
  color: #303133;
}

.quick-actions {
  display: flex;
  gap: 10px;
}
</style>
