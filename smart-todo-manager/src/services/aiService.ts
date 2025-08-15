import type { 
  Task, 
  TaskCategory, 
  Priority, 
  RecommendationContext, 
  // ScheduleConstraints, 
  AIRequestBody, 
  // AIApiResponse, 
  // ParsedInsights,
  // AIConfig,
  // ChatContext,
  // TaskSummary,
  // ContentGenerationForm,
  UserRecommendationContext,
  PlanConstraints
} from '@/types'

/**
 * 本地AI规则引擎
 *
 * 这是一个基于规则和算法的本地AI实现，无需网络连接和API调用
 * 核心特点：
 * - 零延迟：所有计算在本地完成
 * - 隐私保护：数据不会发送到外部服务器
 * - 离线可用：无网络环境下仍可正常工作
 * - 可定制：规则和权重可根据需要调整
 *
 * 技术实现：
 * - 关键词匹配算法
 * - 多因素评分模型
 * - 历史数据学习机制
 * - 上下文感知推荐
 */
export class LocalAI {

  /**
   * 智能任务分类算法
   *
   * 基于专家知识的关键词匹配系统，通过分析任务标题和描述中的关键词
   * 来推断任务的最可能分类。采用加权评分机制，标题中的关键词权重更高。
   *
   * @param title - 任务标题（必需，权重较高）
   * @param description - 任务描述（可选，权重较低）
   * @returns TaskCategory - 推荐的任务分类
   *
   * 算法流程：
   * 1. 文本预处理：合并标题和描述，转换为小写
   * 2. 关键词匹配：遍历各分类的关键词库
   * 3. 权重计算：标题中的关键词得分翻倍
   * 4. 最优选择：选择得分最高的分类
   * 5. 兜底机制：无匹配时返回'other'
   */
  classifyTask(title: string, description?: string): TaskCategory {
    // 第一步：文本预处理 - 合并标题和描述，统一转换为小写便于匹配
    const text = (title + ' ' + (description || '')).toLowerCase()

    // 第二步：构建专家知识规则库
    // 基于任务管理领域的专业知识，构建各分类的关键词库
    const classificationRules = [
      {
        category: 'work' as TaskCategory,
        // 工作相关关键词：涵盖职场、项目管理、技术开发等场景
        keywords: [
          // 通用职场词汇
          '工作', '会议', '报告', '项目', '客户', '同事', '办公', '业务',
          // 技术开发词汇
          '开发', '编程', '代码', '测试', '部署', '需求', '设计',
          // 商务活动词汇
          '销售', '市场', '推广', '合同', '谈判', '培训'
        ]
      },
      {
        category: 'study' as TaskCategory,
        // 学习相关关键词：涵盖教育、自我提升、技能学习等
        keywords: [
          // 基础学习词汇
          '学习', '课程', '考试', '作业', '复习', '阅读', '书籍', '教程',
          // 深度学习词汇
          '研究', '论文', '笔记', '知识', '技能', '证书', '培训',
          // 具体学科词汇
          '英语', '数学', '编程', '算法', '框架','上课','听课'
        ]
      },
      {
        category: 'health' as TaskCategory,
        // 健康相关关键词：涵盖运动、医疗、养生等
        keywords: [
          // 运动健身词汇
          '运动', '健身', '跑步', '游泳', '瑜伽', '锻炼', '体检','打球',
          // 医疗保健词汇
          '医院', '看病', '药物', '治疗', '康复', '保健', '营养',
          // 身体管理词汇
          '减肥', '增肌', '休息', '睡眠', '放松'
        ]
      },
      {
        category: 'personal' as TaskCategory,
        // 个人生活关键词：涵盖日常生活、社交娱乐等
        keywords: [
          // 日常生活词汇
          '购物', '家务', '清洁', '整理', '朋友', '家人', '聚会',
          // 娱乐休闲词汇
          '娱乐', '电影', '游戏', '旅行', '度假', '爱好', '兴趣',
          // 社交活动词汇
          '生日', '节日', '礼物', '约会', '社交'
        ]
      }
    ]

    // 第三步：执行智能匹配算法
    // 采用最优匹配策略，找出得分最高的分类
    let bestMatch = { category: 'other' as TaskCategory, score: 0 }

    // 遍历所有分类规则
    for (const rule of classificationRules) {
      let score = 0

      // 对每个关键词进行匹配检测
      for (const keyword of rule.keywords) {
        if (text.includes(keyword)) {
          // 基础匹配得1分
          score += 1

          // 权重策略：标题中的关键词权重翻倍
          // 理由：标题通常更能体现任务的核心特征
          if (title.toLowerCase().includes(keyword)) {
            score += 1
          }
        }
      }

      // 更新最佳匹配结果
      if (score > bestMatch.score) {
        bestMatch = { category: rule.category, score }
      }
    }

    // 第四步：返回分类结果
    // 兜底策略：如果没有任何匹配，返回通用分类'other'
    return bestMatch.score > 0 ? bestMatch.category : 'other' as TaskCategory
  }

