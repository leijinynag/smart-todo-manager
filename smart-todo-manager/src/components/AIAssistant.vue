<script setup lang="ts">
import { ref, nextTick, onMounted } from 'vue'
import { useTaskStore } from '../stores/taskStore'
import { useAIStore } from '../stores/aiStore'
import { aiService } from '../services/aiService'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'
import type { Task, TaskSummary } from '../types'

interface ChatMessage {
  type: 'user' | 'ai'
  content: string
  timestamp: Date
}

const taskStore = useTaskStore()
const aiStore = useAIStore()
const { tasks } = storeToRefs(taskStore)
const { config: aiConfig } = storeToRefs(aiStore)

const messages = ref<ChatMessage[]>([])
const inputMessage = ref('')
const isTyping = ref(false)
const chatContainer = ref<HTMLElement>()

// 聊天记录存储
const CHAT_STORAGE_KEY = 'ai-chat-history'
const MAX_MESSAGES = 10 // 最多保留10条消息

const quickQuestions = [
  '今天应该优先做什么？',
  '我的任务完成情况如何？',
  '帮我制定今日计划',
  '有什么效率建议？',
  '分析我的工作模式'
]

const sendMessage = async () => {
  if (!inputMessage.value.trim() || isTyping.value) return

  // 检查AI功能是否启用
  if (!aiStore.isAIEnabled('chatAssistant')) {
    ElMessage.warning('请在AI设置中启用聊天助手功能')
    return
  }

  const userMessage = inputMessage.value.trim()

  // 添加用户消息
  messages.value.push({
    type: 'user',
    content: userMessage,
    timestamp: new Date()
  })

  inputMessage.value = ''
  isTyping.value = true

  // 保存聊天记录
  saveChatHistory()
  await scrollToBottom()

  try {
    // 准备详细的上下文信息
    const context = {
      tasks: tasks.value,
      taskSummary: generateTaskSummary(tasks.value),
      recentActivity: [], // 可以添加最近的活动记录
      userPreferences: {} // 可以添加用户偏好设置
    }

    // 调用AI助手
    const response = await aiService.chatAssistant(userMessage, context, aiConfig.value)

    // 添加AI回复
    messages.value.push({
      type: 'ai',
      content: response,
      timestamp: new Date()
    })

  } catch (error) {
    console.error('AI助手回复失败:', error)
    messages.value.push({
      type: 'ai',
      content: '抱歉，我遇到了一些问题，请稍后再试。',
      timestamp: new Date()
    })
  } finally {
    isTyping.value = false
    // 保存聊天记录
    saveChatHistory()
    await scrollToBottom()
  }
}

const askQuickQuestion = (question: string) => {
  if (isTyping.value) return
  inputMessage.value = question
  sendMessage()
}

// 保存聊天记录到本地存储
const saveChatHistory = () => {
  try {
    // 只保留最近的MAX_MESSAGES条消息
    const recentMessages = messages.value.slice(-MAX_MESSAGES)
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(recentMessages))
  } catch (error) {
    console.error('保存聊天记录失败:', error)
  }
}

// 从本地存储加载聊天记录
const loadChatHistory = () => {
  try {
    const saved = localStorage.getItem(CHAT_STORAGE_KEY)
    if (saved) {
      const savedMessages = JSON.parse(saved)
      // 验证数据格式并恢复Date对象
      messages.value = savedMessages.map((msg: ChatMessage) => ({
        ...msg,
        timestamp: new Date(msg.timestamp)
      }))
    }
  } catch (error) {
    console.error('加载聊天记录失败:', error)
    messages.value = []
  }
}

// 生成任务摘要，让AI了解具体任务内容
const generateTaskSummary = (tasks: Task[]): TaskSummary => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const pendingTasks = tasks.filter(t => t.status === 'todo')
  const completedTasks = tasks.filter(t => t.status === 'completed')
  const todayTasks = tasks.filter(t => {
    if (t.dueDate) {
      const dueDate = new Date(t.dueDate)
      dueDate.setHours(0, 0, 0, 0)
      return dueDate.getTime() === today.getTime()
    }
    return false
  })

  return {
    totalTasks: tasks.length,
    pendingCount: pendingTasks.length,
    completedCount: completedTasks.length,
    todayTasksCount: todayTasks.length,

    // 具体任务内容
    pendingTasks: pendingTasks.slice(0, 10).map(t => ({
      title: t.title,
      description: t.description,
      priority: t.priority,
      category: t.category,
      dueDate: t.dueDate,
      estimatedTime: t.estimatedTime
    })),

    recentCompletedTasks: completedTasks
      .filter(t => t.completedAt && new Date(t.completedAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000))
      .slice(0, 5)
      .map(t => ({
        title: t.title,
        category: t.category,
        completedAt: t.completedAt
      })),

    todayTasks: todayTasks.map(t => ({
      title: t.title,
      priority: t.priority,
      status: t.status,
      estimatedTime: t.estimatedTime
    })),

    // 按分类统计
    categoryStats: {
      work: tasks.filter(t => t.category === 'work').length,
      study: tasks.filter(t => t.category === 'study').length,
      personal: tasks.filter(t => t.category === 'personal').length,
      health: tasks.filter(t => t.category === 'health').length,
      other: tasks.filter(t => t.category === 'other').length
    },

    // 按优先级统计
    priorityStats: {
      urgent: pendingTasks.filter(t => t.priority === 'urgent').length,
      high: pendingTasks.filter(t => t.priority === 'high').length,
      medium: pendingTasks.filter(t => t.priority === 'medium').length,
      low: pendingTasks.filter(t => t.priority === 'low').length
    }
  }
}

