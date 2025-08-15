<template>
  <div class="pomodoro">
    <div class="pomodoro-header">
      <h1>番茄钟</h1>
      <el-button @click="showSettings = true">
        <el-icon><Setting /></el-icon>
        设置
      </el-button>
    </div>

    <!-- 主要计时器区域 -->
    <div class="timer-section">
      <el-card class="timer-card">
        <!-- 当前任务显示 -->
        <div v-if="currentTask" class="current-task">
          <h3>当前任务</h3>
          <div class="task-info">
            <span class="task-title">{{ currentTask.title }}</span>
            <el-tag :type="getPriorityType(currentTask.priority)" size="small">
              {{ getPriorityText(currentTask.priority) }}
            </el-tag>
          </div>
        </div>

        <!-- 计时器显示 -->
        <div class="timer-display">
          <div class="timer-circle">
            <el-progress
              type="circle"
              :percentage="progressPercentage"
              :width="200"
              :stroke-width="8"
              :color="timerColor"
            >
              <div class="timer-content">
                <div class="timer-time">{{ formatTime(timeLeft) }}</div>
                <div class="timer-mode">{{ currentModeText }}</div>
              </div>
            </el-progress>
          </div>
        </div>

        <!-- 控制按钮 -->
        <div class="timer-controls">
          <el-button
            :type="isRunning ? 'warning' : 'primary'"
            size="large"
            @click="toggleTimer"
          >
            <el-icon>
              <VideoPause v-if="isRunning" />
              <VideoPlay v-else />
            </el-icon>
            {{ isRunning ? '暂停' : '开始' }}
          </el-button>

          <el-button size="large" @click="resetTimer">
            <el-icon><RefreshRight /></el-icon>
            重置
          </el-button>

          <el-button size="large" @click="skipSession">
            <el-icon><DArrowRight /></el-icon>
            跳过
          </el-button>
        </div>

        <!-- 会话统计 -->
        <div class="session-stats">
          <div class="stat-item">
            <span class="stat-label">今日完成</span>
            <span class="stat-value">{{ todayCompletedSessions }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">总计时间</span>
            <span class="stat-value">{{ formatTotalTime(todayTotalTime) }}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">当前轮次</span>
            <span class="stat-value">{{ currentCycle }}/{{ settings.longBreakInterval }}</span>
          </div>
        </div>
      </el-card>
    </div>

    <!-- 任务选择区域 -->
    <div class="task-selection">
      <el-card>
        <template #header>
          <span>选择任务</span>
        </template>

        <div v-if="availableTasks.length === 0" class="no-tasks">
          <el-empty description="暂无待办任务" />
        </div>

        <div v-else class="task-list">
          <div
            v-for="task in availableTasks"
            :key="task.id"
            class="task-item"
            :class="{ 'selected': currentTask?.id === task.id }"
            @click="selectTask(task)"
          >
            <div class="task-content">
              <div class="task-title">{{ task.title }}</div>
              <div class="task-meta">
                <el-tag :type="getPriorityType(task.priority)" size="small">
                  {{ getPriorityText(task.priority) }}
                </el-tag>
                <span class="estimated-time">预估 {{ task.estimatedTime || 25 }}分钟</span>
              </div>
            </div>
            <el-button
              v-if="currentTask?.id === task.id"
              type="success"
              size="small"
              circle
            >
              <el-icon><Check /></el-icon>
            </el-button>
          </div>
        </div>
      </el-card>
    </div>

    <!-- 设置对话框 -->
    <el-dialog v-model="showSettings" title="番茄钟设置" width="400px">
      <el-form :model="settings" label-width="120px">
        <el-form-item label="工作时长">
          <el-input-number
            v-model="settings.workDuration"
            :min="1"
            :max="60"
            :step="1"
          />
          <span style="margin-left: 10px;">分钟</span>
        </el-form-item>

        <el-form-item label="短休息时长">
          <el-input-number
            v-model="settings.shortBreakDuration"
            :min="1"
            :max="30"
            :step="1"
          />
          <span style="margin-left: 10px;">分钟</span>
        </el-form-item>

        <el-form-item label="长休息时长">
          <el-input-number
            v-model="settings.longBreakDuration"
            :min="1"
            :max="60"
            :step="1"
          />
          <span style="margin-left: 10px;">分钟</span>
        </el-form-item>

        <el-form-item label="长休息间隔">
          <el-input-number
            v-model="settings.longBreakInterval"
            :min="2"
            :max="8"
            :step="1"
          />
          <span style="margin-left: 10px;">个番茄钟后</span>
        </el-form-item>

        <el-form-item label="自动开始休息">
          <el-switch v-model="settings.autoStartBreak" />
        </el-form-item>

        <el-form-item label="声音提醒">
          <el-switch v-model="settings.soundEnabled" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="showSettings = false">取消</el-button>
        <el-button type="primary" @click="saveSettings">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watchEffect } from 'vue'
