<template>
  <div class="ai-settings-page">
    <div class="page-header">
      <h1>AI设置</h1>
      <p>配置智能功能，提升任务管理效率</p>
    </div>
    
    <AISettings />
  </div>
</template>

<script setup lang="ts">
import AISettings from '../components/AISettings.vue'
</script>

<style scoped>
.ai-settings-page {
  padding: 20px;
  min-height: 100vh;
  background: #f5f7fa;
}

.page-header {
  text-align: center;
  margin-bottom: 30px;
}

.page-header h1 {
  font-size: 28px;
  color: #303133;
  margin-bottom: 10px;
}

.page-header p {
  color: #606266;
  font-size: 16px;
}
</style>
