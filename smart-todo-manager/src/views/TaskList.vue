<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Plus, Search, Edit, Check, Delete, RefreshLeft, Menu, MagicStick } from '@element-plus/icons-vue'
import type { Task, Priority, TaskStatus, TaskCategory, DragEvent, DragMoveEvent } from '../types'
import {ElMessage,ElMessageBox} from 'element-plus'
import { useTaskStore } from '../stores/taskStore'
import { storeToRefs } from 'pinia'
import draggable from 'vuedraggable'
import { aiService } from '../services/aiService'
import { useAIStore } from '../stores/aiStore'

const route = useRoute()

const taskStore=useTaskStore()
const {tasks}=storeToRefs(taskStore)

const aiStore = useAIStore()
const { config: aiConfig } = storeToRefs(aiStore)//保持响应式特性
//表单相关
const showAddDialog=ref(false)
const taskForm=ref({
  title:'',
  description:'',
  priority:'medium' as Priority,
  category:'other' as TaskCategory,
  dueDate:'',
  estimatedTime:60
})

// AI建议相关
const aiSuggestions = ref({
  category: null as TaskCategory | null,
  priority: null as Priority | null,
  estimatedTime: null as number | null,
  confidence: 0 // 建议的置信度 0-100
})
const showAISuggestions = ref(false)
const isAnalyzing = ref(false)
const isBreakingDown = ref(false)
const subtasks = ref<string[]>([])

// 编辑相关
const showEditDialog = ref(false)
const editingTask = ref<Task | null>(null)
const editForm = ref({
  title: '',
  description: '',
  priority: 'medium' as Priority,
  category: 'other' as TaskCategory,
  dueDate: '',
  estimatedTime: 60
})



//筛选相关
const filterStatus = ref<string>('')
const filterPriority = ref<string>('')
const filterCategory = ref<string>('')
const searchText = ref<string>('')



//页面加载时获取任务
onMounted(async()=>{
  try {
    await taskStore.loadTasks()
    // 加载AI配置
    aiStore.loadConfig()
    
    // 处理路由查询参数 - 来自AI推荐的任务标题
    if (route.query.title) {
      taskForm.value.title = route.query.title as string
      showAddDialog.value = true // 自动打开添加任务对话框
    }
  } catch (error) {
    console.error('加载数据失败:', error)
  }
})
// 可拖拽的任务列表（响应式数据）
const draggableTasks = ref<Task[]>([])

// 计算属性：筛选后的任务
const filteredTasks = computed(() => {
  return tasks.value.filter(task => {
    const matchesStatus = !filterStatus.value || task.status === filterStatus.value
    const matchesPriority = !filterPriority.value || task.priority === filterPriority.value
    const matchesCategory = !filterCategory.value || task.category === filterCategory.value
    const matchesSearch = !searchText.value ||
      task.title.toLowerCase().includes(searchText.value.toLowerCase())

    return matchesStatus && matchesPriority && matchesCategory && matchesSearch
  })
})

// 监听筛选结果变化，更新可拖拽列表
watch(filteredTasks, (newTasks) => {
  draggableTasks.value = [...newTasks]
}, { immediate: true })


//拖拽相关
const isDragging = ref(false)//标记是否正在拖拽
//处理拖拽排序
const handleDragEnd = async (evt: DragEvent) => {
  isDragging.value = false
  if (evt.oldIndex === evt.newIndex) return

  try {
    // 使用拖拽后的任务列表顺序
    const currentTasks = draggableTasks.value

    // 更新所有任务的 order 字段
    const updatePromises = currentTasks.map((task, index) => {
      return taskStore.updateTask(task.id, { order: index })
    })

    // 批量更新任务顺序
    await Promise.all(updatePromises)

    // 重新加载任务以确保数据一致性
    await taskStore.loadTasks()

    ElMessage.success('任务排序更新成功')
  } catch (error) {
    ElMessage.error('任务排序更新失败')
    // 重新加载任务以恢复原始顺序
    await taskStore.loadTasks()
  }
}

  //拖拽开始时的处理
  const handleDragStart=()=>{
    isDragging.value=true
  }
  //拖拽移动时的处理