  /**
   * 智能优先级推荐算法
   *
   * 采用多维度评分模型，综合考虑任务的紧急程度、重要性、时间因素、
   * 复杂度和分类权重等多个因素，智能推荐任务的优先级等级。
   *
   * @param task - 待分析的任务对象（支持部分字段）
   * @returns Priority - 推荐的优先级 ('urgent' | 'high' | 'medium' | 'low')
   *
   * 评分维度：
   * 1. 语义分析：关键词紧急程度检测
   * 2. 时间因素：基于截止日期的紧迫性分析
   * 3. 复杂度评估：任务描述长度和预估时间
   * 4. 分类权重：不同类别任务的重要性差异
   * 5. 综合评分：多维度加权计算最终优先级
   */
  suggestPriority(task: Partial<Task>): Priority {
    // 初始化评分系统
    let score = 0
    const text = (task.title + ' ' + (task.description || '')).toLowerCase()

    // === 第一维度：语义紧急程度分析 ===

    // 高紧急关键词检测 (+3分)
    // 这些词汇通常表示任务需要立即处理
    const urgentKeywords = [
      // 中文紧急词汇
      '紧急', '立即', '马上', '急', '赶紧', '尽快',
      // 英文紧急词汇
      'urgent', 'asap',
      // 时间相关紧急词汇
      '今天', '现在', '截止', 'deadline', '到期'
    ]
    if (urgentKeywords.some(keyword => text.includes(keyword))) {
      score += 3  // 高权重：强烈的紧急性信号
    }

    // 重要性关键词检测 (+2分)
    // 这些词汇表示任务的重要性较高，但不一定紧急
    const importantKeywords = [
      // 重要性词汇
      '重要', '关键', '核心', '主要', '必须', '优先',
      // 涉及重要人员的词汇
      '客户', '老板', '领导', '会议', '项目', '考试'
    ]
    if (importantKeywords.some(keyword => text.includes(keyword))) {
      score += 2  // 中高权重：重要但可能不紧急
    }

    // === 第二维度：时间紧迫性分析 ===
    // 基于截止日期计算时间压力，越临近截止日期分数越高
    if (task.dueDate) {
      const now = new Date()
      const dueDate = new Date(task.dueDate)
      // 计算剩余天数（向上取整，确保当天任务被正确识别）
      const daysLeft = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

      // 时间紧迫性评分梯度
      if (daysLeft <= 0) score += 4      // 已过期：最高优先级
      else if (daysLeft <= 1) score += 3 // 今天到期：紧急处理
      else if (daysLeft <= 3) score += 2 // 3天内到期：高优先级
      else if (daysLeft <= 7) score += 1 // 一周内到期：中等优先级
      // 超过一周：不加分，时间充裕
    }

    // === 第三维度：任务复杂度评估 ===
    // 复杂任务往往需要更多关注和优先处理

    // 基于描述长度判断复杂度
    if (task.description && task.description.length > 100) {
      score += 1 // 详细描述通常意味着复杂任务
    }

    // 基于预估时间判断复杂度
    if (task.estimatedTime && task.estimatedTime > 120) { // 超过2小时
      score += 1 // 长时间任务通常更重要，需要优先安排
    }

    // === 第四维度：任务分类权重分析 ===
    // 不同类别的任务在生活中的重要性不同
    const categoryWeights = {
      work: 1,        // 工作任务：最高权重，影响职业发展
      study: 0.8,     // 学习任务：高权重，投资未来
      health: 0.6,    // 健康任务：中高权重，身体是本钱
      personal: 0.4,  // 个人任务：中等权重，生活品质
      other: 0.2      // 其他任务：低权重，可延后处理
    }

    if (task.category) {
      score += categoryWeights[task.category] || 0
    }

    // === 第五维度：综合评分转换优先级 ===
    // 基于总分数映射到四个优先级等级
    // 评分区间设计考虑了各维度分数的叠加效应

    if (score >= 5) return 'urgent' as Priority   // 5分以上：紧急任务
    if (score >= 3) return 'high' as Priority     // 3-4.9分：高优先级任务
    if (score >= 1.5) return 'medium' as Priority // 1.5-2.9分：中等优先级任务
    return 'low' as Priority                       // 1.5分以下：低优先级任务
  }

  /**
   * 智能时间估算算法
   *
   * 结合机器学习思想和专家经验，通过分析任务特征和历史数据
   * 来预测任务完成所需的时间。采用多层调整策略确保估算准确性。
   *
   * @param task - 待估算的任务对象
   * @param historicalTasks - 历史任务数据，用于学习和优化
   * @returns number - 预估完成时间（分钟）
   *
   * 估算策略：
   * 1. 基础模板：不同分类任务的标准用时
   * 2. 历史学习：从已完成的同类任务中学习
   * 3. 复杂度分析：基于描述长度判断任务复杂度
   * 4. 语义分析：识别复杂度相关的关键词
   * 5. 边界控制：确保估算结果在合理范围内
   */
  estimateTime(task: Partial<Task>, historicalTasks: Task[]): number {
    // === 第一层：基础时间模板 ===
    // 基于任务管理经验建立的各分类基准时间
    const baseTimeByCategory = {
      work: 90,      // 工作任务：1.5小时（会议、开发、文档等）
      study: 75,     // 学习任务：1.25小时（课程、阅读、练习等）
      personal: 45,  // 个人任务：45分钟（购物、家务、娱乐等）
      health: 60,    // 健康任务：1小时（运动、体检、治疗等）
      other: 30      // 其他任务：30分钟（未分类的简单任务）
    }

    // 获取基础估算时间
    let estimatedTime = baseTimeByCategory[task.category || 'other']

    // === 第二层：历史数据学习机制 ===
    // 从用户的历史任务数据中学习，个性化调整估算
    if (historicalTasks.length > 0) {
      // 筛选相似任务：相同分类且已完成的任务
      const similarTasks = historicalTasks.filter(t =>
        t.category === task.category &&        // 同类任务
        t.actualTime &&                        // 有实际用时记录
        t.status === 'completed'               // 已完成状态
      )

      // 当有足够样本时（>=3个），应用历史学习
      if (similarTasks.length >= 3) {
        // 计算历史同类任务的平均用时
        const avgTime = similarTasks.reduce((sum, t) => sum + (t.actualTime || 0), 0) / similarTasks.length

        // 将基础时间与历史平均时间取折中值
        // 这样既保持了基础模板的稳定性，又融入了个人特色
        estimatedTime = Math.round((estimatedTime + avgTime) / 2)
      }
    }

    // === 第三层：文本复杂度分析 ===
    // 任务描述的长度往往反映了任务的复杂程度
    const descLength = task.description?.length || 0

    if (descLength > 200) {
      estimatedTime *= 1.5      // 长描述：复杂任务，增加50%时间
    } else if (descLength > 100) {
      estimatedTime *= 1.2      // 中等描述：适度增加20%时间
    } else if (descLength < 20) {
      estimatedTime *= 0.8      // 简短描述：简单任务，减少20%时间
    }
    // 中等长度描述（20-100字符）：保持原估算不变

    // === 第四层：语义复杂度分析 ===
    // 通过关键词识别任务的实际复杂度
    const text = (task.title + ' ' + (task.description || '')).toLowerCase()

    // 复杂度提升关键词：表示任务需要更多时间和精力
    const complexKeywords = ['复杂', '详细', '深入', '全面', '完整', '系统']

    // 复杂度降低关键词：表示任务相对简单快速
    const simpleKeywords = ['简单', '快速', '简要', '基础', '初步']

    if (complexKeywords.some(keyword => text.includes(keyword))) {
      estimatedTime *= 1.3      // 复杂关键词：增加30%时间
    } else if (simpleKeywords.some(keyword => text.includes(keyword))) {
      estimatedTime *= 0.7      // 简单关键词：减少30%时间
    }

    // === 第五层：合理性边界控制 ===
    // 确保估算结果在现实可行的范围内
    // 最小15分钟（避免过于碎片化），最大8小时（单次任务上限）
    return Math.max(15, Math.min(480, Math.round(estimatedTime)))
  }

