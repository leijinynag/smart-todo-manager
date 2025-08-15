<script setup lang="ts">
import { ref, onMounted, defineAsyncComponent } from 'vue'
import { useRouter } from 'vue-router'
import { useTaskStore } from '../stores/taskStore'
import { useAIStore } from '../stores/aiStore'
import { aiService } from '../services/aiService'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import type { AIInsightReport, ContentGenerationForm } from '../types'

// 动态导入组件以避免类型错误
const AIAssistant = defineAsyncComponent(() => import('../components/AIAssistant.vue'))

const router = useRouter()
const taskStore = useTaskStore()
const aiStore = useAIStore()
const { tasks } = storeToRefs(taskStore)
const { config: aiConfig } = storeToRefs(aiStore)

const timeRange = ref('today')
const loading = ref(false)
const insights = ref<AIInsightReport | null>(null)

const recommendLoading = ref(false)
const recommendations = ref<string[]>([])

const showContentGen = ref(false)
const contentType = ref('')
const contentGenTitle = ref('')
const contentForm = ref<ContentGenerationForm>({})
const contentLoading = ref(false)
const showResult = ref(false)
const generatedContent = ref('')

// 生成智能洞察
const generateInsights = async () => {
  if (!aiStore.isAIEnabled()) {
    ElMessage.warning('请先启用AI功能')
    return
  }

  loading.value = true
  try {
    const result = await aiService.generateInsights(tasks.value, timeRange.value, aiConfig.value)
    insights.value = result
  } catch (error) {
    console.error('生成洞察失败:', error)
    ElMessage.error('生成洞察失败')
  } finally {
    loading.value = false
  }
}

// 获取任务推荐
const getTaskRecommendations = async () => {
  if (!aiStore.isAIEnabled()) {
    ElMessage.warning('请先启用AI功能')
    return
  }

  recommendLoading.value = true
  try {
    const userContext = {
      currentTime: new Date(),
      availableMinutes: 120, // 假设有2小时可用时间
      energyLevel: 'medium' as const,
      tasks: tasks.value,
      recentTasks: tasks.value.filter(t => t.status === 'completed').slice(0, 5)
    }

    const result = await aiService.recommendTasks(userContext, aiConfig.value)
    recommendations.value = result
  } catch (error) {
    console.error('获取推荐失败:', error)
    ElMessage.error('获取推荐失败')
  } finally {
    recommendLoading.value = false
  }
}

// 从推荐创建任务
const createTaskFromRecommendation = (recommendation: string) => {
  // 跳转到任务列表页面并预填充标题
  router.push({
    path: '/tasks',
    query: { title: recommendation }
  })
}

// 显示内容生成对话框
const showContentDialog = (type: string) => {
  contentType.value = type
  contentForm.value = {}

  const titles = {
    meeting_agenda: '生成会议议程',
    email_template: '生成邮件模板',
    project_plan: '生成项目计划'
  }

  contentGenTitle.value = titles[type as keyof typeof titles] || '生成内容'
  showContentGen.value = true
}

// 生成内容
const generateContent = async () => {
  if (!aiStore.isAIEnabled('contentGeneration')) {
    ElMessage.warning('请先启用内容生成功能')
    return
  }

  // 基本表单验证
  if (contentType.value === 'meeting_agenda' && !contentForm.value.topic?.trim()) {
    ElMessage.warning('请输入会议主题')
    return
  }

  if (contentType.value === 'email_template' && !contentForm.value.subject?.trim()) {
    ElMessage.warning('请输入邮件主题')
    return
  }

  if (contentType.value === 'project_plan' && !contentForm.value.projectName?.trim()) {
    ElMessage.warning('请输入项目名称')
    return
  }

  contentLoading.value = true
  try {
    // 处理表单数据，确保格式正确
    const processedForm = { ...contentForm.value }

    // 如果是会议议程，处理参与者字段
    if (contentType.value === 'meeting_agenda' && processedForm.participants) {
      // 如果participants是字符串，保持原样（AI服务已经能处理字符串）
      // 不需要转换为数组，因为我们已经在aiService中处理了这个问题
    }

    const result = await aiService.generateContent(contentType.value, processedForm, aiConfig.value)
    generatedContent.value = result
    showContentGen.value = false
    showResult.value = true
  } catch (error) {
    console.error('内容生成失败:', error)

    // 提供更具体的错误信息
    let errorMessage = '内容生成失败'
    if (error instanceof Error) {
      if (error.message.includes('API')) {
        errorMessage = 'AI服务连接失败，请检查网络连接和API配置'
      } else if (error.message.includes('JSON')) {
        errorMessage = 'AI返回格式异常，请稍后重试'
      } else {
        errorMessage = `生成失败：${error.message}`
      }
    }

    ElMessage.error(errorMessage)
  } finally {
    contentLoading.value = false
  }
}

