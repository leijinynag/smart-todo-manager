<!-- eslint-disable vue/multi-word-component-names -->
<script setup lang="ts">
// 导入 Vue 3 组合式 API
import { ref, onMounted, nextTick, computed } from 'vue'
// 导入任务状态管理
import { useTaskStore } from '../stores/taskStore'
import { storeToRefs } from 'pinia'
// 按需导入 ECharts 核心模块和所需组件
import * as echarts from 'echarts/core'
import {
  PieChart,
  LineChart
} from 'echarts/charts'
import {
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

// 注册必需的组件
echarts.use([
  PieChart,
  LineChart,
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  CanvasRenderer
])
// 导入 Element Plus 图标组件
import { Document, CircleCheck, Clock, TrendCharts } from '@element-plus/icons-vue'
// 导入类型定义
import type { Task, TaskCategory, Priority, HourlyEfficiency, CategoryEfficiency } from '../types'

// 获取任务存储实例和响应式数据
const taskStore = useTaskStore()
const { tasks } = storeToRefs(taskStore)

// ==================== 响应式数据定义 ====================
// 日期范围选择器的值，用于筛选任务数据
const dateRange = ref<[Date, Date] | null>(null)

// 图表 DOM 元素引用
const categoryChartRef = ref<HTMLElement>()  // 分类饼图容器
const priorityChartRef = ref<HTMLElement>()  // 优先级饼图容器
const trendChartRef = ref<HTMLElement>()     // 趋势折线图容器

// ECharts 图表实例
let categoryChart: echarts.ECharts | null = null  // 分类饼图实例
let priorityChart: echarts.ECharts | null = null  // 优先级饼图实例
let trendChart: echarts.ECharts | null = null     // 趋势折线图实例

// ==================== 计算属性 ====================
/**
 * 分析数据计算属性
 * 根据筛选条件动态计算各项统计指标
 */
const analytics = computed(() => {
  const filteredTasks = getFilteredTasks()

  return {
    totalTasks: filteredTasks.length,  // 总任务数
    completedTasks: filteredTasks.filter(t => t.status === 'completed').length,  // 已完成任务数
    // 完成率计算，避免除零错误
    completionRate: Math.round(
      (filteredTasks.filter(t => t.status === 'completed').length / filteredTasks.length) * 100
    ) || 0,
    averageCompletionTime: calculateAverageCompletionTime(filteredTasks),  // 平均完成时间
    hourlyEfficiency: calculateHourlyEfficiency(filteredTasks),            // 小时效率分析
    categoryEfficiency: calculateCategoryEfficiency(filteredTasks)         // 分类效率分析
  }
})

// ==================== 数据处理函数 ====================
/**
 * 获取筛选后的任务列表
 * 根据日期范围筛选任务
 */
const getFilteredTasks = () => {
  // 如果没有选择日期范围，返回所有任务
  if (!dateRange.value) return tasks.value

  const [startDate, endDate] = dateRange.value
  return tasks.value.filter(task => {
    const taskDate = new Date(task.createdAt)
    return taskDate >= startDate && taskDate <= endDate
  })
}

/**
 * 计算平均完成时间
 * @param taskList 任务列表
 * @returns 平均完成时间（小时）
 */
const calculateAverageCompletionTime = (taskList: Task[]) => {
  // 筛选出已完成且有完成时间的任务
  const completedTasks = taskList.filter(task => 
    task.status === 'completed' && task.completedAt
  )
  
  if (completedTasks.length === 0) return 0

  // 计算每个任务的完成时间差
  const totalTime = completedTasks.reduce((sum, task) => {
    const createdTime = new Date(task.createdAt).getTime()
    const completedTime = new Date(task.completedAt!).getTime()
    return sum + (completedTime - createdTime)
  }, 0)

  // 转换为小时并保留一位小数
  return Math.round((totalTime / completedTasks.length) / (1000 * 60 * 60) * 10) / 10
}

/**
 * 计算每小时效率数据
 * 分析一天中不同时间段的任务完成情况
 * @param taskList 任务列表
 * @returns 小时效率数组
 */
const calculateHourlyEfficiency = (taskList: Task[]): HourlyEfficiency[] => {
  // 初始化24小时的数据结构
  const hourlyData: Record<number, { total: number; completed: number }> = {}
  
  // 初始化每小时的统计数据
  for (let hour = 0; hour < 24; hour++) {
    hourlyData[hour] = { total: 0, completed: 0 }
  }

  // 统计每小时的任务数据
  taskList.forEach(task => {
    const hour = new Date(task.createdAt).getHours()
    hourlyData[hour].total++
    if (task.status === 'completed') {
      hourlyData[hour].completed++
    }
  })

  // 转换为效率数据格式
  return Object.entries(hourlyData).map(([hour, data]) => ({
    hour: parseInt(hour),
    tasks: data.total,
    completed: data.completed,
    // 计算效率百分比，避免除零
    efficiency: data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0
  }))
}

/**
 * 计算分类效率数据
 * 分析不同任务类型的完成效率和平均时间
 * @param taskList 任务列表
 * @returns 分类效率数组
 */
const calculateCategoryEfficiency = (taskList: Task[]): CategoryEfficiency[] => {
  // 按分类分组统计
  const categoryData: Record<string, { total: number; completed: number; totalTime: number }> = {}

  taskList.forEach(task => {
    if (!categoryData[task.category]) {
      categoryData[task.category] = { total: 0, completed: 0, totalTime: 0 }
    }
    
    categoryData[task.category].total++
    
    // 统计已完成任务
    if (task.status === 'completed') {
      categoryData[task.category].completed++
      
      // 计算完成时间
      if (task.completedAt) {
        const completionTime = new Date(task.completedAt).getTime() - new Date(task.createdAt).getTime()
        categoryData[task.category].totalTime += completionTime
      }
    }
  })

  // 转换为效率数据格式
  return Object.entries(categoryData).map(([category, data]) => ({
    category: category as TaskCategory,
    total: data.total,
    completed: data.completed,
    // 计算完成率
    efficiency: data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0,
    // 总完成时间（毫秒）
    totalTime: data.totalTime,
    // 计算平均完成时间（分钟）
    averageTime: data.completed > 0 
      ? Math.round((data.totalTime / data.completed) / (1000 * 60)) 
      : 0
  }))
}

// ==================== 图表初始化函数 ====================
/**
 * 初始化任务分类饼图
 * 展示不同类型任务的分布情况
 */
const initCategoryChart = () => {
  if (!categoryChartRef.value) return

  // 销毁现有图表实例，避免内存泄漏
  if (categoryChart) {
    categoryChart.dispose()
  }
  
  // 创建新的图表实例
  categoryChart = echarts.init(categoryChartRef.value)

  // 统计各分类的任务数量
  const filteredTasks = getFilteredTasks()
  const categoryStats: Record<string, number> = {}

  filteredTasks.forEach(task => {
    categoryStats[task.category] = (categoryStats[task.category] || 0) + 1
  })

  // 转换为图表数据格式
  const categoryData = Object.entries(categoryStats).map(([category, count]) => ({
    name: getCategoryText(category as TaskCategory),
    value: count
  }))

  // 饼图配置选项
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{a} <br/>{b}: {c} ({d}%)'  // 显示格式：系列名 分类名: 数值 (百分比)
    },
    legend: {
      orient: 'vertical',  // 垂直排列
      left: 'left'         // 左侧显示
    },
    series: [{
      name: '任务分类',
      type: 'pie',
      radius: '50%',       // 饼图半径
      data: categoryData,
      emphasis: {          // 鼠标悬停效果
        itemStyle: {
          shadowBlur: 10,
          shadowOffsetX: 0,
          shadowColor: 'rgba(0, 0, 0, 0.5)'
        }
      },
      // 自定义颜色方案
      color: ['#409eff', '#67c23a', '#e6a23c', '#f56c6c', '#909399']
    }]
  }
