import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * AI配置接口定义
 * 用于管理所有AI相关的配置信息，包括提供商设置、功能开关、本地AI参数等
 */
export interface AIConfig {
  // === 基础配置 ===
  //AI功能总开关
  enabled: boolean
  //AI服务提供商
  provider: 'openai' | 'deepseek' | 'claude' | 'local'

  //外部AI服务的API密钥，本地AI不需要此项
  apiKey: string

  //要使用的AI模型名称
  model: string

  // === 功能开关矩阵 ===
  //各项AI功能的启用状态，支持细粒度控制
  features: {
    //智能任务分类：自动根据任务内容推荐分类
    smartClassification: boolean

    //任务分解：将复杂任务拆分为多个子任务
    taskBreakdown: boolean

    //内容生成：自动生成任务描述、标签等
    contentGeneration: boolean

    //AI聊天助手：提供对话式任务管理建议
    chatAssistant: boolean

    //日程优化：智能安排任务时间和顺序
    scheduleOptimization: boolean

    //任务推荐：基于上下文推荐下一步要做的任务
    taskRecommendation: boolean

    //洞察分析：分析任务完成情况并提供改进建议
    insightAnalysis: boolean
  }

  // === 本地AI专属设置 ===
    //本地AI引擎的特定配置参数
  localSettings: {
    //置信度阈值 (0-100)
    //当AI分析结果的置信度低于此值时，会提醒用户手动确认
    confidenceThreshold: number

    //自动应用高置信度建议
    //当置信度高于阈值时，是否自动应用AI建议而不需要用户确认
    autoApplyHighConfidence: boolean

    //关键词匹配敏感度
    //- 'low': 松散匹配，更包容但可能不够精确
    //- 'medium': 平衡的匹配策略
    //- 'high': 严格匹配，精确但可能过于严格
    keywordSensitivity: 'low' | 'medium' | 'high'
  }
}

/**
 * AI配置状态管理Store
 * 使用Pinia管理AI相关的全局状态，包括配置信息、功能开关等
 * 提供配置的持久化、加载、更新等功能
 */
export const useAIStore = defineStore('ai', () => {
  // === 响应式状态定义 ===
  /**
   * AI配置的响应式状态
   * 默认配置策略：优先使用本地AI，确保用户无需配置即可使用基础功能
   */
  const config = ref<AIConfig>({
    // 基础配置：默认启用本地AI，无需额外设置
    enabled: true,              // 默认启用AI功能
    provider: 'local',          // 默认使用本地AI引擎
    apiKey: '',                 // 本地AI无需API密钥
    model: 'deepseek-chat',     // 尝试标准的 Deepseek 模型名称

    // 功能开关：采用渐进式启用策略
    features: {
      smartClassification: true,    // 本地AI强项，默认启用
      taskBreakdown: false,         // 需要外部AI支持，默认关闭
      contentGeneration: false,     // 需要外部AI支持，默认关闭
      chatAssistant: false,         // 需要外部AI支持，默认关闭
      scheduleOptimization: false,  // 复杂功能，需要外部AI
      taskRecommendation: false,    // 本地AI可支持，但默认关闭
      insightAnalysis: false        // 分析类功能，需要外部AI
    },

    // 本地AI调优参数
    localSettings: {
      confidenceThreshold: 60,        // 中等置信度要求
      autoApplyHighConfidence: false, // 安全起见，默认不自动应用
      keywordSensitivity: 'medium'    // 平衡的匹配策略
    }
  })

  // === 核心业务方法 ===
  const isAIEnabled = (feature?: keyof AIConfig['features']) => {
    // 第一层：检查AI总开关
    if (!config.value.enabled) return false

    // 第二层：外部AI服务需要API密钥验证
    if (config.value.provider !== 'local' && !config.value.apiKey) return false

    // 第三层：检查具体功能的启用状态
    if (feature) return config.value.features[feature]

    // 如果没有指定具体功能，返回基础可用性
    return true
  }

  //更新AI配置
  const updateConfig = (newConfig: Partial<AIConfig>) => {
    // 合并新配置，保持Vue的响应式特性
    config.value = { ...config.value, ...newConfig }

    // 立即持久化到本地存储，防止配置丢失
    localStorage.setItem('ai-config', JSON.stringify(config.value))
  }

  /**
   * 从本地存储加载AI配置
   * 应用启动时调用，恢复用户的个性化设置
   *
   * 加载策略：
   * 1. 尝试从localStorage读取保存的配置
   * 2. 与默认配置合并，确保新增字段有默认值
   * 3. 解析失败时使用默认配置，不影响应用正常运行
   */
  const loadConfig = () => {
    const saved = localStorage.getItem('ai-config')
    if (saved) {
      try {
        const savedConfig = JSON.parse(saved)
        // 与默认配置合并，确保向后兼容性
        // 新增的配置项会使用默认值
        config.value = { ...config.value, ...savedConfig }
      } catch (error) {
        // 配置文件损坏时的容错处理
        console.error('加载AI配置失败:', error)
        // 不抛出异常，使用默认配置继续运行
      }
    }
  }

  /**
   * 重置AI配置到出厂设置
   * 清除所有用户自定义配置，恢复到默认状态
   *
   * 重置策略：
   * 1. 恢复所有配置项到初始默认值
   * 2. 清除localStorage中的配置数据
   * 3. 确保重置后应用仍然可用（默认使用本地AI）
   */
  const resetConfig = () => {
    // 恢复到出厂默认配置
    config.value = {
      enabled: true,
      provider: 'local',
      apiKey: '',
      model: 'deepseek-chat',     // 保持一致的模型名称
      features: {
        smartClassification: true,    // 保持本地AI的基础功能开启
        taskBreakdown: false,
        contentGeneration: false,
        chatAssistant: false,
        scheduleOptimization: false,
        taskRecommendation: false,
        insightAnalysis: false
      },
      localSettings: {
        confidenceThreshold: 60,
        autoApplyHighConfidence: false,
        keywordSensitivity: 'medium'
      }
    }

    // 清除本地存储的配置数据
    localStorage.removeItem('ai-config')
  }

  // === Store API 导出 ===
  /**
   * 返回Store的公开API
   * 遵循Pinia Composition API模式，导出响应式状态和方法
   */
  return {
    /** 响应式的AI配置对象，可直接在组件中使用 */
    config,

    /** 检查AI功能可用性的方法 */
    isAIEnabled,

    /** 更新配置的方法 */
    updateConfig,

    /** 加载配置的方法 */
    loadConfig,

    /** 重置配置的方法 */
    resetConfig
  }
})