const handleDragMove=(evt: DragMoveEvent)=>{
  //在这里添加拖拽移动时的处理逻辑
  console.log('Drag move event:', evt)
  return true
}
//添加任务

const handleAddTask=async()=>{
  try{
    await taskStore.addTask({
      title:taskForm.value.title,
      description:taskForm.value.description,
      priority:taskForm.value.priority,
      status:'todo' as TaskStatus,
      category:taskForm.value.category,
      dueDate:taskForm.value.dueDate? new Date(taskForm.value.dueDate):undefined,
      estimatedTime:taskForm.value.estimatedTime,
      tags:[]
    })
    ElMessage.success('任务添加成功')
    showAddDialog.value=false
    resetForm()
  }catch(error){
    ElMessage.error('添加任务失败')
  }
}
//切换任务状态
const toggleTaskStatus = async(task: Task) => {
  const newStatus=task.status==='completed'?'todo':'completed'
  try{
    await taskStore.updateTask(task.id,{
      status:newStatus as TaskStatus,
      completedAt:newStatus==='completed'?new Date():undefined
    })
    ElMessage.success('任务状态更新成功')
  }catch(error){
    ElMessage.error('任务状态更新失败')
  }
}
//删除任务
const deleteTask =async (taskId: string) => {
  try{
    await ElMessageBox.confirm('你确定要删除这个任务吗？','确认删除',{
      confirmButtonText:'删除',
      cancelButtonText:'取消',
      type:'warning'
    })
    await taskStore.deleteTask(taskId)
    ElMessage.success('任务删除成功')
  }catch(error){
    if(error!=='cancel'){
      ElMessage.error('删除任务失败')
    }
  }
}
// 工具函数
const getPriorityType = (priority: Priority) => {
  const types = {
    urgent: 'danger',
    high: 'warning',
    medium: 'primary',
    low: 'info'
  }
  return types[priority] || 'info'
}

const getPriorityText = (priority: Priority) => {
  const texts = {
    urgent: '紧急',
    high: '高',
    medium: '中',
    low: '低'
  }
  return texts[priority] || priority
}

const getCategoryType = (category: TaskCategory) => {
  return 'success'
}

const getCategoryText = (category: TaskCategory) => {
  const texts = {
    work: '工作',
    personal: '个人',
    study: '学习',
    health: '健康',
    other: '其他'
  }
  return texts[category] || category
}

const formatDate = (date: Date) => {
  return new Date(date).toLocaleDateString('zh-CN')
}

// 编辑任务
const editTask = (task: Task) => {
  editingTask.value = task
  editForm.value = {
    title: task.title,
    description: task.description || '',
    priority: task.priority,
    category: task.category,
    dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 19) : '',
    estimatedTime: task.estimatedTime || 60
  }
  showEditDialog.value = true
}

// 保存编辑
const handleEditTask = async () => {
  if (!editingTask.value) return

  try {
    await taskStore.updateTask(editingTask.value.id, {
      title: editForm.value.title,
      description: editForm.value.description,
      priority: editForm.value.priority,
      category: editForm.value.category,
      dueDate: editForm.value.dueDate ? new Date(editForm.value.dueDate) : undefined,
      estimatedTime: editForm.value.estimatedTime
    })

    ElMessage.success('任务更新成功')
    showEditDialog.value = false
    editingTask.value = null
  } catch (error) {
    ElMessage.error('更新任务失败')
  }
}

// 取消编辑
const cancelEdit = () => {
  showEditDialog.value = false
  editingTask.value = null
}

// 重置表单
const resetForm = () => {
  taskForm.value = {
    title: '',
    description: '',
    priority: 'medium' as Priority,
    category: 'other' as TaskCategory,
    dueDate: '',
    estimatedTime: 60
  }
  // 重置AI建议
  aiSuggestions.value = {
    category: null,
    priority: null,
    estimatedTime: null,
    confidence: 0
  }
  showAISuggestions.value = false
}