//使用刚指定的配置项和数据显示图表
  categoryChart.setOption(option)
}

//初始化优先级饼图
const initPriorityChart = () => {
  if (!priorityChartRef.value) return

  // 销毁现有图表实例
  if (priorityChart) {
    priorityChart.dispose()
  }
  
  priorityChart = echarts.init(priorityChartRef.value)

  // 统计各优先级的任务数量
  const filteredTasks = getFilteredTasks()
  const priorityStats: Record<string, number> = {}
  filteredTasks.forEach(task => {
    priorityStats[task.priority] = (priorityStats[task.priority] || 0) + 1
  })

  // 转换为图表数据格式
  const priorityData = Object.entries(priorityStats).map(([priority, count]) => ({
    name: getPriorityText(priority as Priority),
    value: count
  }))

  // 饼图配置选项
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{a} <br/>{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      left: 'left'
    },
    series: [{
      name: '优先级分布',
      type: 'pie',
      radius: '50%',
      data: priorityData,
      emphasis: {
        itemStyle: {
          shadowBlur: 10,
          shadowOffsetX: 0,
          shadowColor: 'rgba(0, 0, 0, 0.5)'
        }
      },
      // 优先级对应颜色：高-红色，中-橙色，低-绿色
      color: ['#f56c6c', '#e6a23c', '#67c23a']
    }]
  }

  priorityChart.setOption(option)
}

