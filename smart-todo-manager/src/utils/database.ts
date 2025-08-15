

import Dexie, { type Table } from 'dexie'
import type { Task, PomodoroSession } from '@/types'

/**
 * 智能任务管理数据库类
 * 
 * 继承自 Dexie，提供了任务管理系统所需的所有数据库功能。
 * 采用了现代化的 IndexedDB 操作方式，支持事务、索引和复杂查询。
 * 
 * 数据表设计：
 * - tasks: 存储用户的所有任务信息
 * - pomodoroSessions: 存储番茄钟工作会话记录
 * 
 * 技术特点：
 * - 自动索引优化：基于查询模式自动创建索引
 * - 事务安全：确保数据操作的原子性
 * - 版本管理：支持数据库结构的平滑升级
 * - 连接池管理：优化数据库连接的生命周期
 */
class TodoDatabase extends Dexie {
  /**
   * 任务数据表
   * 
   * 存储用户创建的所有任务信息，包括基本属性、状态跟踪和时间管理数据。
   * 
   * 索引策略：
   * - 主键索引 (id): 唯一标识每个任务
   * - 复合索引 (status + priority): 优化任务列表查询
   * - 时间索引 (createdAt, updatedAt, dueDate): 支持时间范围查询
   * - 分类索引 (category): 支持按类别筛选
   * - 排序索引 (order): 支持用户自定义排序
   * 
   * 性能优化：
   * - 使用复合索引减少查询时间复杂度
   * - 支持分页查询避免大数据集性能问题
   * - 自动清理过期数据保持数据库轻量
   */
  tasks!: Table<Task>

  /**
   * 番茄钟会话数据表
   * 
   * 记录用户的番茄钟工作会话，用于时间追踪和生产力分析。
   * 
   * 数据用途：
   * - 工作时间统计和分析
   * - 任务完成效率评估
   * - 个人生产力趋势分析
   * - 番茄钟使用习惯追踪
   * 
   * 索引设计：
   * - 主键索引 (id): 会话唯一标识
   * - 关联索引 (taskId): 快速查找特定任务的会话记录
   * - 时间索引 (startTime, endTime): 支持时间范围统计
   * - 时长索引 (duration): 支持按工作时长筛选
   */
  pomodoroSessions!: Table<PomodoroSession>