// AI智能分析任务
const analyzeTaskWithAI = async () => {
  // 检查AI功能是否启用
  if (!aiStore.isAIEnabled('smartClassification')) {
    ElMessage.warning('AI智能分类功能未启用，请在设置中开启')
    return
  }

  if (!taskForm.value.title.trim()) {
    ElMessage.warning('请先输入任务标题')
    return
  }

  isAnalyzing.value = true

  try {
    // 使用统一AI服务分析任务
    const suggestedCategory = await aiService.classifyTask(
      taskForm.value.title,
      taskForm.value.description,
      aiConfig.value
    )

    const suggestedPriority = await aiService.suggestPriority({
      title: taskForm.value.title,
      description: taskForm.value.description,
      category: suggestedCategory,
      dueDate: taskForm.value.dueDate ? new Date(taskForm.value.dueDate) : undefined
    }, aiConfig.value)

    const suggestedTime = await aiService.estimateTime({
      title: taskForm.value.title,
      description: taskForm.value.description,
      category: suggestedCategory
    }, tasks.value, aiConfig.value)

    // 计算置信度
    const confidence = calculateConfidence(taskForm.value.title, taskForm.value.description, suggestedCategory)

    aiSuggestions.value = {
      category: suggestedCategory,
      priority: suggestedPriority,
      estimatedTime: suggestedTime,
      confidence
    }

    showAISuggestions.value = true

    // 根据设置自动应用高置信度建议
    if (aiConfig.value.localSettings.autoApplyHighConfidence && confidence >= 80) {
      applyAllAISuggestions()
      ElMessage.success('AI分析完成！已自动应用高置信度建议')
    } else if (confidence < aiConfig.value.localSettings.confidenceThreshold) {
      ElMessage.warning(`AI分析完成！置信度较低(${confidence}%)，建议手动检查`)
    } else {
      ElMessage.success('AI分析完成！')
    }

  } catch (error) {
    console.error('AI分析失败:', error)
    ElMessage.error('AI分析失败，请稍后重试')
  } finally {
    isAnalyzing.value = false
  }
}

// 计算AI建议的置信度
const calculateConfidence = (title: string, description: string, suggestedCategory: TaskCategory): number => {
  const text = (title + ' ' + (description || '')).toLowerCase()

  // 调试信息
  console.log('计算置信度:', { title, description, suggestedCategory, text })

  const categoryKeywords = {
    work: ['工作', '会议', '报告', '项目', '客户', '开发', '编程', '代码', '测试', '部署', '需求', '设计', '销售', '市场'],
    study: ['学习', '课程', '考试', '作业', '复习', '阅读', '研究', '书籍', '教程', '笔记', '知识', '技能', '证书'],
    health: ['运动', '健身', '跑步', '医院', '体检', '锻炼', '游泳', '瑜伽', '看病', '药物', '治疗', '保健'],
    personal: ['购物', '家务', '朋友', '家人', '娱乐', '电影', '游戏', '旅行', '聚会', '生日', '节日', '礼物'],
    other: []
  }

  const keywords = categoryKeywords[suggestedCategory] || []
  console.log('关键词列表:', keywords)

  // 计算匹配的关键词
  const matchedKeywords = keywords.filter(keyword => text.includes(keyword))
  const matchCount = matchedKeywords.length

  console.log('匹配的关键词:', matchedKeywords, '匹配数量:', matchCount)

  // 根据匹配敏感度调整置信度
  const sensitivity = aiConfig.value.localSettings.keywordSensitivity
  let baseConfidence = 30

  if (matchCount === 0) {
    baseConfidence = 30
  } else if (matchCount === 1) {
    baseConfidence = sensitivity === 'high' ? 70 : sensitivity === 'medium' ? 60 : 50
  } else if (matchCount === 2) {
    baseConfidence = sensitivity === 'high' ? 85 : sensitivity === 'medium' ? 80 : 75
  } else {
    baseConfidence = sensitivity === 'high' ? 95 : sensitivity === 'medium' ? 90 : 85
  }

  // 如果标题中包含关键词，额外加分
  const titleMatches = keywords.filter(keyword => title.toLowerCase().includes(keyword)).length
  if (titleMatches > 0) {
    baseConfidence += Math.min(10, titleMatches * 5)
  }

  const finalConfidence = Math.min(95, Math.max(30, baseConfidence))
  console.log('最终置信度:', finalConfidence)

  return finalConfidence
}