  /**
   * 智能任务推荐 - 基于当前上下文推荐下一个任务
   * @param tasks 所有任务
   * @param context 当前上下文
   * @returns 推荐的任务列表
   */
  recommendNextTasks(tasks: Task[], context: {
    currentTime: Date,
    availableMinutes: number,
    energyLevel: 'high' | 'medium' | 'low',
    lastCompletedCategory?: TaskCategory
  }): Task[] {
    const currentHour = context.currentTime.getHours()

    return tasks
      .filter(task => task.status === 'todo')
      .filter(task => (task.estimatedTime || 60) <= context.availableMinutes)
      .map(task => ({
        task,
        score: this.calculateTaskScore(task, context, currentHour)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5) // 推荐前5个
      .map(item => item.task)
  }

  /**
   * 计算任务推荐分数
   */
  private calculateTaskScore(task: Task, context: RecommendationContext, currentHour: number): number {
    let score = 0

    // 优先级权重 (0-40分)
    const priorityScores = { urgent: 40, high: 30, medium: 20, low: 10 }
    score += priorityScores[task.priority]

    // 时间匹配度 (0-20分)
    if (currentHour >= 9 && currentHour <= 11 && context.energyLevel === 'high') {
      // 上午精力充沛，适合重要任务
      if (task.priority === 'high' || task.priority === 'urgent') score += 20
    } else if (currentHour >= 14 && currentHour <= 16) {
      // 下午适合中等难度任务
      if (task.priority === 'medium') score += 15
    } else if (currentHour >= 19 || currentHour <= 8) {
      // 晚上和早上适合简单任务
      if (task.priority === 'low') score += 10
    }

    // 截止日期紧迫性 (0-25分)
    if (task.dueDate) {
      const daysLeft = Math.ceil((task.dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      if (daysLeft <= 1) score += 25
      else if (daysLeft <= 3) score += 15
      else if (daysLeft <= 7) score += 5
    }

    // 避免重复类型 (0-10分)
    if (context.lastCompletedCategory && task.category !== context.lastCompletedCategory) {
      score += 10 // 鼓励任务类型多样化
    }

    // 精力匹配度 (0-15分)
    const energyRequirement = this.getTaskEnergyRequirement(task)
    if (energyRequirement === context.energyLevel) {
      score += 15
    } else if (
      (energyRequirement === 'medium' && context.energyLevel === 'high') ||
      (energyRequirement === 'low' && context.energyLevel === 'medium')
    ) {
      score += 10
    }

    return score
  }

  /**
   * 获取任务所需精力水平
   */
  private getTaskEnergyRequirement(task: Task): 'high' | 'medium' | 'low' {
    if (task.priority === 'urgent' || task.priority === 'high') return 'high'
    if (task.category === 'work' || task.category === 'study') return 'medium'
    return 'low'
  }
}

// 外部AI服务类
/**
 * 外部AI服务集成类
 *
 * 负责与第三方AI服务提供商（如OpenAI、DeepSeek等）进行交互，
 * 提供高级AI功能如自然语言处理、内容生成、智能分析等。
 *
 * 核心特性：
 * 1. 多提供商支持：OpenAI、DeepSeek、Claude等
 * 2. 统一API接口：屏蔽不同提供商的API差异
 * 3. 智能错误处理：网络异常、API限额、格式错误等
 * 4. 自动降级机制：外部AI失败时回退到本地AI
 * 5. 结构化输出：将AI返回的文本解析为结构化数据
 *
 * 技术实现：
 * - RESTful API调用
 * - JSON数据解析和清理
 * - 提示工程（Prompt Engineering）
 * - 错误恢复和降级策略
 */
export class ExternalAI {

  /**
   * 核心API调用方法
   *
   * 统一处理不同AI提供商的API调用，包括认证、请求格式化、
   * 响应解析和错误处理。采用适配器模式支持多个AI提供商。
   *
   * @param prompt - 发送给AI的提示词（Prompt）
   * @param provider - AI服务提供商标识 ('openai' | 'deepseek' | 'claude')
   * @param apiKey - 对应提供商的API密钥
   * @param model - 要使用的AI模型名称
   * @returns Promise<string> - AI返回的文本内容
   *
   * @throws {Error} 不支持的提供商、API调用失败、返回格式错误等
   *
   * 实现细节：
   * 1. 根据提供商构建不同的API请求格式
   * 2. 统一的HTTP请求处理
   * 3. 标准化的错误信息提取
   * 4. 响应格式验证和内容提取
   */
  private async callAPI(prompt: string, provider: string, apiKey: string, model: string): Promise<string> {
    
    // === 第一步：API配置适配 ===
    // 根据不同提供商构建相应的API请求参数
    let apiUrl = ''
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    }
    let body: AIRequestBody

    // DeepSeek AI API配置
    if (provider === 'deepseek') {
      apiUrl = 'https://api.deepseek.com/v1/chat/completions'
      headers['Authorization'] = `Bearer ${apiKey}`
      headers['Content-Type'] = 'application/json'
      
      body = {
        model: 'deepseek-chat',
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 500,
        stream: false
      }
    }
    // 其他AI服务商的配置
    else {
      throw new Error(`不支持的AI提供商: ${provider}`)
    }

    // === 第二步：HTTP请求执行 ===
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      })

      // HTTP状态码检查
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(`API调用失败: ${response.status} ${response.statusText}`)
      }

      // === 第三步：响应解析和验证 ===
      const data = await response.json()

      // 验证AI API的标准响应格式
      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error('API返回格式错误')
      }