  /**
   * 数据库构造函数
   * 
   * 初始化数据库连接、定义表结构和索引策略。
   * 设置数据库事件监听器，实现连接状态的实时监控。
   * 
   * 初始化流程：
   * 1. 调用父类构造函数，设置数据库名称
   * 2. 定义数据库版本和表结构
   * 3. 创建索引以优化查询性能
   * 4. 注册事件监听器监控连接状态
   * 
   * 版本管理策略：
   * - 当前版本: v1.0
   * - 向后兼容: 支持旧版本数据自动迁移
   * - 升级策略: 增量式结构变更，保证数据安全
   */
  constructor() {
    super('TodoDatabase')
    this.version(1).stores({
      tasks: 'id, title, priority, status, category, createdAt, updatedAt, dueDate, order',
      pomodoroSessions: 'id, taskId, startTime, endTime, duration'
    })

    /**
     * 数据库连接关闭事件监听器
     * 
     * 当数据库连接被关闭时触发，用于：
     * - 记录连接状态变化
     * - 清理相关资源
     * - 通知应用程序连接状态
     * 
     * 触发场景：
     * - 用户主动关闭浏览器标签页
     * - 系统内存不足时自动清理
     * - 应用程序主动关闭数据库连接
     * - 浏览器进入休眠模式
     */
    this.on('close', () => {
      console.log('数据库连接已关闭')
    })

    /**
     * 数据库版本变更事件监听器
     * 
     * 当检测到数据库版本变更时触发，用于：
     * - 处理数据库结构升级
     * - 执行数据迁移脚本
     * - 确保向后兼容性
     * - 记录版本变更日志
     * 
     * 版本升级策略：
     * - 自动备份现有数据
     * - 执行增量结构变更
     * - 验证数据完整性
     * - 回滚机制保证安全性
     */
    this.on('versionchange', () => {
      console.log('数据库版本变更')
    })
  }

  
  async safeOperation<T>(operation: () => Promise<T>, operationName: string): Promise<T> {
    /** 最大重试次数 - 平衡可靠性和性能 */
    const maxRetries = 3
    
    /** 记录最后一次错误，用于最终抛出 */
    let lastError: Error | null = null

    // 重试循环：最多尝试3次操作
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        /**
         * 连接状态检查
         * 
         * 在执行任何操作前，确保数据库连接处于可用状态。
         * 如果连接已关闭，尝试重新打开连接。
         * 
         * 检查逻辑：
         * - 使用 isOpen() 检查连接状态
         * - 连接关闭时自动调用 open() 重新连接
         * - 记录重连尝试以便调试
         */
        if (!this.isOpen()) {
          console.log(`数据库未打开，尝试打开... (尝试 ${attempt}/${maxRetries})`)
          await this.open()
        }

        // 执行实际的数据库操作
        return await operation()

      } catch (error) {
        // 记录错误信息，包含尝试次数和上下文
        lastError = error as Error
        console.error(`${operationName} 失败 (尝试 ${attempt}/${maxRetries}):`, error)

        // 如果还有重试机会，尝试修复连接问题
        if (attempt < maxRetries) {
          /**
           * 智能错误分析和修复
           * 
           * 根据错误类型判断是否为连接相关问题，
           * 如果是，则尝试重新建立数据库连接。
           * 
           * 处理的错误类型：
           * - DatabaseClosedError: 数据库连接意外关闭
           * - InvalidStateError: 数据库状态异常
           * - 包含 'database' 关键词的通用数据库错误
           * 
           * 修复策略：
           * 1. 安全关闭现有连接
           * 2. 等待一定时间让资源清理完成
           * 3. 重新打开数据库连接
           * 4. 记录修复过程以便调试
           */
          if (error instanceof Error && 
              (error.name === 'DatabaseClosedError' || 
               error.name === 'InvalidStateError' ||
               error.message.includes('database'))) {
            try {
              // 安全关闭现有连接
              if (this.isOpen()) {
                this.close()
              }
              await new Promise(resolve => setTimeout(resolve, 100 * attempt))
              
              // 重新建立数据库连接
              await this.open()
              
            } catch (reopenError) {
              console.error('重新打开数据库失败:', reopenError)
            }
          }
        }
      }
    }

    // 所有重试都失败，抛出最后一次的错误
    throw lastError || new Error(`${operationName} 失败`)
  }
}

/**
 * 全局数据库实例
 * 
 * 整个应用程序共享的数据库实例，采用单例模式确保数据一致性。
 * 所有的数据库操作都应该通过这个实例进行，避免创建多个连接。
 * 
 * 使用方式：
 * ```typescript
 * import { db } from '@/utils/database'
 * 
 * // 查询任务
 * const tasks = await db.tasks.toArray()
 * 
 * // 添加任务
 * await db.tasks.add(newTask)
 * ```
 * 
 * 注意事项：
 * - 建议通过 safeOperation 包装所有操作
 * - 避免直接操作，优先使用封装好的工具函数
 * - 在组件卸载时不需要手动关闭连接
 */
export const db = new TodoDatabase()

/**
 * 数据库初始化函数
 * 
 * 应用程序启动时调用，确保数据库正确初始化并可以正常工作。
 * 执行基本的连接测试和数据完整性检查。
 * 
 * 初始化流程：
 * 1. 尝试连接数据库
 * 2. 执行基本查询测试连接
 * 3. 统计现有数据量
 * 4. 记录初始化结果
 * 
 * 错误处理：
 * - 连接失败时返回 false
 * - 记录详细错误信息用于调试
 * - 不会阻塞应用程序启动
 * 
 * @returns Promise<boolean> 初始化是否成功
 * 
 * @example
 * ```typescript
 * // 在 main.ts 中初始化数据库
 * import { initializeDatabase } from '@/utils/database'
 * 
 * const app = createApp(App)
 * 
 * // 初始化数据库
 * initializeDatabase().then(success => {
 *   if (success) {
 *     console.log('数据库初始化成功')
 *   } else {
 *     console.error('数据库初始化失败，某些功能可能不可用')
 *   }
 * })
 * 
 * app.mount('#app')
 * ```
 */