/**
 * 初始化任务完成趋势折线图
 * 展示最近7天的任务创建和完成趋势
 */
const initTrendChart = () => {
  if (!trendChartRef.value) return

  // 销毁现有图表实例
  if (trendChart) {
    trendChart.dispose()
  }
  
  trendChart = echarts.init(trendChartRef.value)

  const filteredTasks = getFilteredTasks()
  
  // 生成最近7天的日期数组
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - 6 + i)  // 从6天前开始到今天
    return date
  })

  // 统计每天的任务创建和完成数量
  const dailyStats = last7Days.map(date => {
    const dayTasks = filteredTasks.filter(task => {
      const taskDate = new Date(task.createdAt)
      return taskDate.toDateString() === date.toDateString()
    })

    return {
      date: date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }),  // 格式：1月1日
      created: dayTasks.length,
      completed: dayTasks.filter(t => t.status === 'completed').length
    }
  })

  // 折线图配置选项
  const option = {
    tooltip: {
      trigger: 'axis'  // 坐标轴触发
    },
    legend: {
      data: ['创建任务', '完成任务']
    },
    xAxis: {
      type: 'category',
      data: dailyStats.map(d => d.date)  // X轴显示日期
    },
    yAxis: {
      type: 'value',
      minInterval: 1  // 最小间隔为1，确保显示整数
    },
    series: [
      {
        name: '创建任务',
        type: 'line',
        data: dailyStats.map(d => d.created),
        smooth: true,           // 平滑曲线
        itemStyle: { color: '#409eff' }  // 蓝色
      },
      {
        name: '完成任务',
        type: 'line',
        data: dailyStats.map(d => d.completed),
        smooth: true,           // 平滑曲线
        itemStyle: { color: '#67c23a' }  // 绿色
      }
    ]
  }

  trendChart.setOption(option)
}

// ==================== 工具函数 ====================
//获取任务分类的中文显示文本
const getCategoryText = (category: string | TaskCategory) => {
  const texts = {
    work: '工作',
    personal: '个人',
    study: '学习',
    health: '健康',
    other: '其他'
  }
  return texts[category as keyof typeof texts] || category
}

//获取任务优先级的中文显示文本
const getPriorityText = (priority: string | Priority) => {
  const texts = {
    high: '高优先级',
    medium: '中优先级',
    low: '低优先级'
  }
  return texts[priority as keyof typeof texts] || priority
}

/**
 * 根据效率值获取对应的颜色
 * @param efficiency 效率百分比
 * @returns 对应的颜色值
 */
const getEfficiencyColor = (efficiency: number) => {
  if (efficiency >= 80) return '#67c23a'  // 绿色 - 高效率
  if (efficiency >= 60) return '#e6a23c'  // 橙色 - 中等效率
  return '#f56c6c'                        // 红色 - 低效率
}

