// 任务优先级枚举
export enum Priority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent'
}

// 任务状态枚举
export enum TaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed'
}

// 任务分类枚举
export enum TaskCategory {
  WORK = 'work',
  PERSONAL = 'personal',
  STUDY = 'study',
  HEALTH = 'health',
  OTHER = 'other'
}

// 任务接口
export interface Task {
  id: string
  title: string
  description?: string
  priority: Priority
  status: TaskStatus
  category: TaskCategory
  createdAt: Date
  updatedAt: Date
  completedAt?: Date
  dueDate?: Date
  estimatedTime?: number // 预估时间（分钟）
  actualTime?: number    // 实际时间（分钟）
  tags: string[]
  order: number          // 排序字段
}

// 番茄钟会话接口
export interface PomodoroSession {
  id: string
  taskId: string
  startTime: Date
  endTime?: Date
  duration: number // 分钟
  isCompleted: boolean
}

// 统计数据接口
export interface TaskStats {
  totalTasks: number
  completedTasks: number
  pendingTasks: number
  completionRate: number
  averageCompletionTime: number
  tasksByCategory: Record<TaskCategory, number>
  tasksByPriority: Record<Priority, number>
}

// 拖拽事件接口
export interface DragEvent {
  oldIndex: number
  newIndex: number
  item: HTMLElement
  clone: HTMLElement
  from: HTMLElement
  to: HTMLElement
}

// 拖拽移动事件接口
export interface DragMoveEvent {
  dragged: HTMLElement
  related: HTMLElement
  relatedRect: DOMRect
  draggedRect: DOMRect
  willInsertAfter: boolean
}

// 数据库调试信息接口
export interface DatabaseDebugInfo {
  isOpen: boolean
  taskCount: number
  tasks: Task[]
}

// 小时效率统计接口
export interface HourlyEfficiency {
  hour: number
  efficiency: number
  tasks: number
}

// 分类效率统计接口
export interface CategoryEfficiency {
  category: TaskCategory
  completed: number
  total: number
  efficiency: number
  totalTime: number
  averageTime: number
}

// AI洞察报告接口
export interface AIInsightReport {
  summary: {
    totalTasks: number
    completedTasks: number
    completionRate: number
    averageCompletionTime: number
  }
  achievements: string[]
  patterns: string[]
  recommendations: string[]
  suggestions: string[]
  nextFocus: string
  predictions: {
    nextWeekWorkload: number
    suggestedFocus: TaskCategory
    timeOptimization: string
  }
}

// 内容生成表单接口
export interface ContentGenerationForm {
  topic?: string
  duration?: number
  attendees?: string
  goals?: string
  tasks?: Task[]
  category?: TaskCategory
  style?: string
  length?: number
  subject?: string
  projectName?: string
  participants?: string
  recipient?: string
  description?: string
}

// 聊天上下文接口
export interface ChatContext {
  tasks: Task[]
  taskSummary: TaskSummary
  recentActivity: ActivityRecord[]
  userPreferences: UserPreferences
}

// 任务摘要接口
export interface TaskSummary {
  totalTasks: number
  pendingCount: number
  completedCount: number
  todayTasksCount: number
  pendingTasks: Partial<Task>[]
  recentCompletedTasks: Partial<Task>[]
  todayTasks: Partial<Task>[]
  categoryStats: Record<TaskCategory, number>
  priorityStats: Record<Priority, number>
}

// 活动记录接口
export interface ActivityRecord {
  id: string
  type: 'create' | 'update' | 'complete' | 'delete'
  taskId: string
  taskTitle: string
  timestamp: Date
  details?: string
}

// 用户偏好接口
export interface UserPreferences {
  defaultCategory: TaskCategory
  defaultPriority: Priority
  workingHours: {
    start: number
    end: number
  }
  notifications: boolean
  theme: 'light' | 'dark'
}

// AI配置接口（从aiStore中移过来，避免循环依赖）
export interface AIConfig {
  enabled: boolean
  provider: 'openai' | 'deepseek' | 'claude' | 'local'
  apiKey: string
  model: string
  features: {
    smartClassification: boolean
    taskBreakdown: boolean
    contentGeneration: boolean
    chatAssistant: boolean
    scheduleOptimization: boolean
    taskRecommendation: boolean
    insightAnalysis: boolean
  }
}

// 任务推荐上下文接口
export interface RecommendationContext {
  currentTime: Date
  availableMinutes: number
  energyLevel: 'high' | 'medium' | 'low'
  lastCompletedCategory?: TaskCategory
}

// 调度约束接口
export interface ScheduleConstraints {
  workingHours: {
    start: number
    end: number
  }
  breakDuration: number
  maxTasksPerDay: number
  prioritizeUrgent: boolean
}

// HTTP请求体接口
export interface AIRequestBody {
  model: string
  messages: Array<{
    role: 'system' | 'user' | 'assistant'
    content: string
  }>
  temperature?: number
  max_tokens?: number
  stream?: boolean
}

// API响应接口
export interface AIApiResponse {
  choices?: Array<{
    message?: {
      content: string
    }
    text?: string
  }>
  data?: Array<{
    message: {
      content: string
    }
  }>
  content?: string
  message?: {
    content: string
  }
}

// 洞察解析结果接口
export interface ParsedInsights {
  summary: {
    totalTasks: number
    completedTasks: number
    completionRate: number
    averageCompletionTime: number
  }
  achievements: string[]
  patterns: string[]
  recommendations: string[]
  predictions: {
    nextWeekWorkload: number
    suggestedFocus: TaskCategory
    timeOptimization: string
  }
}

// 用户推荐上下文接口
export interface UserRecommendationContext {
  currentTime: Date
  availableMinutes: number
  energyLevel: 'high' | 'medium' | 'low'
  recentTasks: Task[]
  preferences: UserPreferences
}

// 计划约束接口
export interface PlanConstraints {
  workHours: string
  preferences: UserPreferences
  deadlines: TaskDeadline[]
}

// 任务截止日期接口
export interface TaskDeadline {
  taskId: string
  title: string
  dueDate: Date
  priority: Priority
}

// 日程计划结果接口
export interface SchedulePlan {
  schedule: Array<{
    time: string
    task: string
    duration: number
  }>
  suggestions: string[]
}