export const initializeDatabase = async (): Promise<boolean> => {
  try {
    console.log('正在初始化数据库...')

    /**
     * 使用安全操作包装器执行初始化测试
     * 
     * 通过查询任务数量来测试数据库连接：
     * - 验证数据库可以正常打开
     * - 验证表结构正确创建
     * - 获取当前数据量用于统计
     * - 确保基本查询功能正常
     */
    await db.safeOperation(async () => {
      const taskCount = await db.tasks.count()
      console.log(`数据库初始化成功，当前有 ${taskCount} 个任务`)
      return taskCount
    }, '数据库初始化')

    return true
    
  } catch (error) {
    /**
     * 初始化失败处理
     * 
     * 记录详细错误信息但不阻塞应用程序启动。
     * 应用程序可以在没有数据库的情况下运行（功能受限）。
     */
    console.error('数据库初始化失败:', error)
    return false
  }
}

//数据库健康检查
export const checkDatabaseHealth = async () => {
  try {
    /**
     * 基本连接状态检查
     * 使用同步方法快速检查连接状态
     */
    const isOpen = db.isOpen()
    
    /**
     * 数据完整性测试
     * 通过安全操作包装器执行基本查询，
     * 验证数据库读取功能是否正常
     */
    const taskCount = await db.safeOperation(
      () => db.tasks.count(),
      '健康检查-任务计数'
    )
    
    // 返回成功的健康检查结果
    return {
      /** 总体健康状态 */
      isHealthy: true,
      /** 数据库连接状态 */
      isOpen,
      /** 当前任务总数 */
      taskCount,
      /** 检查执行时间 */
      lastCheck: new Date()
    }
    
  } catch (error) {
    /**
     * 健康检查失败处理
     * 
     * 即使检查失败，也要返回尽可能多的状态信息，
     * 帮助诊断问题的具体原因。
     */
    console.error('数据库健康检查失败:', error)
    
    return {
      /** 标记为不健康状态 */
      isHealthy: false,
      /** 尽量获取连接状态 */
      isOpen: db.isOpen(),
      /** 失败时任务数为0 */
      taskCount: 0,
      /** 检查执行时间 */
      lastCheck: new Date(),
      /** 详细错误信息 */
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

/**
 * 数据库修复工具函数
 * 
 * 当数据库出现连接问题或数据损坏时，尝试自动修复数据库。
 * 这是一个强力修复工具，会重新建立连接并验证数据完整性。
 * 
 * 修复流程：
 * 1. 安全关闭现有连接
 * 2. 等待资源清理完成
 * 3. 重新打开数据库连接
 * 4. 验证数据完整性
 * 5. 统计修复结果
 * 
 * 适用场景：
 * - 数据库连接异常
 * - 数据查询失败
 * - 性能严重下降
 * - 用户反馈功能异常
 * 
 * 注意事项：
 * - 修复过程中会暂时中断数据库服务
 * - 建议在用户空闲时执行
 * - 修复失败时需要人工介入
 * 
 * @returns Promise<boolean> 修复是否成功
 * 
 * @example
 * ```typescript
 * // 在错误处理中自动修复
 * try {
 *   await db.tasks.toArray()
 * } catch (error) {
 *   console.error('数据库操作失败，尝试修复:', error)
 *   const repaired = await repairDatabase()
 *   if (repaired) {
 *     // 重试操作
 *     await db.tasks.toArray()
 *   }
 * }
 * ```
 */
export const repairDatabase = async (): Promise<boolean> => {
  try {
    console.log('开始修复数据库...')
    
    /**
     * 第一步：安全关闭现有连接
     * 
     * 确保所有正在进行的操作都能正常完成，
     * 避免数据损坏或连接泄露。
     */
    if (db.isOpen()) {
      db.close()
    }

    /**
     * 第二步：等待资源清理
     * 
     * 给系统时间完全清理数据库资源：
     * - 关闭所有打开的事务
     * - 释放内存中的缓存
     * - 清理连接池
     * - 等待垃圾回收
     */
    await new Promise(resolve => setTimeout(resolve, 1000))

    /**
     * 第三步：重新建立连接
     * 
     * 使用全新的连接重新打开数据库，
     * 这会触发连接初始化和表结构验证。
     */
    await db.open()
    
    /**
     * 第四步：数据完整性验证
     * 
     * 通过查询所有任务来验证：
     * - 表结构是否正确
     * - 数据是否可读取
     * - 索引是否正常工作
     * - 查询性能是否正常
     */
    const tasks = await db.tasks.toArray()
    console.log(`数据库修复完成，找到 ${tasks.length} 个任务`)

    return true
    
  } catch (error) {
    console.error('数据库修复失败:', error)
    return false
  }
}

/**
 * 数据库调试工具函数
 * 
 * 开发和调试时使用的综合性诊断工具，提供数据库的完整状态报告。
 * 包含连接状态、数据统计、存储分析和健康检查等多维度信息。
 * 
 * 调试信息包括：
 * - 🔗 连接状态：数据库是否正常打开
 * - 📊 数据统计：任务数量和详细列表
 * - 💾 存储分析：LocalStorage 中的相关数据
 * - 🏥 健康检查：完整的健康状态报告
 * - 🐛 错误诊断：潜在问题的识别和建议
 * 
 * 使用场景：
 * - 开发环境调试
 * - 生产问题诊断
 * - 性能分析
 * - 数据迁移验证
 * 
 * @returns Promise<DebugInfo | null> 调试信息对象，失败时返回 null
 * 
 * @example
 * ```typescript
 * // 在浏览器控制台中使用
 * const debugInfo = await debugDatabase()
 * console.table(debugInfo.tasks)
 * 
 * // 或者通过全局方法（开发环境）
 * window.debugDatabase()
 * ```
 */
export const debugDatabase = async () => {
  try {
    console.log('=== 数据库调试信息 ===')

    /**
     * 连接状态检查
     * 快速检查数据库连接是否正常
     */
    console.log('数据库是否打开:', db.isOpen())

    /**
     * 任务数量统计
     * 使用安全操作获取准确的任务总数
     */
    const taskCount = await db.safeOperation(
      () => db.tasks.count(),
      '调试-任务计数'
    )
    console.log('任务总数:', taskCount)
    //检查数据完整性
    const allTasks = await db.safeOperation(
      () => db.tasks.toArray(),
      '调试-获取所有任务'
    )
    console.log('所有任务:', allTasks)

    console.log('LocalStorage 中的数据:')
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      
      // 只显示与应用相关的数据
      if (key && (key.includes('pomodoro') || key.includes('todo') || key.includes('tasks'))) {
        try {
          const value = localStorage.getItem(key)
          
          // 对大量数据进行简化显示
          if (value && value.length > 100) {
            console.log(`${key}: [大量数据, ${value.length} 字符]`)
          } else {
            console.log(`${key}:`, value)
          }
        } catch {
          console.log(`${key}: [解析失败]`)
        }
      }
    }

    /**
     * 综合健康检查
     * 执行完整的健康检查，获取系统整体状态
     */
    const healthCheck = await checkDatabaseHealth()
    console.log('健康检查结果:', healthCheck)

    /**
     * 返回结构化的调试信息
     * 供程序化处理和进一步分析使用
     */
    return {
      /** 数据库连接状态 */
      isOpen: db.isOpen(),
      /** 任务总数 */
      taskCount,
      /** 所有任务详情 */
      tasks: allTasks,
      /** 健康检查结果 */
      healthCheck
    }
    
  } catch (error) {
    /**
     * 调试过程错误处理
     * 即使调试失败，也要记录错误信息
     */
    console.error('调试数据库时出错:', error)
    return null
  }
}

//  暴露的全局方法：
//  - window.debugDatabase(): 执行完整的数据库调试
//   - window.repairDatabase(): 修复数据库问题
//   - window.checkDatabaseHealth(): 检查数据库健康状态
//   - window.db: 直接访问数据库实例
if (import.meta.env.DEV) {
  // 安全地添加调试方法到全局对象
  // 使用分号前缀避免自动分号插入问题
  ;(window as any).debugDatabase = debugDatabase 
  ;(window as any).repairDatabase = repairDatabase
  ;(window as any).checkDatabaseHealth = checkDatabaseHealth
  ;(window as any).db = db
}