import { useTaskStore } from '../stores/taskStore'
import { storeToRefs } from 'pinia'
import { ElMessage, ElNotification } from 'element-plus'
import {
  Setting, VideoPause, VideoPlay, RefreshRight, DArrowRight, Check
} from '@element-plus/icons-vue'
import type { Task, Priority } from '../types'

// 番茄钟模式枚举
enum PomodoroMode {
  WORK = 'work',
  SHORT_BREAK = 'short_break',
  LONG_BREAK = 'long_break'
}

// 番茄钟设置接口
interface PomodoroSettings {
  workDuration: number          // 工作时长（分钟）
  shortBreakDuration: number    // 短休息时长（分钟）
  longBreakDuration: number     // 长休息时长（分钟）
  longBreakInterval: number     // 长休息间隔（几个番茄钟后）
  autoStartBreak: boolean       // 自动开始休息
  soundEnabled: boolean         // 声音提醒
}

const taskStore = useTaskStore()
const { tasks } = storeToRefs(taskStore)

// 响应式数据
const isRunning = ref(false)              // 是否正在运行
const currentMode = ref(PomodoroMode.WORK) // 当前模式
const timeLeft = ref(25 * 60)             // 剩余时间（秒）
const currentTask = ref<Task | null>(null) // 当前选择的任务
const currentCycle = ref(1)               // 当前轮次
const showSettings = ref(false)           // 显示设置对话框
const timer = ref<number | null>(null)    // 计时器ID

// 番茄钟设置
const settings = ref<PomodoroSettings>({
  workDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  longBreakInterval: 4,
  autoStartBreak: true,
  soundEnabled: true
})

// 今日统计数据
const todayCompletedSessions = ref(0)
const todayTotalTime = ref(0)

// 计算属性
const availableTasks = computed(() => {
  return tasks.value.filter(task => task.status !== 'completed')
})

const progressPercentage = computed(() => {
  const totalTime = getCurrentModeDuration() * 60
  return Math.round(((totalTime - timeLeft.value) / totalTime) * 100)
})

const timerColor = computed(() => {
  switch (currentMode.value) {
    case PomodoroMode.WORK:
      return '#409EFF'
    case PomodoroMode.SHORT_BREAK:
      return '#67C23A'
    case PomodoroMode.LONG_BREAK:
      return '#E6A23C'
    default:
      return '#409EFF'
  }
})

const currentModeText = computed(() => {
  switch (currentMode.value) {
    case PomodoroMode.WORK:
      return '工作时间'
    case PomodoroMode.SHORT_BREAK:
      return '短休息'
    case PomodoroMode.LONG_BREAK:
      return '长休息'
    default:
      return '工作时间'
  }
})