      // 提取并清理AI生成的内容
      // console.log(data);
      
      return data.choices[0].message.content.trim()

    } catch (error: any) {
      // 重新抛出错误，让上层处理降级逻辑
      throw error
    }
  }

  /**
   * 外部AI任务分类服务
   *
   * 利用大语言模型的语义理解能力，对任务进行智能分类。
   * 相比本地AI的关键词匹配，外部AI能够理解更复杂的语义和上下文。
   *
   * @param title - 任务标题
   * @param description - 任务描述（可选）
   * @param provider - AI服务提供商
   * @param apiKey - API密钥
   * @param model - AI模型名称
   * @returns Promise<TaskCategory> - 分类结果
   *
   * 提示工程策略：
   * 1. 明确的分类选项列表
   * 2. 简洁的输出要求（只返回类别名称）
   * 3. 具体的格式限制避免无效输出
   *
   * 容错机制：
   * 1. 验证AI返回值的有效性
   * 2. 无效结果时自动降级到本地AI
   * 3. 异常时的本地AI备选方案
   */
  async classifyTask(title: string, description: string, provider: string, apiKey: string, model: string): Promise<TaskCategory> {
    // 构建结构化的提示词（Prompt Engineering）
    const prompt = `
请分析以下任务并分类，只返回类别名称：

任务标题：${title}
任务描述：${description || '无'}

可选类别：
- work: 工作相关任务
- study: 学习相关任务
- personal: 个人生活任务
- health: 健康相关任务
- other: 其他任务

请只返回一个类别名称（work/study/personal/health/other），不要其他解释。
`

    try {
      // 调用外部AI服务
      const result = await this.callAPI(prompt, provider, apiKey, model)
      const category = result.toLowerCase().trim()

      // 验证返回结果的有效性
      if (['work', 'study', 'personal', 'health', 'other'].includes(category)) {
        return category as TaskCategory
      }

      // 降级策略1：AI返回了无效结果时使用本地AI
      console.warn('外部AI返回了意外的分类结果:', result)
      return localAI.classifyTask(title, description)

    } catch (error) {
      // 降级策略2：网络异常或API错误时使用本地AI
      console.error('外部AI分类失败，使用本地AI:', error)
      return localAI.classifyTask(title, description)
    }
  }

  /**
   * 外部AI优先级推荐服务
   *
   * 利用AI的语义理解和情境分析能力，综合考虑任务内容、截止时间、
   * 重要性等因素，提供比本地算法更智能的优先级判断。
   *
   * @param task - 待分析的任务对象
   * @param provider - AI服务提供商
   * @param apiKey - API密钥
   * @param model - AI模型名称
   * @returns Promise<Priority> - 推荐的优先级
   *
   * AI优势：
   * 1. 语义理解：能理解任务描述中隐含的紧急程度
   * 2. 上下文分析：综合考虑多个因素的相互影响
   * 3. 经验学习：基于大量训练数据的优先级判断
   *
   * 输出格式控制：
   * - 严格限制输出格式为标准优先级值
   * - 提供清晰的优先级定义和使用场景
   * - 避免AI返回解释性文本
   */
  async suggestPriority(task: Partial<Task>, provider: string, apiKey: string, model: string): Promise<Priority> {
    // 构建包含任务上下文的提示词
    const prompt = `
请分析以下任务的优先级：

任务标题：${task.title}
任务描述：${task.description || '无'}
截止时间：${task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '无'}

优先级选项：
- urgent: 紧急任务，需要立即处理
- high: 高优先级，重要且紧急
- medium: 中等优先级，重要但不紧急
- low: 低优先级，可以稍后处理

请只返回一个优先级（urgent/high/medium/low），不要其他解释。
`

    try {
      const result = await this.callAPI(prompt, provider, apiKey, model)
      const priority = result.toLowerCase().trim()

      // 验证AI返回的优先级是否有效
      if (['urgent', 'high', 'medium', 'low'].includes(priority)) {
        return priority as Priority
      }

      // 降级策略：AI返回无效结果时使用本地AI
      console.warn('外部AI返回了意外的优先级结果:', result)
      return localAI.suggestPriority(task)

    } catch (error) {
      // 降级策略：API调用失败时使用本地AI
      console.error('外部AI优先级建议失败，使用本地AI:', error)
      return localAI.suggestPriority(task)
    }
  }

  /**
   * 外部AI时间估算服务
   *
   * 利用AI的任务理解能力和大量训练数据，对任务完成时间进行智能估算。
   * 相比本地AI的模板式估算，外部AI能考虑更多细节和上下文信息。
   *
   * @param task - 待估算的任务对象
   * @param historicalTasks - 历史任务数据（当前版本未使用，预留扩展）
   * @param provider - AI服务提供商
   * @param apiKey - API密钥
   * @param model - AI模型名称
   * @returns Promise<number> - 预估时间（分钟）
   *
   * AI估算优势：
   * 1. 语义理解：能理解任务描述中的复杂度暗示
   * 2. 经验积累：基于大量任务时间数据的训练
   * 3. 上下文感知：综合考虑任务类型、描述长度等因素
   *
   * 输出处理：
   * - 数字提取：从AI响应中提取纯数字
   * - 范围验证：确保时间在合理范围内（15-480分钟）
   * - 格式清理：去除可能的文字描述
   */
  async estimateTime(task: Partial<Task>, historicalTasks: Task[], provider: string, apiKey: string, model: string): Promise<number> {
    // 构建专注于时间估算的提示词
    const prompt = `
请估算以下任务的完成时间（分钟）：

任务标题：${task.title}
任务描述：${task.description || '无'}
任务分类：${task.category || '未知'}

请考虑：
1. 任务的复杂程度
2. 一般情况下此类任务的耗时
3. 返回一个合理的分钟数（15-480分钟之间）

请只返回数字，不要其他解释。例如：90
`

    try {
      const result = await this.callAPI(prompt, provider, apiKey, model)

      // 数字提取：去除所有非数字字符，获取纯数字
      const timeStr = result.replace(/[^\d]/g, '')
      const estimatedTime = parseInt(timeStr)

      // 验证时间估算的合理性（15分钟到8小时）
      if (!isNaN(estimatedTime) && estimatedTime >= 15 && estimatedTime <= 480) {
        return estimatedTime
      }

      // 降级策略：AI返回无效时间时使用本地AI
      console.warn('外部AI返回了意外的时间估算结果:', result)
      return localAI.estimateTime(task, historicalTasks)

    } catch (error) {
      // 降级策略：API调用失败时使用本地AI
      console.error('外部AI时间估算失败，使用本地AI:', error)
      return localAI.estimateTime(task, historicalTasks)
    }
  }

  /**
   * 外部AI任务分解服务
   *
   * 这是外部AI相对于本地AI的核心优势功能之一。利用AI的逻辑推理能力，
   * 将复杂任务分解为具体可执行的子任务，帮助用户更好地规划和执行。
   *
   * @param title - 任务标题
   * @param description - 任务描述
   * @param provider - AI服务提供商
   * @param apiKey - API密钥
   * @param model - AI模型名称
   * @returns Promise<string[]> - 子任务列表
   *
   * 功能特点：
   * 1. 逻辑分解：按照合理的执行顺序分解任务
   * 2. 可执行性：确保每个子任务都是具体可行的
   * 3. 适量分解：控制在3-5个子任务，避免过度细化
   *
   * 文本处理：
   * - 自动清理编号格式
   * - 过滤空行和无效内容
   * - 标准化子任务描述
   *
   * 注意：本地AI不支持此功能，因此无降级机制
   */
  async breakdownTask(title: string, description: string, provider: string, apiKey: string, model: string): Promise<string[]> {
    // 构建任务分解的专用提示词
    const prompt = `
请将以下复杂任务分解为3-5个具体的子任务：

任务标题：${title}
任务描述：${description || '无'}

要求：
1. 每个子任务都是具体可执行的行动
2. 按逻辑顺序排列
3. 用简洁的语言描述

请以以下格式返回，每行一个子任务：
1. 子任务1
2. 子任务2
3. 子任务3
`

    try {
      const result = await this.callAPI(prompt, provider, apiKey, model)

      // 解析AI返回的子任务列表
      return result.split('\n')
        .filter(line => line.trim().length > 0)                    // 过滤空行
        .map(line => line.replace(/^\d+\.\s*/, '').trim())          // 去除编号前缀
        .filter(task => task.length > 0)                           // 确保内容不为空

    } catch (error) {
      // 注意：任务分解是外部AI独有功能，失败时返回空数组而不是降级
      console.error('外部AI任务分解失败:', error)
      return []
    }
  }

  // 智能任务推荐
  async recommendTasks(userContext: UserRecommendationContext, provider: string, apiKey: string, model: string): Promise<string[]> {
    const prompt = `
基于以下用户情况，推荐3-5个适合现在完成的任务：

当前时间：${userContext.currentTime.toLocaleString('zh-CN')}
可用时间：${userContext.availableMinutes}分钟
精力状态：${userContext.energyLevel === 'high' ? '精力充沛' : userContext.energyLevel === 'medium' ? '精力一般' : '精力较低'}

最近完成的任务：
${userContext.recentTasks.slice(0, 5).map(task => `- ${task.title} (${task.category})`).join('\n')}

请推荐适合当前时间和精力状态的任务类型，每行一个建议：
1. 建议任务1
2. 建议任务2
3. 建议任务3
`

    try {
      const result = await this.callAPI(prompt, provider, apiKey, model)
      return result.split('\n')
        .filter(line => line.trim().length > 0)
        .map(line => line.replace(/^\d+\.\s*/, '').trim())
        .filter(task => task.length > 0)
    } catch (error) {
      console.error('AI任务推荐失败:', error)
      return []
    }
  }

  // 智能日程规划
  async planSchedule(tasks: Task[], constraints: PlanConstraints, provider: string, apiKey: string, model: string): Promise<string> {
    const prompt = `
请为以下任务制定今日最优执行计划：

待办任务：
${tasks.map(task => `- ${task.title} (优先级:${task.priority}, 预估:${task.estimatedTime || 60}分钟, 截止:${task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '无'})`).join('\n')}

工作时间：${constraints.workHours}
当前时间：${new Date().toLocaleString('zh-CN')}

请按以下JSON格式返回时间安排：
{
  "schedule": [
    {"time": "09:00", "task": "任务名称", "duration": 60, "reason": "安排原因"},
    {"time": "10:30", "task": "任务名称", "duration": 90, "reason": "安排原因"}
  ],
  "suggestions": ["建议1", "建议2"]
}
`

    try {
      const result = await this.callAPI(prompt, provider, apiKey, model)

      // 清理AI返回的内容
      let cleanResult = result.trim()
      if (cleanResult.startsWith('```json')) {
        cleanResult = cleanResult.replace(/^```json\s*/, '')
      }
      if (cleanResult.startsWith('```')) {
        cleanResult = cleanResult.replace(/^```\s*/, '')
      }
      if (cleanResult.endsWith('```')) {
        cleanResult = cleanResult.replace(/\s*```$/, '')
      }

      try {
        return JSON.parse(cleanResult)
      } catch (parseError) {
        console.warn('日程规划JSON解析失败:', parseError)
        return {
          schedule: [],
          suggestions: ['AI返回格式有误，请稍后重试', '建议手动安排任务时间']
        }
      }
    } catch (error) {
      console.error('AI日程规划失败:', error)
      return { schedule: [], suggestions: ['AI服务暂时不可用，请稍后重试'] }
    }
  }

  /**
   * 智能数据洞察生成服务
   *
   * 这是外部AI的高级分析功能，通过分析用户的任务完成数据，
   * 生成个性化的洞察报告，包括成就总结、行为模式发现、改进建议等。
   *
   * @param tasks - 任务数据集
   * @param timeRange - 分析时间范围描述
   * @param provider - AI服务提供商
   * @param apiKey - API密钥
   * @param model - AI模型名称
   * @returns Promise<any> - 结构化的洞察报告
   *
   * 分析维度：
   * 1. 完成情况总结：整体表现评估
   * 2. 成就识别：突出用户的积极表现
   * 3. 模式发现：识别工作习惯和趋势
   * 4. 改进建议：基于数据的具体建议
   * 5. 未来重点：下一阶段的关注方向
   *
   * 数据处理：
   * - 任务分类和优先级分析
   * - 完成率和效率计算
   * - 行为模式识别
   * - 个性化建议生成
   */
  async generateInsights(tasks: Task[], timeRange: string, provider: string, apiKey: string, model: string): Promise<any> {
    // 数据预处理：按状态分类任务
    const completedTasks = tasks.filter(t => t.status === 'completed')
    const pendingTasks = tasks.filter(t => t.status === 'todo')

    // 构建数据分析的提示词
    const prompt = `
请分析用户${timeRange}的任务完成情况并提供洞察：

已完成任务(${completedTasks.length}个)：
${completedTasks.map(task => `- ${task.title} (分类:${task.category}, 优先级:${task.priority})`).join('\n')}

待办任务(${pendingTasks.length}个)：
${pendingTasks.slice(0, 10).map(task => `- ${task.title} (优先级:${task.priority})`).join('\n')}

请按以下JSON格式返回分析结果：
{
  "summary": "总体完成情况概述",
  "achievements": ["成就1", "成就2"],
  "patterns": ["发现的模式1", "模式2"],
  "suggestions": ["改进建议1", "建议2"],
  "nextFocus": "下一步重点关注的方向"
}
`

    try {
      const result = await this.callAPI(prompt, provider, apiKey, model)

      // === JSON响应清理和解析 ===
      // AI经常在JSON外包装markdown代码块，需要清理
      let cleanResult = result.trim()

      // 移除常见的markdown代码块标记
      if (cleanResult.startsWith('```json')) {
        cleanResult = cleanResult.replace(/^```json\s*/, '')
      }
      if (cleanResult.startsWith('```')) {
        cleanResult = cleanResult.replace(/^```\s*/, '')
      }
      if (cleanResult.endsWith('```')) {
        cleanResult = cleanResult.replace(/\s*```$/, '')
      }

      // === 多层JSON解析策略 ===
      try {
        // 策略1：直接解析清理后的内容
        return JSON.parse(cleanResult)

      } catch (parseError) {
        console.warn('JSON解析失败，尝试提取JSON内容:', parseError)

        // 策略2：正则表达式提取JSON对象
        const jsonMatch = cleanResult.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0])
        }

        // 策略3：文本解析降级处理
        return this.parseTextToInsights(cleanResult)
      }

    } catch (error) {
      // === 错误处理和默认返回 ===
      console.error('AI洞察生成失败:', error)

      // 返回结构化的错误响应，保持接口一致性
      return {
        summary: '分析失败，请检查AI配置或稍后重试',
        achievements: [],
        patterns: [],
        suggestions: ['请确保AI服务配置正确', '检查网络连接', '稍后重试'],
        nextFocus: '解决AI服务连接问题'
      }
    }
  }

  /**
   * 文本解析降级方案

   * @returns any - 结构化的洞察对象
   *
   * 解析策略：
   * 1. 按行分割文本内容
   * 2. 使用关键词匹配识别不同类型的信息
   * 3. 构造符合预期格式的结构化数据
   * 4. 提供合理的默认值确保系统稳定性
   *
   * 这个方法体现了系统的鲁棒性设计：
   * - 即使AI返回格式不标准，仍能提取有用信息
   * - 保持用户界面的一致性体验
   * - 避免因解析错误导致的功能完全失效
   */
  private parseTextToInsights(text: string): any {
    // 文本预处理：分行并过滤空行
    const lines = text.split('\n').filter(line => line.trim().length > 0)

    // 使用关键词匹配策略提取结构化信息
    return {
      // 总结：使用第一行作为概要，或提供默认值
      summary: lines.length > 0 ? lines[0] : 'AI分析完成',

      // 成就：查找包含"成就"或"完成"关键词的行
      achievements: lines
        .filter(line => line.includes('成就') || line.includes('完成'))
        .slice(0, 3),

      // 模式：查找包含"模式"或"习惯"关键词的行
      patterns: lines
        .filter(line => line.includes('模式') || line.includes('习惯'))
        .slice(0, 3),

      // 建议：查找包含"建议"或"改进"关键词的行
      suggestions: lines
        .filter(line => line.includes('建议') || line.includes('改进'))
        .slice(0, 3),

      // 重点：查找包含"重点"或"下一步"的行，或提供默认建议
      nextFocus: lines.find(line => line.includes('重点') || line.includes('下一步'))
                || '继续保持良好的工作习惯'
    }
  }

  // 智能内容生成
  async generateContent(type: string, context: any, provider: string, apiKey: string, model: string): Promise<string> {
    let prompt = ''

    switch (type) {
      case 'meeting_agenda':
        // 处理参与者字段，可能是字符串或数组
        let participantsText = '未指定'
        if (context.participants) {
          if (Array.isArray(context.participants)) {
            participantsText = context.participants.join(', ')
          } else if (typeof context.participants === 'string') {
            participantsText = context.participants
          }
        }

        // 处理目标字段
        let objectivesText = '未指定'
        if (context.objectives) {
          if (Array.isArray(context.objectives)) {
            objectivesText = context.objectives.join(', ')
          } else if (typeof context.objectives === 'string') {
            objectivesText = context.objectives
          }
        }

        prompt = `
请为以下会议生成详细议程：
主题：${context.topic || '未指定'}
参与者：${participantsText}
时长：${context.duration || 60}分钟
目标：${objectivesText}

请生成包含时间分配的详细议程，格式如下：
1. 开场和介绍 (5分钟)
2. 主要议题讨论 (XX分钟)
3. 决策和行动项 (XX分钟)
4. 总结和下一步 (5分钟)
`
        break

      case 'email_template':
        prompt = `
请生成一封关于"${context.subject || '工作事项'}"的邮件模板：
收件人：${context.recipient || '同事'}
目的：${context.purpose || '工作沟通'}
语调：${context.tone || '正式'}

请生成专业的邮件内容，包含：
1. 合适的邮件标题
2. 礼貌的开头
3. 清晰的正文内容
4. 专业的结尾
5. 合适的签名格式
`
        break

      case 'project_plan':
        prompt = `
请为"${context.projectName || '新项目'}"项目生成详细执行计划：
项目描述：${context.description || '无具体描述'}
截止时间：${context.deadline || '未指定'}
团队规模：${context.teamSize || '未指定'}

请生成包含以下内容的项目计划：
1. 项目概述和目标
2. 主要里程碑和时间节点
3. 任务分解和责任分配
4. 风险评估和应对措施
5. 资源需求和预算考虑
6. 质量控制和验收标准
`
        break

      default:
        prompt = `请生成关于"${context.topic || '未指定主题'}"的内容。`
    }

    try {
      return await this.callAPI(prompt, provider, apiKey, model)
    } catch (error) {
      console.error('AI内容生成失败:', error)
      return '内容生成失败，请稍后重试。'
    }
  }

  // AI聊天助手
  async chatAssistant(userMessage: string, context: {
    tasks: Task[],
    taskSummary?: any,
    recentActivity: any[],
    userPreferences: any
  }, provider: string, apiKey: string, model: string): Promise<string> {

    // 构建详细的上下文信息
    const summary = context.taskSummary || {}
    const pendingTasks = summary.pendingTasks || []
    const recentCompleted = summary.recentCompletedTasks || []
    const todayTasks = summary.todayTasks || []

    const prompt = `
你是一个智能任务管理助手。以下是用户的详细任务情况：

## 任务概览
- 总任务数：${summary.totalTasks || 0}
- 待办任务：${summary.pendingCount || 0}个
- 已完成任务：${summary.completedCount || 0}个
- 今日任务：${summary.todayTasksCount || 0}个

## 当前待办任务（前10个）：
${pendingTasks.map((task: any, index: number) =>
  `${index + 1}. ${task.title}${task.description ? ` - ${task.description}` : ''}
   优先级：${task.priority} | 分类：${task.category}${task.dueDate ? ` | 截止：${new Date(task.dueDate).toLocaleDateString()}` : ''}${task.estimatedTime ? ` | 预估：${task.estimatedTime}分钟` : ''}`
).join('\n')}

## 今日任务：
${todayTasks.map((task: any) =>
  `- ${task.title} (${task.status === 'completed' ? '已完成' : '待完成'}) - 优先级：${task.priority}`
).join('\n')}

## 最近完成的任务：
${recentCompleted.map((task: any) =>
  `- ${task.title} (${task.category}) - 完成于：${new Date(task.completedAt).toLocaleDateString()}`
).join('\n')}

## 分类统计：
- 工作：${summary.categoryStats?.work || 0}个
- 学习：${summary.categoryStats?.study || 0}个
- 个人：${summary.categoryStats?.personal || 0}个
- 健康：${summary.categoryStats?.health || 0}个
- 其他：${summary.categoryStats?.other || 0}个

## 优先级分布（待办）：
- 紧急：${summary.priorityStats?.urgent || 0}个
- 高：${summary.priorityStats?.high || 0}个
- 中：${summary.priorityStats?.medium || 0}个
- 低：${summary.priorityStats?.low || 0}个

用户问题：${userMessage}

请基于以上详细信息提供有针对性的建议和帮助。你可以：
1. 分析用户的任务模式和习惯
2. 提供具体的任务优先级建议
3. 推荐时间管理策略
4. 指出可能的问题和改进点
5. 给出个性化的效率提升建议

请用友好、专业的语言回复，并尽量具体和实用。
`

    try {
      return await this.callAPI(prompt, provider, apiKey, model)
    } catch (error) {
      console.error('AI助手回复失败:', error)
      return '抱歉，我暂时无法回复，请稍后再试。'
    }
  }
}

/**
 * 统一AI服务接口
 *
 * 这是整个AI系统的核心调度器，实现了本地AI和外部AI的智能切换。
 * 采用策略模式，根据用户配置自动选择最合适的AI服务提供商。
 *
 * 核心特性：
 * 1. 智能降级：外部AI失败时自动切换到本地AI
 * 2. 统一接口：屏蔽底层实现差异，提供一致的API
 * 3. 配置驱动：通过配置文件灵活控制AI服务选择
 * 4. 透明切换：上层业务代码无需关心AI实现细节
 *
 * 使用场景：
 * - 用户未配置API密钥时使用本地AI
 * - 网络异常时的服务降级
 * - 不同功能对AI能力的差异化需求
 */
export class AIService {
  /** 本地AI引擎实例 - 始终可用的基础AI服务 */
  private localAI = new LocalAI()

  /** 外部AI服务实例 - 提供高级AI能力 */
  private externalAI = new ExternalAI()

  /**
   * 智能任务分类服务
   *
   * 根据配置智能选择AI服务，优先使用外部AI获得更好效果，
   * 当外部AI不可用时自动降级到本地AI确保服务连续性。
   *
   * @param title - 任务标题
   * @param description - 任务描述
   * @param config - AI配置对象，包含提供商、API密钥等信息
   * @returns Promise<TaskCategory> - 推荐的任务分类
   */
  async classifyTask(title: string, description: string, config: any): Promise<TaskCategory> {
    // 智能选择策略：优先本地AI（快速、可靠），按需外部AI
    if (config.provider === 'local' || !config.apiKey) {
      return this.localAI.classifyTask(title, description)
    }

    try {
      // 尝试使用外部AI获得更准确的分类结果
      return await this.externalAI.classifyTask(title, description, config.provider, config.apiKey, config.model)
    } catch (error) {
      // 外部AI失败时的优雅降级机制
      console.warn('外部AI分类失败，降级到本地AI:', error)
      return this.localAI.classifyTask(title, description)
    }
  }

  /**
   * 智能优先级推荐服务
   *
   * @param task - 任务对象
   * @param config - AI配置对象
   * @returns Promise<Priority> - 推荐的优先级
   */
  async suggestPriority(task: Partial<Task>, config: any): Promise<Priority> {
    if (config.provider === 'local' || !config.apiKey) {
      return this.localAI.suggestPriority(task)
    }

    try {
      return await this.externalAI.suggestPriority(task, config.provider, config.apiKey, config.model)
    } catch (error) {
      console.warn('外部AI优先级推荐失败，降级到本地AI:', error)
      return this.localAI.suggestPriority(task)
    }
  }

  /**
   * 智能时间估算服务
   *
   * @param task - 任务对象
   * @param historicalTasks - 历史任务数据
   * @param config - AI配置对象
   * @returns Promise<number> - 预估时间（分钟）
   */
  async estimateTime(task: Partial<Task>, historicalTasks: Task[], config: any): Promise<number> {
    if (config.provider === 'local' || !config.apiKey) {
      return this.localAI.estimateTime(task, historicalTasks)
    }

    try {
      return await this.externalAI.estimateTime(task, historicalTasks, config.provider, config.apiKey, config.model)
    } catch (error) {
      console.warn('外部AI时间估算失败，降级到本地AI:', error)
      return this.localAI.estimateTime(task, historicalTasks)
    }
  }

  async breakdownTask(title: string, description: string, config: any): Promise<string[]> {
    if (config.provider === 'local' || !config.apiKey) {
      return [] // 本地AI不支持任务分解
    }

    return await this.externalAI.breakdownTask(title, description, config.provider, config.apiKey, config.model)
  }

  async recommendTasks(userContext: any, config: any): Promise<string[]> {
    if (config.provider === 'local' || !config.apiKey) {
      return this.localAI.recommendNextTasks(userContext.tasks || [], userContext).map(task => task.title)
    }

    return await this.externalAI.recommendTasks(userContext, config.provider, config.apiKey, config.model)
  }

  async planSchedule(tasks: Task[], constraints: any, config: any): Promise<any> {
    if (config.provider === 'local' || !config.apiKey) {
      return { schedule: [], suggestions: ['请启用外部AI以使用智能日程规划功能'] }
    }

    return await this.externalAI.planSchedule(tasks, constraints, config.provider, config.apiKey, config.model)
  }

  async generateInsights(tasks: Task[], timeRange: string, config: any): Promise<any> {
    if (config.provider === 'local' || !config.apiKey) {
      return {
        summary: '请启用外部AI以获得智能洞察分析',
        achievements: [],
        patterns: [],
        suggestions: [],
        nextFocus: ''
      }
    }

    return await this.externalAI.generateInsights(tasks, timeRange, config.provider, config.apiKey, config.model)
  }

  async generateContent(type: string, context: any, config: any): Promise<string> {
    if (config.provider === 'local' || !config.apiKey) {
      return '请启用外部AI以使用内容生成功能'
    }

    return await this.externalAI.generateContent(type, context, config.provider, config.apiKey, config.model)
  }

  async chatAssistant(userMessage: string, context: any, config: any): Promise<string> {
    if (config.provider === 'local' || !config.apiKey) {
      // 本地AI的简单回复逻辑
      return this.generateLocalResponse(userMessage, context)
    }

    return await this.externalAI.chatAssistant(userMessage, context, config.provider, config.apiKey, config.model)
  }

  // 本地AI的简单回复逻辑
  private generateLocalResponse(userMessage: string, context: any): string {
    const summary = context.taskSummary || {}
    const message = userMessage.toLowerCase()

    if (message.includes('今天') || message.includes('今日')) {
      const todayCount = summary.todayTasksCount || 0
      const pendingToday = summary.todayTasks?.filter((t: any) => t.status !== 'completed').length || 0
      return `今天你有${todayCount}个任务，其中${pendingToday}个还未完成。${pendingToday > 0 ? '建议优先处理紧急和高优先级的任务。' : '今日任务已全部完成，做得很好！'}`
    }

    if (message.includes('优先') || message.includes('重要')) {
      const urgentCount = summary.priorityStats?.urgent || 0
      const highCount = summary.priorityStats?.high || 0
      return `你当前有${urgentCount}个紧急任务和${highCount}个高优先级任务。建议先处理紧急任务，然后按优先级顺序进行。`
    }

    if (message.includes('完成') || message.includes('进度')) {
      const completed = summary.completedCount || 0
      const total = summary.totalTasks || 0
      const rate = total > 0 ? Math.round((completed / total) * 100) : 0
      return `你已经完成了${completed}个任务，总完成率为${rate}%。${rate >= 70 ? '完成率很不错！' : '还有提升空间，继续加油！'}`
    }

    if (message.includes('建议') || message.includes('推荐')) {
      const pendingCount = summary.pendingCount || 0
      if (pendingCount === 0) {
        return '所有任务都已完成！可以考虑添加新的目标或者休息一下。'
      }
      return `建议优先处理紧急和高优先级任务，合理安排时间，保持工作与生活的平衡。当前还有${pendingCount}个待办任务需要处理。`
    }

    return `我了解到你当前有${summary.pendingCount || 0}个待办任务。如需更智能的分析和建议，请在AI设置中配置外部AI服务。我可以帮你分析任务优先级、完成情况等基本信息。`
  }
}

// === 全局实例导出 ===

/**
 * 本地AI引擎的全局单例实例
 *
 * 提供基础的AI功能，无需配置即可使用。
 * 适用于：
 * - 快速原型开发
 * - 离线环境使用
 * - 隐私敏感场景
 * - 作为外部AI的降级备选
 */
export const localAI = new LocalAI()

/**
 * 统一AI服务的全局单例实例
 *
 * 这是应用中AI功能的主要入口点，提供了完整的AI服务能力。
 * 推荐在业务代码中使用此实例，而不是直接使用localAI或externalAI。
 *
 * 优势：
 * - 自动选择最优AI服务
 * - 内置降级和容错机制
 * - 统一的错误处理
 * - 配置驱动的灵活性
 *
 * 使用示例：
 * ```typescript
 * import { aiService } from '@/services/aiService'
 *
 * const category = await aiService.classifyTask('完成项目报告', '需要整理数据并写分析', config)
 * const priority = await aiService.suggestPriority(task, config)
 * ```
 */
export const aiService = new AIService()