/**
 * 日期范围变化处理函数
 * 当用户选择新的日期范围时，重新计算数据并更新所有图表
 */
const handleDateRangeChange = () => {
  // 使用 nextTick 确保 DOM 更新完成后再更新图表
  nextTick(() => {
    initCategoryChart()
    initPriorityChart()
    initTrendChart()
  })
}

// ==================== 生命周期钩子 ====================
/**
 * 组件挂载时的初始化操作
 */
onMounted(async () => {
  // 加载任务数据
  await taskStore.loadTasks()

  // 等待 DOM 渲染完成后初始化图表
  nextTick(() => {
    initCategoryChart()
    initPriorityChart()
    initTrendChart()
  })
})

// ==================== 响应式处理 ====================
/**
 * 监听窗口大小变化，自动调整图表尺寸
 * 确保图表在窗口大小改变时能正确显示
 */
window.addEventListener('resize', () => {
  categoryChart?.resize()
  priorityChart?.resize()
  trendChart?.resize()
})
</script>

<template>
  <!-- 数据分析页面主容器 -->
  <div class="analytics">
    <!-- 页面头部：标题和日期筛选器 -->
    <div class="analytics-header">
      <h1>数据分析</h1>
      <!-- 日期范围选择器，用于筛选分析数据 -->
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        @change="handleDateRangeChange"
      />
    </div>

    <!-- 概览卡片区域：显示关键统计指标 -->
    <el-row :gutter="20" class="overview-cards">
      <!-- 总任务数卡片 -->
      <el-col :span="6">
        <el-card class="overview-card">
          <div class="card-content">
            <div class="card-icon">
              <el-icon color="#409eff"><Document /></el-icon>
            </div>
            <div class="card-info">
              <div class="card-number">{{ analytics.totalTasks }}</div>
              <div class="card-label">总任务数</div>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- 已完成任务数卡片 -->
      <el-col :span="6">
        <el-card class="overview-card">
          <div class="card-content">
            <div class="card-icon">
              <el-icon color="#67c23a"><CircleCheck /></el-icon>
            </div>
            <div class="card-info">
              <div class="card-number">{{ analytics.completedTasks }}</div>
              <div class="card-label">已完成</div>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- 平均完成时间卡片 -->
      <el-col :span="6">
        <el-card class="overview-card">
          <div class="card-content">
            <div class="card-icon">
              <el-icon color="#e6a23c"><Clock /></el-icon>
            </div>
            <div class="card-info">
              <div class="card-number">{{ analytics.averageCompletionTime }}h</div>
              <div class="card-label">平均完成时间</div>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- 完成率卡片 -->
      <el-col :span="6">
        <el-card class="overview-card">
          <div class="card-content">
            <div class="card-icon">
              <el-icon color="#f56c6c"><TrendCharts /></el-icon>
            </div>
            <div class="card-info">
              <div class="card-number">{{ analytics.completionRate }}%</div>
              <div class="card-label">完成率</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 图表区域：饼图展示 -->
    <el-row :gutter="20" class="charts-section">
      <!-- 任务分类分布饼图 -->
      <el-col :span="12">
        <el-card>
          <template #header>
            <span>任务分类分布</span>
          </template>
          <!-- 图表容器，通过 ref 获取 DOM 元素用于 ECharts 初始化 -->
          <div ref="categoryChartRef" class="chart-container"></div>
        </el-card>
      </el-col>

      <!-- 优先级分布饼图 -->
      <el-col :span="12">
        <el-card>
          <template #header>
            <span>优先级分布</span>
          </template>
          <div ref="priorityChartRef" class="chart-container"></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 趋势分析区域：折线图展示 -->
    <el-row :gutter="20" class="charts-section">
      <!-- 任务完成趋势折线图 -->
      <el-col :span="24">
        <el-card>
          <template #header>
            <span>任务完成趋势</span>
          </template>
          <!-- 大尺寸图表容器，用于显示时间趋势 -->
          <div ref="trendChartRef" class="chart-container-large"></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 效率分析区域：进度条展示 -->
    <el-row :gutter="20" class="efficiency-section">
      <!-- 时间段效率分析 -->
      <el-col :span="12">
        <el-card>
          <template #header>
            <span>时间段效率分析</span>
          </template>
          <div class="efficiency-list">
            <!-- 遍历每小时的效率数据 -->
            <div
              v-for="(item, index) in analytics.hourlyEfficiency"
              :key="index"
              class="efficiency-item"
            >
              <!-- 时间标签 -->
              <span class="time-label">{{ item.hour }}:00</span>
              <!-- 效率进度条，颜色根据效率值动态变化 -->
              <el-progress
                :percentage="item.efficiency"
                :color="getEfficiencyColor(item.efficiency)"
              />
              <!-- 任务数量显示 -->
              <span class="efficiency-value">{{ item.tasks }}个任务</span>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- 任务类型效率分析 -->
      <el-col :span="12">
        <el-card>
          <template #header>
            <span>任务类型效率</span>
          </template>
          <div class="category-efficiency">
            <!-- 遍历每个分类的效率数据 -->
            <div
              v-for="(item, index) in analytics.categoryEfficiency"
              :key="index"
              class="category-item"
            >
              <div class="category-info">
                <!-- 分类名称 -->
                <span class="category-name">{{ getCategoryText(item.category) }}</span>
                <!-- 详细统计信息：平均时间和完成率 -->
                <span class="category-stats">
                  平均 {{ item.averageTime }}分钟 | 完成率 {{ item.efficiency }}%
                </span>
              </div>
              <!-- 效率进度条 -->
              <el-progress
                :percentage="item.efficiency"
                :color="getEfficiencyColor(item.efficiency)"
              />
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped>
/* ==================== 页面整体样式 ==================== */
.analytics {
  padding: 20px;
}

