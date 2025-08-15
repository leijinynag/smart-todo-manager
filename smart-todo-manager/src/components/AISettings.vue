<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAIStore } from '../stores/aiStore'
import { ElMessage } from 'element-plus'

const aiStore = useAIStore()
const localConfig = ref({ ...aiStore.config })

const handleToggleAI = (enabled: boolean) => {
  if (!enabled) {
    ElMessage.info('AI功能已关闭')
  } else {
    ElMessage.success('AI功能已启用')
  }
}

const getProviderText = (provider: string) => {
  const texts = {
    local: '本地AI',
    deepseek: 'DeepSeek',
    openai: 'OpenAI GPT',
    claude: 'Claude'
  }
  return texts[provider as keyof typeof texts] || provider
}

const saveConfig = () => {
  aiStore.updateConfig(localConfig.value)
  ElMessage.success('AI设置已保存')
}

const resetConfig = () => {
  aiStore.resetConfig()
  localConfig.value = { ...aiStore.config }
  ElMessage.success('已重置为默认设置')
}

onMounted(() => {
  aiStore.loadConfig()
  localConfig.value = { ...aiStore.config }
})
</script>
<template>
  <el-card class="ai-settings">
    <template #header>
      <div class="card-header">
        <span>🤖 AI功能设置</span>
        <el-switch
          v-model="localConfig.enabled"
          @change="handleToggleAI"
          size="large"
        />
      </div>
    </template>

    <!-- AI状态指示 -->
    <el-alert
      v-if="!localConfig.enabled"
      title="AI功能已关闭"
      description="启用AI功能可获得更智能的任务管理体验"
      type="info"
      :closable="false"
      class="status-alert"
    />

    <el-alert
      v-else-if="localConfig.provider !== 'local' && !localConfig.apiKey"
      title="请配置API密钥"
      description="需要配置AI服务的API密钥才能使用外部AI功能"
      type="warning"
      :closable="false"
      class="status-alert"
    />

    <el-alert
      v-else
      title="AI功能已启用"
      :description="`当前使用: ${getProviderText(localConfig.provider)}`"
      type="success"
      :closable="false"
      class="status-alert"
    />

    <!-- AI服务商选择 -->
    <div class="config-section">
      <h3>AI服务商</h3>
      <el-radio-group v-model="localConfig.provider" :disabled="!localConfig.enabled">
        <el-radio class="radio-option" value="local">
          <div class="provider-option">
            <strong>本地AI (推荐)</strong>
            <p>基于规则的智能分析，快速、免费、隐私安全</p>
          </div>
        </el-radio>

        <el-radio class="radio-option" value="deepseek">
          <div class="provider-option">
            <strong>DeepSeek (推荐)</strong>
            <p>高性价比的AI服务，支持中文，价格便宜</p>
          </div>
        </el-radio>

        <el-radio class="radio-option" value="openai">
          <div class="provider-option">
            <strong>OpenAI GPT</strong>
            <p>更强大的AI能力，需要API密钥，按使用量付费</p>
          </div>
        </el-radio>

        <el-radio class="radio-option" value="claude" disabled>
          <div class="provider-option">
            <strong>Claude (即将支持)</strong>
            <p>Anthropic的AI助手，即将支持</p>
          </div>
        </el-radio>
      </el-radio-group>
    </div>

    <!-- 外部AI配置 -->
    <div v-if="localConfig.provider !== 'local'" class="config-section">
      <h3>外部AI配置</h3>
      <el-form :model="localConfig" label-width="120px">
        <el-form-item label="API密钥">
          <el-input
            v-model="localConfig.apiKey"
            type="password"
            placeholder="请输入API密钥"
            show-password
            :disabled="!localConfig.enabled"
          />
          <div class="help-text">
            <el-link
              v-if="localConfig.provider === 'openai'"
              href="https://platform.openai.com/api-keys"
              target="_blank"
              type="primary"
            >
              获取OpenAI API密钥
            </el-link>
            <el-link
              v-if="localConfig.provider === 'deepseek'"
              href="https://platform.deepseek.com/api_keys"
              target="_blank"
              type="primary"
            >
              获取DeepSeek API密钥
            </el-link>
          </div>
        </el-form-item>

        <el-form-item label="模型">
          <el-select v-model="localConfig.model" :disabled="!localConfig.enabled">
            <!-- DeepSeek 模型 -->
            <template v-if="localConfig.provider === 'deepseek'">
              <el-option label="DeepSeek Chat (推荐)" value="deepseek-chat" />
              <el-option label="DeepSeek Coder" value="deepseek-coder" />
            </template>

            <!-- OpenAI 模型 -->
            <template v-if="localConfig.provider === 'openai'">
              <el-option label="GPT-3.5 Turbo (推荐)" value="gpt-3.5-turbo" />
              <el-option label="GPT-4" value="gpt-4" />
              <el-option label="GPT-4 Turbo" value="gpt-4-turbo-preview" />
            </template>
          </el-select>
        </el-form-item>
      </el-form>
    </div>

    <!-- 本地AI设置 -->
    <div v-if="localConfig.provider === 'local'" class="config-section">
      <h3>本地AI设置</h3>
      <el-form :model="localConfig.localSettings" label-width="120px">
        <el-form-item label="置信度阈值">
          <el-slider
            v-model="localConfig.localSettings.confidenceThreshold"
            :min="30"
            :max="95"
            :step="5"
            show-stops
            show-input
            :disabled="!localConfig.enabled"
          />
          <div class="help-text">
            低于此置信度的建议会特别标注提醒
          </div>
        </el-form-item>

        <el-form-item label="自动应用建议">
          <el-switch
            v-model="localConfig.localSettings.autoApplyHighConfidence"
            :disabled="!localConfig.enabled"
          />
          <div class="help-text">
            自动应用高置信度(≥80%)的AI建议
          </div>
        </el-form-item>

        <el-form-item label="匹配敏感度">
          <el-select
            v-model="localConfig.localSettings.keywordSensitivity"
            :disabled="!localConfig.enabled"
          >
            <el-option label="低 - 严格匹配" value="low" />
            <el-option label="中 - 平衡匹配" value="medium" />
            <el-option label="高 - 宽松匹配" value="high" />
          </el-select>
          <div class="help-text">
            控制关键词匹配的严格程度
          </div>
        </el-form-item>
      </el-form>
    </div>

    <!-- AI功能开关 -->
    <div class="config-section">
      <h3>AI功能</h3>
      <div class="feature-list">
        <div class="feature-item">
          <div class="feature-info">
            <h4>智能分类 🎯</h4>
            <p>自动分析任务内容并推荐分类和优先级</p>
          </div>
          <el-switch
            v-model="localConfig.features.smartClassification"
            :disabled="!localConfig.enabled"
          />
        </div>

        <div class="feature-item">
          <div class="feature-info">
            <h4>任务分解 📋</h4>
            <p>将复杂任务智能分解为可执行的子任务</p>
            <el-tag v-if="localConfig.provider === 'local'" type="warning" size="small">
              需要外部AI
            </el-tag>
          </div>
          <el-switch
            v-model="localConfig.features.taskBreakdown"
            :disabled="!localConfig.enabled || localConfig.provider === 'local'"
          />
        </div>

        <div class="feature-item">
          <div class="feature-info">
            <h4>内容生成 ✍️</h4>
            <p>生成会议议程、邮件模板等内容</p>
            <el-tag v-if="localConfig.provider === 'local'" type="warning" size="small">
              需要外部AI
            </el-tag>
          </div>
          <el-switch
            v-model="localConfig.features.contentGeneration"
            :disabled="!localConfig.enabled || localConfig.provider === 'local'"
          />
        </div>

        <div class="feature-item">
          <div class="feature-info">
            <h4>AI助手 🤖</h4>
            <p>智能对话助手，提供个性化建议</p>
            <el-tag v-if="localConfig.provider === 'local'" type="warning" size="small">
              需要外部AI
            </el-tag>
          </div>
          <el-switch
            v-model="localConfig.features.chatAssistant"
            :disabled="!localConfig.enabled || localConfig.provider === 'local'"
          />
        </div>

        <div class="feature-item">
          <div class="feature-info">
            <h4>任务推荐 🎯</h4>
            <p>基于当前情况智能推荐适合的任务</p>
            <el-tag v-if="localConfig.provider === 'local'" type="warning" size="small">
              需要外部AI
            </el-tag>
          </div>
          <el-switch
            v-model="localConfig.features.taskRecommendation"
            :disabled="!localConfig.enabled || localConfig.provider === 'local'"
          />
        </div>

        <div class="feature-item">
          <div class="feature-info">
            <h4>智能洞察 🧠</h4>
            <p>分析工作模式，提供深度洞察和建议</p>
            <el-tag v-if="localConfig.provider === 'local'" type="warning" size="small">
              需要外部AI
            </el-tag>
          </div>
          <el-switch
            v-model="localConfig.features.insightAnalysis"
            :disabled="!localConfig.enabled || localConfig.provider === 'local'"
          />
        </div>
      </div>
    </div>

    <!-- 保存按钮 -->
    <div class="actions">
      <el-button @click="resetConfig">重置默认</el-button>
      <el-button type="primary" @click="saveConfig">保存设置</el-button>
    </div>
  </el-card>
</template>



<style scoped>
.ai-settings {
  max-width: 800px;
  margin: 0 auto;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 18px;
  font-weight: 600;
}

.status-alert {
  margin-bottom: 20px;
}

.config-section {
  margin-bottom: 30px;
}

.config-section h3 {
  margin-bottom: 15px;
  color: #303133;
  font-size: 16px;
}

.provider-option {
  margin-left: 8px;
}
.radio-option{
  margin-bottom: 10px;
}
.provider-option strong {
  display: block;
  margin-bottom: 4px;
}

.provider-option p {
  margin: 0;
  font-size: 12px;
  color: #666;
  line-height: 1.4;
}

.help-text {
  margin-top: 5px;
  font-size: 12px;
  color: #909399;
}

.feature-list {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.feature-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  margin-bottom: 10px;
  transition: border-color 0.3s;
}

.feature-item:hover {
  border-color: #c6e2ff;
}

.feature-info h4 {
  margin: 0 0 5px 0;
  color: #303133;
  font-size: 14px;
}

.feature-info p {
  margin: 0;
  color: #606266;
  font-size: 13px;
  line-height: 1.4;
}

.actions {
  text-align: right;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
  gap: 10px;
  display: flex;
  justify-content: flex-end;
}
</style>