// 复制内容
const copyContent = () => {
  navigator.clipboard.writeText(generatedContent.value)
  ElMessage.success('内容已复制到剪贴板')
}

onMounted(() => {
  taskStore.loadTasks()
})
</script>
<template>
  <div class="ai-insights">
    <div class="page-header">
      <h1>🧠 AI智能洞察</h1>
      <div class="header-actions">
        <el-select v-model="timeRange" @change="generateInsights">
          <el-option label="今日" value="today" />
          <el-option label="本周" value="week" />
          <el-option label="本月" value="month" />
        </el-select>
        <el-button type="primary" @click="generateInsights" :loading="loading">
          <el-icon><Refresh /></el-icon>
          刷新分析
        </el-button>
      </div>
    </div>

    <el-row :gutter="20">
      <!-- AI助手聊天 -->
      <el-col :span="12">
        <AIAssistant />
      </el-col>

      <!-- 智能洞察分析 -->
      <el-col :span="12">
        <el-card class="insights-card">
          <template #header>
            <span>📊 智能分析报告</span>
          </template>

          <div v-if="loading" class="loading-container">
            <el-skeleton :rows="5" animated />
          </div>

          <div v-else-if="insights" class="insights-content">
            <!-- 总体概述 -->
            <div class="insight-section">
              <h3>📋 总体概述</h3>
              <p class="summary">{{ insights.summary }}</p>
            </div>

            <!-- 成就展示 -->
            <div v-if="insights.achievements.length > 0" class="insight-section">
              <h3>🏆 今日成就</h3>
              <ul class="achievements-list">
                <li v-for="achievement in insights.achievements" :key="achievement">
                  🏆 {{ achievement }}
                </li>
              </ul>
            </div>

            <!-- 模式发现 -->
            <div v-if="insights.patterns.length > 0" class="insight-section">
              <h3>🔍 模式发现</h3>
              <div class="patterns-list">
                <el-tag
                  v-for="pattern in insights.patterns"
                  :key="pattern"
                  type="info"
                  class="pattern-tag"
                >
                  {{ pattern }}
                </el-tag>
              </div>
            </div>

            <!-- 改进建议 -->
            <div v-if="insights.suggestions.length > 0" class="insight-section">
              <h3>💡 改进建议</h3>
              <div class="suggestions-list">
                <div
                  v-for="suggestion in insights.suggestions"
                  :key="suggestion"
                  class="suggestion-item"
                >
                  💡 {{ suggestion }}
                </div>
              </div>
            </div>

            <!-- 下一步重点 -->
            <div v-if="insights.nextFocus" class="insight-section">
              <h3>🎯 下一步重点</h3>
              <el-alert
                :title="insights.nextFocus"
                type="success"
                :closable="false"
                show-icon
              />
            </div>
          </div>

          <div v-else class="empty-insights">
            <el-empty description="暂无分析数据">
              <el-button type="primary" @click="generateInsights">
                开始分析
              </el-button>
            </el-empty>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 智能推荐任务 -->
    <el-row :gutter="20" style="margin-top: 20px;">
      <el-col :span="24">
        <el-card>
          <template #header>
            <div class="card-header">
              <span>🎯 AI任务推荐</span>
              <el-button size="small" @click="getTaskRecommendations" :loading="recommendLoading">
                获取推荐
              </el-button>
            </div>
          </template>

          <div v-if="recommendLoading" class="loading-container">
            <el-skeleton :rows="3" animated />
          </div>

          <div v-else-if="recommendations.length > 0" class="recommendations">
            <div
              v-for="(rec, index) in recommendations"
              :key="index"
              class="recommendation-item"
            >
              <div class="rec-content">
                <h4>{{ rec }}</h4>
              </div>
              <el-button size="small" type="primary" @click="createTaskFromRecommendation(rec)">
                创建任务
              </el-button>
            </div>
          </div>

          <div v-else class="empty-recommendations">
            <p>点击"获取推荐"来获得AI任务建议</p>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 内容生成工具 -->
    <el-row :gutter="20" style="margin-top: 20px;">
      <el-col :span="24">
        <el-card>
          <template #header>
            <span>✍️ AI内容生成</span>
          </template>

          <div class="content-tools">
            <el-button @click="showContentDialog('meeting_agenda')">
              📅 生成会议议程
            </el-button>
            <el-button @click="showContentDialog('email_template')">
              📧 生成邮件模板
            </el-button>
            <el-button @click="showContentDialog('project_plan')">
              📋 生成项目计划
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 内容生成对话框 -->
    <el-dialog v-model="showContentGen" :title="contentGenTitle" width="600px">
      <el-form :model="contentForm" label-width="100px">
        <el-form-item v-if="contentType === 'meeting_agenda'" label="会议主题">
          <el-input v-model="contentForm.topic" placeholder="请输入会议主题" />
        </el-form-item>
        <el-form-item v-if="contentType === 'meeting_agenda'" label="参与者">
          <el-input v-model="contentForm.participants" placeholder="请输入参与者，用逗号分隔" />
        </el-form-item>
        <el-form-item v-if="contentType === 'meeting_agenda'" label="会议时长">
          <el-input-number v-model="contentForm.duration" :min="15" :max="480" />
          <span style="margin-left: 10px;">分钟</span>
        </el-form-item>

        <el-form-item v-if="contentType === 'email_template'" label="邮件主题">
          <el-input v-model="contentForm.subject" placeholder="请输入邮件主题" />
        </el-form-item>
        <el-form-item v-if="contentType === 'email_template'" label="收件人">
          <el-input v-model="contentForm.recipient" placeholder="请输入收件人" />
        </el-form-item>

        <el-form-item v-if="contentType === 'project_plan'" label="项目名称">
          <el-input v-model="contentForm.projectName" placeholder="请输入项目名称" />
        </el-form-item>
        <el-form-item v-if="contentType === 'project_plan'" label="项目描述">
          <el-input v-model="contentForm.description" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="showContentGen = false">取消</el-button>
        <el-button type="primary" @click="generateContent" :loading="contentLoading">
          生成内容
        </el-button>
      </template>
    </el-dialog>

    <!-- 生成结果对话框 -->
    <el-dialog v-model="showResult" title="生成结果" width="700px">
      <div class="generated-content">
        <pre>{{ generatedContent }}</pre>
      </div>
      <template #footer>
        <el-button @click="copyContent">复制内容</el-button>
        <el-button type="primary" @click="showResult = false">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>