// 应用AI建议
const applyAISuggestion = (type: 'category' | 'priority' | 'estimatedTime') => {
  if (type === 'category' && aiSuggestions.value.category) {
    taskForm.value.category = aiSuggestions.value.category
  } else if (type === 'priority' && aiSuggestions.value.priority) {
    taskForm.value.priority = aiSuggestions.value.priority
  } else if (type === 'estimatedTime' && aiSuggestions.value.estimatedTime) {
    taskForm.value.estimatedTime = aiSuggestions.value.estimatedTime
  }

  ElMessage.success('已应用AI建议')
}

// 应用所有AI建议
const applyAllAISuggestions = () => {
  if (aiSuggestions.value.category) {
    taskForm.value.category = aiSuggestions.value.category
  }
  if (aiSuggestions.value.priority) {
    taskForm.value.priority = aiSuggestions.value.priority
  }
  if (aiSuggestions.value.estimatedTime) {
    taskForm.value.estimatedTime = aiSuggestions.value.estimatedTime
  }

  ElMessage.success('已应用所有AI建议')
}

// 获取置信度标签类型
const getConfidenceType = (confidence: number) => {
  if (confidence >= 80) return 'success'
  if (confidence >= 60) return 'warning'
  return 'info'
}

// 任务分解功能
const breakdownTask = async () => {
  if (!taskForm.value.title.trim()) {
    ElMessage.warning('请先输入任务标题')
    return
  }

  isBreakingDown.value = true

  try {
    const breakdown = await aiService.breakdownTask(
      taskForm.value.title,
      taskForm.value.description,
      aiConfig.value
    )

    if (breakdown.length > 0) {
      subtasks.value = breakdown
      ElMessage.success(`任务已分解为${breakdown.length}个子任务`)

      // 显示分解结果
      ElMessageBox.alert(
        breakdown.map((task, index) => `${index + 1}. ${task}`).join('\n'),
        '任务分解结果',
        {
          confirmButtonText: '确定',
          type: 'success'
        }
      )
    } else {
      ElMessage.warning('无法分解此任务，请尝试提供更详细的描述')
    }
  } catch (error) {
    console.error('任务分解失败:', error)
    ElMessage.error('任务分解失败，请检查AI配置或稍后重试')
  } finally {
    isBreakingDown.value = false
  }
}
</script>
<template>
  <div class="task-list">
    <div class="task-header">
      <h1>任务管理</h1>
      <el-button type="primary" @click="showAddDialog = true">
        <Plus />
        添加任务
      </el-button>
    </div>

    <!-- 筛选和搜索 -->
    <el-card class="filter-card">
      <el-row :gutter="20">
        <el-col :span="6">
          <el-select v-model="filterStatus" placeholder="状态筛选" clearable>
            <el-option label="全部" value="" />
            <el-option label="待办" value="todo" />
            <el-option label="进行中" value="in_progress" />
            <el-option label="已完成" value="completed" />
          </el-select>
        </el-col>

        <el-col :span="6">
          <el-select v-model="filterPriority" placeholder="优先级筛选" clearable>
            <el-option label="全部" value="" />
            <el-option label="紧急" value="urgent" />
            <el-option label="高" value="high" />
            <el-option label="中" value="medium" />
            <el-option label="低" value="low" />
          </el-select>
        </el-col>

        <el-col :span="6">
          <el-select v-model="filterCategory" placeholder="分类筛选" clearable>
            <el-option label="全部" value="" />
            <el-option label="工作" value="work" />
            <el-option label="个人" value="personal" />
            <el-option label="学习" value="study" />
            <el-option label="健康" value="health" />
            <el-option label="其他" value="other" />
          </el-select>
        </el-col>

        <el-col :span="6">
          <el-input
            v-model="searchText"
            placeholder="搜索任务..."
            clearable
          >
            <template #prefix>
              <Search />
            </template>
          </el-input>
        </el-col>
      </el-row>
    </el-card>

    <!-- 任务列表 -->
    <el-card class="task-card">
      <div v-if="draggableTasks.length === 0" class="empty-state">
        <el-empty description="暂无任务" />
      </div>

      <draggable
    v-else
    v-model="draggableTasks"
    class="task-items"
    :class="{ 'dragging': isDragging }"
    item-key="id"
    @start="handleDragStart"
    @end="handleDragEnd"
    @move="handleDragMove"
    :animation="200"
    :delay="100"
    :force-fallback="true"
    ghost-class="ghost-item"
    chosen-class="chosen-item"
    drag-class="drag-item"
  >
    <template #item="{ element: task }">
      <div
        class="task-item"
        :class="{
          'completed': task.status === 'completed',
          'dragging-item': isDragging
        }"
      >
        <div>

        </div>
        <!-- 拖拽手柄 -->
        <div class="drag-handle">
          <el-icon><Menu /></el-icon>
        </div>

        <div class="task-content">
          <div class="task-title">{{ task.title }}</div>
          <div class="task-meta">
            <el-tag :type="getPriorityType(task.priority)" size="small">
              {{ getPriorityText(task.priority) }}
            </el-tag>
            <el-tag :type="getCategoryType(task.category)" size="small">
              {{ getCategoryText(task.category) }}
            </el-tag>
            <span class="task-date">{{ formatDate(task.createdAt) }}</span>
          </div>
        </div>

        <div class="task-actions">
          <el-button size="small" @click="editTask(task)">
            <el-icon><Edit /></el-icon>
            <span>编辑</span>
          </el-button>
          <el-button
            size="small"
            :type="task.status === 'completed' ? 'info' : 'success'"
            @click="toggleTaskStatus(task)"
          >
            <el-icon>
              <Check v-if="task.status !== 'completed'" />
              <RefreshLeft v-else />
            </el-icon>
            <span>{{ task.status === 'completed' ? '重新开启' : '完成' }}</span>
          </el-button>
          <el-button size="small" type="danger" @click="deleteTask(task.id)">
            <el-icon><Delete /></el-icon>
            <span>删除</span>
          </el-button>
        </div>
      </div>
    </template>
  </draggable>
    </el-card>

    <!-- 添加任务对话框 -->
    <el-dialog v-model="showAddDialog" title="添加任务" width="500px">
  <el-form :model="taskForm" label-width="80px">
    <el-form-item label="任务标题" required>
      <el-input v-model="taskForm.title" placeholder="请输入任务标题" />
    </el-form-item>

    <el-form-item label="任务描述">
      <el-input
        v-model="taskForm.description"
        type="textarea"
        :rows="3"
        placeholder="请输入任务描述"
      />
    </el-form-item>

    <!-- AI智能分析按钮 -->
    <el-form-item>
      <el-button
        type="primary"
        :loading="isAnalyzing"
        @click="analyzeTaskWithAI"
        :disabled="!taskForm.title.trim()"
      >
        <el-icon><MagicStick /></el-icon>
        {{ isAnalyzing ? 'AI分析中...' : 'AI智能分析' }}
      </el-button>
      <span class="ai-tip">AI将根据任务标题和描述智能推荐分类、优先级和时间</span>
    </el-form-item>

    <!-- AI建议卡片 -->
    <el-card v-if="showAISuggestions" class="ai-suggestions-card" shadow="never">
      <template #header>
        <div class="ai-header">
          <span>🤖 AI智能建议</span>
          <div class="confidence-info">
            <el-tag :type="getConfidenceType(aiSuggestions.confidence)" size="small">
              置信度: {{ aiSuggestions.confidence }}%
            </el-tag>
            <el-tag
              v-if="aiSuggestions.confidence < aiConfig.localSettings.confidenceThreshold"
              type="warning"
              size="small"
              class="low-confidence-warning"
            >
              ⚠️ 低置信度
            </el-tag>
          </div>
        </div>
      </template>

      <div class="ai-suggestions">
        <!-- 分类建议 -->
        <div v-if="aiSuggestions.category" class="suggestion-item">
          <div class="suggestion-label">推荐分类:</div>
          <div class="suggestion-content">
            <el-tag type="primary">{{ getCategoryText(aiSuggestions.category) }}</el-tag>
            <el-button
              size="small"
              type="primary"
              link
              @click="applyAISuggestion('category')"
            >
              应用
            </el-button>
          </div>
        </div>

        <!-- 优先级建议 -->
        <div v-if="aiSuggestions.priority" class="suggestion-item">
          <div class="suggestion-label">推荐优先级:</div>
          <div class="suggestion-content">
            <el-tag :type="getPriorityType(aiSuggestions.priority)">
              {{ getPriorityText(aiSuggestions.priority) }}
            </el-tag>
            <el-button
              size="small"
              type="primary"
              link
              @click="applyAISuggestion('priority')"
            >
              应用
            </el-button>
          </div>
        </div>

        <!-- 时间建议 -->
        <div v-if="aiSuggestions.estimatedTime" class="suggestion-item">
          <div class="suggestion-label">推荐时间:</div>
          <div class="suggestion-content">
            <el-tag type="warning">{{ aiSuggestions.estimatedTime }}分钟</el-tag>
            <el-button
              size="small"
              type="primary"
              link
              @click="applyAISuggestion('estimatedTime')"
            >
              应用
            </el-button>
          </div>
        </div>

        <!-- 应用所有建议按钮 -->
        <div class="suggestion-actions">
          <el-button size="small" type="primary" @click="applyAllAISuggestions">
            应用所有建议
          </el-button>
          <el-button
            v-if="aiStore.isAIEnabled('taskBreakdown')"
            size="small"
            @click="breakdownTask"
            :loading="isBreakingDown"
          >
            任务分解
          </el-button>
        </div>
      </div>
    </el-card>

    <el-form-item label="优先级">
      <el-select v-model="taskForm.priority">
        <el-option label="紧急" value="urgent" />
        <el-option label="高" value="high" />
        <el-option label="中" value="medium" />
        <el-option label="低" value="low" />
      </el-select>
    </el-form-item>

    <el-form-item label="分类">
      <el-select v-model="taskForm.category">
        <el-option label="工作" value="work" />
        <el-option label="个人" value="personal" />
        <el-option label="学习" value="study" />
        <el-option label="健康" value="health" />
        <el-option label="其他" value="other" />
      </el-select>
    </el-form-item>

    <el-form-item label="截止时间">
      <el-date-picker
        v-model="taskForm.dueDate"
        type="datetime"
        placeholder="选择截止时间"
        format="YYYY-MM-DD HH:mm"
        value-format="YYYY-MM-DD HH:mm:ss"
      />
    </el-form-item>

    <el-form-item label="预估时间">
      <el-input-number
        v-model="taskForm.estimatedTime"
        :min="15"
        :max="480"
        :step="15"
      />
      <span style="margin-left: 10px; color: #999;">分钟</span>
    </el-form-item>
  </el-form>

  <template #footer>
    <el-button @click="showAddDialog = false">取消</el-button>
    <el-button
      type="primary"
      @click="handleAddTask"
      :disabled="!taskForm.title.trim()"
    >
      添加任务
    </el-button>
  </template>
