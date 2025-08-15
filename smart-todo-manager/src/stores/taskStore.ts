import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { db } from '../utils/database'
import { v4 as uuidv4 } from 'uuid'
import type { Task, TaskStats, Priority, TaskCategory } from '../types'

export const useTaskStore = defineStore('task', () => {
  // 状态
  const tasks = ref<Task[]>([])
  const loading = ref(false)
  const lastSyncTime = ref<Date | null>(null)

  // 计算属性 - 统计数据
  const stats = computed<TaskStats>(() => {
    const totalTasks = tasks.value.length
    const completedTasks = tasks.value.filter(task => task.status === 'completed').length
    const pendingTasks = totalTasks - completedTasks
    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0

    // 按分类统计
    const tasksByCategory = tasks.value.reduce((acc, task) => {
      acc[task.category] = (acc[task.category] || 0) + 1
      return acc
    }, {} as Record<TaskCategory, number>)

    // 按优先级统计
    const tasksByPriority = tasks.value.reduce((acc, task) => {
      acc[task.priority] = (acc[task.priority] || 0) + 1
      return acc
    }, {} as Record<Priority, number>)

    return {
      totalTasks,
      completedTasks,
      pendingTasks,
      completionRate,
      averageCompletionTime: 0, // 后续实现
      tasksByCategory,
      tasksByPriority
    }
  })

  // 监听任务变化，保存到本地存储作为备份
  watch(tasks, (newTasks) => {
    try {
      localStorage.setItem('tasks_backup', JSON.stringify(newTasks))
      localStorage.setItem('tasks_backup_time', new Date().toISOString())
    } catch (error) {
      console.warn('保存任务备份失败:', error)
    }
  }, { deep: true })

  // 从备份恢复任务（当数据库失败时使用）
  const restoreFromBackup = () => {
    try {
      const backup = localStorage.getItem('tasks_backup')
      if (backup) {
        const backupTasks = JSON.parse(backup)
        // 确保日期对象正确反序列化
        tasks.value = backupTasks.map((task: any) => ({
          ...task,
          createdAt: new Date(task.createdAt),
          updatedAt: new Date(task.updatedAt),
          completedAt: task.completedAt ? new Date(task.completedAt) : undefined,
          dueDate: task.dueDate ? new Date(task.dueDate) : undefined
        }))
        console.log('从备份恢复了任务数据')
        return true
      }
    } catch (error) {
      console.error('从备份恢复任务失败:', error)
    }
    return false
  }

  // 在 taskStore.ts 中确保任务按 order 字段排序
const loadTasks = async () => {
  try {
    loading.value = true
    console.log('开始加载任务...')

    // 检查数据库是否可用
    if (!db.isOpen()) {
      console.log('数据库未打开，正在尝试打开...')
      await db.open()
    }

    // 按 order 字段升序排列任务
    const allTasks = await db.tasks.orderBy('order').toArray()
    console.log('从数据库加载的任务:', allTasks)

    tasks.value = allTasks
    lastSyncTime.value = new Date()
    console.log(`成功加载 ${allTasks.length} 个任务`)
  } catch (error) {
    console.error('加载任务失败:', error)

    // 如果是数据库错误，尝试始重新初化
    if (error instanceof Error && (error.name === 'DatabaseClosedError' || error.name === 'InvalidStateError')) {
      console.log('尝试重新打开数据库...')
      try {
        await db.open()
        const allTasks = await db.tasks.orderBy('order').toArray()
        tasks.value = allTasks
        lastSyncTime.value = new Date()
        console.log('重新加载成功')
      } catch (retryError) {
        console.error('重新加载失败，尝试从备份恢复:', retryError)
        // 如果数据库完全失败，尝试从备份恢复
        restoreFromBackup()
      }
    } else {
      // 尝试从备份恢复
      restoreFromBackup()
    }
  } finally {
    loading.value = false
  }
}

//添加任务
  const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'order'>) => {
    try {
      const newTask: Task = {
        ...taskData,
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date(),
        order: tasks.value.length
      }

      // 先更新本地状态
      tasks.value.push(newTask)
      
      // 然后保存到数据库
      await db.tasks.add(newTask)
      console.log('任务添加成功:', newTask.title)
      
      return newTask
    } catch (error) {
      console.error('添加任务失败:', error)
      // 如果数据库保存失败，回滚本地状态
      const index = tasks.value.findIndex(task => task.id === (taskData as any).id)
      if (index !== -1) {
        tasks.value.splice(index, 1)
      }
      throw error
    }
  }

//更新任务
  const updateTask = async (id: string, updates: Partial<Task>) => {
    try {
      const updatedData = {
        ...updates,
        updatedAt: new Date()
      }

      // 先保存当前状态以备回滚
      const currentTaskIndex = tasks.value.findIndex(task => task.id === id)
      if (currentTaskIndex === -1) {
        throw new Error('任务不存在')
      }
      
      const originalTask = { ...tasks.value[currentTaskIndex] }
      
      // 更新本地状态
      tasks.value[currentTaskIndex] = { ...tasks.value[currentTaskIndex], ...updatedData }//覆盖更新的字段
      
      // 保存到数据库
      await db.tasks.update(id, updatedData)
      console.log('任务更新成功:', id)
      
    } catch (error) {
      console.error('更新任务失败:', error)
      // 如果数据库更新失败，回滚本地状态
      const currentTaskIndex = tasks.value.findIndex(task => task.id === id)
      if (currentTaskIndex !== -1) {
        await loadTasks() // 重新加载以确保数据一致性
      }
      throw error
    }
  }

//删除任务
  const deleteTask = async (id: string) => {
    try {
      // 先保存当前状态以备回滚
      const taskIndex = tasks.value.findIndex(task => task.id === id)
      if (taskIndex === -1) {
        throw new Error('任务不存在')
      }
      
      const deletedTask = tasks.value[taskIndex]
      
      // 从本地状态删除
      tasks.value = tasks.value.filter(task => task.id !== id)
      
      // 从数据库删除
      await db.tasks.delete(id)
      console.log('任务删除成功:', id)
      
    } catch (error) {
      console.error('删除任务失败:', error)
      // 如果数据库删除失败，重新加载以确保数据一致性
      await loadTasks()
      throw error
    }
  }

  // 批量更新任务顺序
  const updateTasksOrder = async (newTasks: Task[]) => {
    try {
      // 更新本地状态
      tasks.value = [...newTasks]
      
      // 批量更新数据库中的order字段
      const updates = newTasks.map((task, index) => 
        db.tasks.update(task.id, { order: index, updatedAt: new Date() })
      )
      
      await Promise.all(updates)
      console.log('任务顺序更新成功')
      
    } catch (error) {
      console.error('更新任务顺序失败:', error)
      // 重新加载以确保数据一致性
      await loadTasks()
      throw error
    }
  }



  // 手动同步数据（用于故障恢复）
  const syncTasks = async () => {
    try {
      loading.value = true
      await loadTasks()
      console.log('任务同步完成')
    } catch (error) {
      console.error('任务同步失败:', error)
      throw error
    } finally {
      loading.value = false
    }
  }

  return {
    // 状态
    tasks,
    loading,
    lastSyncTime,
    // 计算属性
    stats,
    // 方法
    loadTasks,
    addTask,
    updateTask,
    deleteTask,
    updateTasksOrder,
    syncTasks,
    restoreFromBackup
  }
})