/* ==================== 头部样式 ==================== */
.analytics-header {
  display: flex;
  justify-content: space-between;  /* 标题和日期选择器分别位于两端 */
  align-items: center;
  margin-bottom: 20px;
}

/* ==================== 概览卡片样式 ==================== */
.overview-cards {
  margin-bottom: 20px;
}

.overview-card .card-content {
  display: flex;
  align-items: center;
  padding: 20px;
}

/* 卡片图标样式 */
.card-icon {
  font-size: 40px;
  margin-right: 20px;
}

/* 卡片数字样式 */
.card-number {
  font-size: 28px;
  font-weight: bold;
  color: #303133;
}

/* 卡片标签样式 */
.card-label {
  color: #909399;
  font-size: 14px;
  margin-top: 5px;
}

/* ==================== 图表区域样式 ==================== */
.charts-section {
  margin-bottom: 20px;
}

/* 标准图表容器尺寸 */
.chart-container {
  height: 300px;
}

/* 大型图表容器尺寸（用于趋势图） */
.chart-container-large {
  height: 400px;
}

/* ==================== 效率分析样式 ==================== */
/* 效率列表容器 */
.efficiency-list {
  max-height: 300px;
  overflow-y: auto;  /* 超出高度时显示滚动条 */
}

/* 单个效率项目样式 */
.efficiency-item {
  display: flex;
  align-items: center;
  margin-bottom: 15px;
  gap: 15px;  /* 子元素间距 */
}

/* 时间标签样式 */
.time-label {
  width: 60px;
  font-weight: 500;
}

/* 效率数值样式 */
.efficiency-value {
  width: 80px;
  text-align: right;
  font-size: 12px;
  color: #666;
}

/* ==================== 分类效率样式 ==================== */
/* 分类效率容器 */
.category-efficiency {
  max-height: 300px;
  overflow-y: auto;
}

/* 单个分类项目样式 */
.category-item {
  margin-bottom: 20px;
}

/* 分类信息行样式 */
.category-info {
  display: flex;
  justify-content: space-between;  /* 分类名和统计信息分别位于两端 */
  margin-bottom: 8px;
}

/* 分类名称样式 */
.category-name {
  font-weight: 500;
}

/* 分类统计信息样式 */
.category-stats {
  font-size: 12px;
  color: #666;
}
</style>