</el-dialog>

    <!-- 编辑任务对话框 -->
    <el-dialog v-model="showEditDialog" title="编辑任务" width="500px">
      <el-form :model="editForm" label-width="80px">
        <el-form-item label="任务标题" required>
          <el-input v-model="editForm.title" placeholder="请输入任务标题" />
        </el-form-item>

        <el-form-item label="任务描述">
          <el-input
            v-model="editForm.description"
            type="textarea"
            :rows="3"
            placeholder="请输入任务描述"
          />
        </el-form-item>

        <el-form-item label="优先级">
          <el-select v-model="editForm.priority">
            <el-option label="紧急" value="urgent" />
            <el-option label="高" value="high" />
            <el-option label="中" value="medium" />
            <el-option label="低" value="low" />
          </el-select>
        </el-form-item>

        <el-form-item label="分类">
          <el-select v-model="editForm.category">
            <el-option label="工作" value="work" />
            <el-option label="个人" value="personal" />
            <el-option label="学习" value="study" />
            <el-option label="健康" value="health" />
            <el-option label="其他" value="other" />
          </el-select>
        </el-form-item>

        <el-form-item label="截止时间">
          <el-date-picker
            v-model="editForm.dueDate"
            type="datetime"
            placeholder="选择截止时间"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DD HH:mm:ss"
          />
        </el-form-item>

        <el-form-item label="预估时间">
          <el-input-number
            v-model="editForm.estimatedTime"
            :min="15"
            :max="480"
            :step="15"
          />
          <span style="margin-left: 10px; color: #999;">分钟</span>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="cancelEdit">取消</el-button>
        <el-button
          type="primary"
          @click="handleEditTask"
          :disabled="!editForm.title.trim()"
        >
          保存修改
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>