// 工具方法
const formatTime = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`
}

const formatTotalTime = (minutes: number): string => {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours > 0) {
    return `${hours}小时${remainingMinutes}分钟`
  }
  return `${remainingMinutes}分钟`
}

const getCurrentModeDuration = (): number => {
  switch (currentMode.value) {
    case PomodoroMode.WORK:
      return settings.value.workDuration
    case PomodoroMode.SHORT_BREAK:
      return settings.value.shortBreakDuration
    case PomodoroMode.LONG_BREAK:
      return settings.value.longBreakDuration
    default:
      return settings.value.workDuration
  }
}

const getPriorityType = (priority: Priority): string => {
  switch (priority) {
    case 'high':
      return 'danger'
    case 'medium':
      return 'warning'
    case 'low':
      return 'info'
    default:
      return 'info'
  }
}

const getPriorityText = (priority: Priority): string => {
  switch (priority) {
    case 'high':
      return '高优先级'
    case 'medium':
      return '中优先级'
    case 'low':
      return '低优先级'
    default:
      return '普通'
  }
}

// 声音提醒
const playNotificationSound = () => {
  if (!settings.value.soundEnabled) return

  // 扩展类型定义以支持webkitAudioContext
  interface ExtendedWindow extends Window {
    webkitAudioContext?: typeof AudioContext
  }

  // 创建音频上下文，兼容旧版WebKit
  const AudioCtx = window.AudioContext || (window as ExtendedWindow).webkitAudioContext
  if (!AudioCtx) return
  
  const audioContext = new AudioCtx()
  const oscillator = audioContext.createOscillator()
  const gainNode = audioContext.createGain()

  oscillator.connect(gainNode)
  gainNode.connect(audioContext.destination)

  oscillator.frequency.setValueAtTime(800, audioContext.currentTime)
  gainNode.gain.setValueAtTime(0.3, audioContext.currentTime)

  oscillator.start()
  oscillator.stop(audioContext.currentTime + 0.2)
}

// 主要方法
const toggleTimer = () => {
  if (isRunning.value) {
    pauseTimer()
  } else {
    startTimer()
  }
}

const startTimer = () => {
  if (!currentTask.value && currentMode.value === PomodoroMode.WORK) {
    ElMessage.warning('请先选择一个任务')
    return
  }

  isRunning.value = true
  timer.value = window.setInterval(() => {
    timeLeft.value--

    if (timeLeft.value <= 0) {
      completeSession()
    }
  }, 1000)
}

const pauseTimer = () => {
  isRunning.value = false
  if (timer.value) {
    clearInterval(timer.value)
    timer.value = null
  }
}

const resetTimer = () => {
  pauseTimer()
  timeLeft.value = getCurrentModeDuration() * 60
}

const skipSession = () => {
  pauseTimer()
  completeSession()
}

const completeSession = () => {
  pauseTimer()
  playNotificationSound()

  // 更新统计数据
  if (currentMode.value === PomodoroMode.WORK) {
    todayCompletedSessions.value++
    todayTotalTime.value += settings.value.workDuration

    // 更新任务的最后工作时间
    if (currentTask.value) {
      taskStore.updateTask(currentTask.value.id, {
        updatedAt: new Date()
      })
    }
  }

  // 切换到下一个模式
  switchToNextMode()

  // 显示通知
  showSessionCompleteNotification()
}

const switchToNextMode = () => {
  if (currentMode.value === PomodoroMode.WORK) {
    // 工作完成后，判断是短休息还是长休息
    if (currentCycle.value % settings.value.longBreakInterval === 0) {
      currentMode.value = PomodoroMode.LONG_BREAK
    } else {
      currentMode.value = PomodoroMode.SHORT_BREAK
    }
    currentCycle.value++
  } else {
    // 休息完成后，回到工作模式
    currentMode.value = PomodoroMode.WORK
  }

  // 重置计时器
  timeLeft.value = getCurrentModeDuration() * 60

  // 自动开始休息
  if (settings.value.autoStartBreak && currentMode.value !== PomodoroMode.WORK) {
    setTimeout(() => {
      startTimer()
    }, 1000)
  }
}

const showSessionCompleteNotification = () => {
  const modeText = currentModeText.value
  ElNotification({
    title: '番茄钟完成',
    message: `${modeText}已完成！`,
    type: 'success',
    duration: 3000
  })
}

const selectTask = (task: Task) => {
  if (isRunning.value) {
    ElMessage.warning('请先暂停当前计时器')
    return
  }

  currentTask.value = task
  ElMessage.success(`已选择任务：${task.title}`)
}

const saveSettings = () => {
  // 保存设置到本地存储
  localStorage.setItem('pomodoroSettings', JSON.stringify(settings.value))

  // 如果当前没有运行，更新计时器时间
  if (!isRunning.value) {
    timeLeft.value = getCurrentModeDuration() * 60
  }

  showSettings.value = false
  ElMessage.success('设置已保存')
}

const loadSettings = () => {
  const savedSettings = localStorage.getItem('pomodoroSettings')
  if (savedSettings) {
    try {
      const parsed = JSON.parse(savedSettings)
      settings.value = { ...settings.value, ...parsed }
    } catch (error) {
      console.error('加载设置失败:', error)
    }
  }
}

const loadTodayStats = () => {
  const today = new Date().toDateString()
  const savedStats = localStorage.getItem(`pomodoroStats_${today}`)
  if (savedStats) {
    try {
      const parsed = JSON.parse(savedStats)
      todayCompletedSessions.value = parsed.completedSessions || 0
      todayTotalTime.value = parsed.totalTime || 0
    } catch (error) {
      console.error('加载统计数据失败:', error)
    }
  }
}

const saveTodayStats = () => {
  const today = new Date().toDateString()
  const stats = {
    completedSessions: todayCompletedSessions.value,
    totalTime: todayTotalTime.value
  }
  localStorage.setItem(`pomodoroStats_${today}`, JSON.stringify(stats))
}

// 生命周期钩子
onMounted(() => {
  loadSettings()
  loadTodayStats()

  // 初始化计时器时间
  timeLeft.value = getCurrentModeDuration() * 60

  // 监听页面可见性变化
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onUnmounted(() => {
  if (timer.value) {
    clearInterval(timer.value)
  }
  saveTodayStats()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  unwatchStats()
})

const handleVisibilityChange = () => {
  // 当页面不可见时暂停计时器，可见时恢复
  if (document.hidden && isRunning.value) {
    pauseTimer()
    ElMessage.info('页面不可见，计时器已暂停')
  }
}

// 监听统计数据变化，自动保存
const saveStatsDebounced = (() => {
  let timeout: number
  return () => {
    clearTimeout(timeout)
    timeout = window.setTimeout(saveTodayStats, 1000)
  }
})()

// 监听统计数据变化
const unwatchStats = watchEffect(() => {
  // 监听统计数据变化
  todayCompletedSessions.value
  todayTotalTime.value
  saveStatsDebounced()
})
</script>

<style scoped>
.pomodoro {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
}

.pomodoro-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
}

.pomodoro-header h1 {
  margin: 0;
  color: #303133;
  font-size: 28px;
  font-weight: 600;
}

.timer-section {
  margin-bottom: 30px;
}

.timer-card {
  text-align: center;
  padding: 30px;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.current-task {
  margin-bottom: 30px;
  padding: 20px;
  background: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #409EFF;
}

.current-task h3 {
  margin: 0 0 10px 0;
  color: #606266;
  font-size: 16px;
  font-weight: 500;
}

.task-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.task-title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.timer-display {
  margin: 30px 0;
}

.timer-circle {
  display: inline-block;
}

.timer-content {
  text-align: center;
}

.timer-time {
  font-size: 32px;
  font-weight: 700;
  color: #303133;
  margin-bottom: 5px;
}

.timer-mode {
  font-size: 14px;
  color: #909399;
  font-weight: 500;
}

.timer-controls {
  display: flex;
  justify-content: center;
  gap: 15px;
  margin: 30px 0;
}

.timer-controls .el-button {
  padding: 12px 24px;
  font-size: 16px;
  border-radius: 8px;
}

.session-stats {
  display: flex;
  justify-content: center;
  gap: 40px;
  margin-top: 30px;
  padding-top: 20px;
  border-top: 1px solid #EBEEF5;
}

.stat-item {
  text-align: center;
}

.stat-label {
  display: block;
  font-size: 14px;
  color: #909399;
  margin-bottom: 5px;
}

.stat-value {
  display: block;
  font-size: 20px;
  font-weight: 600;
  color: #303133;
}

.task-selection {
  margin-bottom: 30px;
}

.task-selection .el-card {
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.no-tasks {
  padding: 40px 0;
}

.task-list {
  max-height: 400px;
  overflow-y: auto;
}

.task-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px;
  margin-bottom: 10px;
  border: 2px solid #EBEEF5;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s ease;
}

.task-item:hover {
  border-color: #409EFF;
  background-color: #f0f9ff;
}

.task-item.selected {
  border-color: #409EFF;
  background-color: #ecf5ff;
}

.task-content {
  flex: 1;
  text-align: left;
}

.task-item .task-title {
  font-size: 16px;
  font-weight: 500;
  color: #303133;
  margin-bottom: 8px;
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.estimated-time {
  font-size: 12px;
  color: #909399;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .pomodoro {
    padding: 15px;
  }

  .pomodoro-header {
    flex-direction: column;
    gap: 15px;
    text-align: center;
  }

  .timer-card {
    padding: 20px;
  }

  .timer-time {
    font-size: 28px;
  }

  .timer-controls {
    flex-direction: column;
    align-items: center;
  }

  .timer-controls .el-button {
    width: 200px;
  }

  .session-stats {
    flex-direction: column;
    gap: 20px;
  }

  .task-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }
}

/* 动画效果 */
.timer-circle {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.02);
  }
  100% {
    transform: scale(1);
  }
}

.task-item {
  animation: slideIn 0.3s ease-out;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 深色模式支持 */
@media (prefers-color-scheme: dark) {
  .timer-card {
    background-color: #1d1e1f;
    border-color: #414243;
  }

  .current-task {
    background-color: #2d2e2f;
    border-left-color: #409EFF;
  }

  .task-item {
    background-color: #1d1e1f;
    border-color: #414243;
  }

  .task-item:hover,
  .task-item.selected {
    background-color: #2d2e2f;
  }
}
</style>