<style scoped>
.ai-insights {
  padding: 20px;
  min-height: 100vh;
  background: #f5f7fa;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.page-header h1 {
  margin: 0;
  color: #303133;
}

.header-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.insights-card {
  height: 600px;
}

.loading-container {
  padding: 20px;
}

.insights-content {
  max-height: 500px;
  overflow-y: auto;
}

.insight-section {
  margin-bottom: 25px;
  padding-bottom: 15px;
  border-bottom: 1px solid #ebeef5;
}

.insight-section:last-child {
  border-bottom: none;
}

.insight-section h3 {
  margin: 0 0 10px 0;
  color: #409eff;
  font-size: 16px;
}

.summary {
  color: #606266;
  line-height: 1.6;
  margin: 0;
}

.achievements-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.achievements-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  color: #67c23a;
}

.patterns-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pattern-tag {
  margin: 0;
}

.suggestions-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.suggestion-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px;
  background: #f8f9ff;
  border-radius: 6px;
  margin-bottom: 8px;
}

.empty-insights {
  text-align: center;
  padding: 40px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.recommendations {
  max-height: 300px;
  overflow-y: auto;
}

.recommendation-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  margin-bottom: 10px;
  transition: border-color 0.3s;
}

.recommendation-item:hover {
  border-color: #c6e2ff;
}

.rec-content h4 {
  margin: 0;
  color: #303133;
  font-size: 14px;
}

.empty-recommendations {
  text-align: center;
  padding: 20px;
  color: #909399;
}

.content-tools {
  display: flex;
  gap: 15px;
  flex-wrap: wrap;
}

.generated-content {
  max-height: 400px;
  overflow-y: auto;
  background: #f5f7fa;
  padding: 15px;
  border-radius: 6px;
  border: 1px solid #ebeef5;
}

.generated-content pre {
  margin: 0;
  white-space: pre-wrap;
  word-wrap: break-word;
  font-family: inherit;
  line-height: 1.6;
}
</style>