<style scoped>
.task-list {
  padding: 20px;
}

.task-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.filter-card {
  margin-bottom: 20px;
}

.task-card {
  min-height: 400px;
}

.empty-state {
  text-align: center;
  padding: 50px;
}

.task-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px;
  border-bottom: 1px solid #eee;
  transition: background-color 0.3s;
}

.task-item:hover {
  background-color: #f5f7fa;
}

.task-item.completed {
  opacity: 0.6;
}

.task-item.completed .task-title {
  text-decoration: line-through;
}

.task-content {
  flex: 1;
}

.task-title {
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 8px;
}

.task-meta {
  display: flex;
  gap: 10px;
  align-items: center;
}

.task-date {
  color: #999;
  font-size: 12px;
}

.task-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.task-actions .el-button {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  font-size: 12px;
}

.task-actions .el-button .el-icon {
  font-size: 14px;
}

.task-actions .el-button span {
  font-size: 12px;
}
/* 拖拽相关样式 */
.task-items.dragging {
  user-select: none; /* 拖拽时禁止文本选择 */
}

.task-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px;
  border-bottom: 1px solid #eee;
  transition: all 0.3s ease;
  cursor: move; /* 显示可拖拽的光标 */
}

/* 拖拽手柄样式 */
.drag-handle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-right: 10px;
  color: #c0c4cc;
  cursor: grab;
  transition: color 0.3s;
}