const clearChat = () => {
  messages.value = []
  localStorage.removeItem(CHAT_STORAGE_KEY)
}

const formatMessage = (content: string) => {
  // 简单的格式化，将换行转换为<br>
  return content.replace(/\n/g, '<br>')
}

const formatTime = (timestamp: Date) => {
  return timestamp.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

// 将聊天窗口滚动到最底部，确保最新消息可见
const scrollToBottom = async () => {
  // 等待 DOM 更新完成后再执行滚动操作
  await nextTick()
  if (chatContainer.value) {
    // 将滚动条位置设置为内容的最大高度，实现自动滚动到底部
    chatContainer.value.scrollTop = chatContainer.value.scrollHeight
  }
}


onMounted(() => {
  // 加载任务数据
  taskStore.loadTasks()
  // 加载聊天记录
  loadChatHistory()
  // 滚动到底部
  nextTick(() => scrollToBottom())
})
</script>
<template>
  <el-card class="ai-assistant">
    <template #header>
      <div class="assistant-header">
        <span>🤖 AI智能助手</span>
        <el-button size="small" @click="clearChat">清空对话</el-button>
      </div>
    </template>

    <!-- 聊天消息区域 -->
    <div class="chat-container" ref="chatContainer">
      <div v-if="messages.length === 0" class="welcome-message">
        <div class="welcome-content">
          <h3>👋 你好！我是你的AI任务管理助手</h3>
          <p>我可以帮你：</p>
          <ul>
            <li>📋 分析任务完成情况</li>
            <li>⏰ 制定时间规划</li>
            <li>💡 提供效率建议</li>
            <li>📝 生成会议议程</li>
            <li>❓ 回答任务管理问题</li>
          </ul>
          <p>试试问我："今天应该优先做什么？"</p>
        </div>
      </div>

      <div v-for="(message, index) in messages" :key="index" class="message-item">
        <div :class="['message', message.type]">
          <div class="message-avatar">
            <span v-if="message.type === 'user'">👤</span>
            <span v-else>🤖</span>
          </div>
          <div class="message-content">
            <div class="message-text" v-html="formatMessage(message.content)"></div>
            <div class="message-time">{{ formatTime(message.timestamp) }}</div>
          </div>
        </div>
      </div>

      <div v-if="isTyping" class="typing-indicator">
        <div class="message ai">
          <div class="message-avatar">🤖</div>
          <div class="message-content">
            <div class="typing-dots">
              <span></span>
              <span></span>
              <span></span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 输入区域 -->
    <div class="input-area">
      <el-input
        v-model="inputMessage"
        placeholder="输入你的问题..."
        @keyup.enter="sendMessage"
        :disabled="isTyping"
      >
        <template #append>
          <el-button
            @click="sendMessage"
            :disabled="!inputMessage.trim() || isTyping"
            type="primary"
          >
            发送
          </el-button>
        </template>
      </el-input>
    </div>

    <!-- 快捷问题 -->
    <div class="quick-questions">
      <el-tag
        v-for="question in quickQuestions"
        :key="question"
        @click="askQuickQuestion(question)"
        class="quick-question"
        :disabled="isTyping"
      >
        {{ question }}
      </el-tag>
    </div>
  </el-card>
</template>
<style scoped>
.ai-assistant {
  height: 600px;
  display: flex;
  flex-direction: column;
}

.assistant-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.chat-container {
  flex: 1;
  overflow-y: auto;
  padding: 10px 0;
  max-height: 400px;
}

.welcome-message {
  text-align: center;
  padding: 40px 20px;
  color: #666;
}

.welcome-content h3 {
  margin-bottom: 15px;
  color: #409eff;
}

.welcome-content ul {
  text-align: left;
  display: inline-block;
  margin: 15px 0;
}

.welcome-content li {
  margin: 8px 0;
}

.message-item {
  margin-bottom: 15px;
}

.message {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.message.user {
  flex-direction: row-reverse;
}

.message-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}

.message.user .message-avatar {
  background: #409eff;
  color: white;
}

.message-content {
  max-width: 70%;
  min-width: 100px;
}

.message.user .message-content {
  text-align: right;
}

.message-text {
  background: #f5f7fa;
  padding: 10px 15px;
  border-radius: 12px;
  line-height: 1.5;
  word-wrap: break-word;
}

.message.user .message-text {
  background: #409eff;
  color: white;
}

.message-time {
  font-size: 12px;
  color: #999;
  margin-top: 5px;
}

.typing-indicator {
  margin-bottom: 15px;
}

.typing-dots {
  display: flex;
  gap: 4px;
  padding: 10px 15px;
  background: #f5f7fa;
  border-radius: 12px;
  width: fit-content;
}

.typing-dots span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #999;
  animation: typing 1.4s infinite;
}

.typing-dots span:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-dots span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typing {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.5;
  }
  30% {
    transform: translateY(-10px);
    opacity: 1;
  }
}

.input-area {
  margin: 15px 0 10px 0;
}

.quick-questions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.quick-question {
  cursor: pointer;
  transition: all 0.3s;
}

.quick-question:hover {
  background: #409eff;
  color: white;
}

.quick-question:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