.drag-handle:hover {
  color: #409eff;
}

.drag-handle:active {
  cursor: grabbing;
}

/* 拖拽状态样式 */
.ghost-item {
  opacity: 0.5;
  background: #f5f7fa;
  border: 2px dashed #409eff;
}

.chosen-item {
  background: #ecf5ff;
  border: 1px solid #409eff;
}

.drag-item {
  transform: rotate(5deg);
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
}

.dragging-item {
  transition: none; /* 拖拽时禁用过渡动画 */
}

/* 拖拽时的任务内容样式调整 */
.task-content {
  flex: 1;
  margin-left: 10px; /* 为拖拽手柄留出空间 */
}

/* AI建议相关样式 */
.ai-tip {
  margin-left: 10px;
  font-size: 12px;
  color: #909399;
}

.ai-suggestions-card {
  margin: 15px 0;
  border: 1px solid #e4e7ed;
  background: linear-gradient(135deg, #f8f9ff 0%, #f0f4ff 100%);
}

.ai-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 500;
}

.confidence-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.low-confidence-warning {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% { opacity: 1; }
  50% { opacity: 0.6; }
  100% { opacity: 1; }
}

.ai-suggestions {
  padding: 10px 0;
}

.suggestion-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.8);
  border-radius: 6px;
  border-left: 3px solid #409eff;
}

.suggestion-item:last-child {
  margin-bottom: 0;
}

.suggestion-label {
  font-size: 14px;
  color: #606266;
  font-weight: 500;
  min-width: 80px;
}

.suggestion-content {
  display: flex;
  align-items: center;
  gap: 10px;
}

.suggestion-actions {
  text-align: center;
  margin-top: 15px;
  padding-top: 15px;
  border-top: 1px solid #ebeef5;
}
</style>
