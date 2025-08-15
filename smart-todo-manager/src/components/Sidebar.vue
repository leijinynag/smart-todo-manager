<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { House, List, DataAnalysis, Timer, Setting, TrendCharts } from '@element-plus/icons-vue'

const route = useRoute()
const activeMenu = ref(route.path)

// 监听路由变化，更新激活菜单
watch(() => route.path, (newPath) => {
  activeMenu.value = newPath
}, { immediate: true })

</script>
<template>
  <el-aside width="240px" class="sidebar">
    <div class="logo-section">
      <h2>智能待办</h2>
    </div>

    <el-menu
      :default-active="activeMenu"
      router
      class="sidebar-menu"
    >
      <el-menu-item index="/">
        <el-icon><House /></el-icon>
        <span>仪表板</span>
      </el-menu-item>

      <el-menu-item index="/tasks">
        <el-icon><List /></el-icon>
        <span>任务管理</span>
      </el-menu-item>

      <el-menu-item index="/analytics">
        <el-icon><DataAnalysis /></el-icon>
        <span>数据分析</span>
      </el-menu-item>

      <el-menu-item index="/pomodoro">
        <el-icon><Timer /></el-icon>
        <span>番茄钟</span>
      </el-menu-item>

      <el-menu-item index="/ai-insights">
        <el-icon><TrendCharts /></el-icon>
        <span>AI洞察</span>
      </el-menu-item>

      <el-menu-item index="/ai-settings">
        <el-icon><Setting /></el-icon>
        <span>AI设置</span>
      </el-menu-item>
    </el-menu>
  </el-aside>
</template>



<style scoped>
/* 侧边栏样式 */
.sidebar {
  background: linear-gradient(180deg, #304156 0%, #263445 100%);
  box-shadow: 2px 0 6px rgba(0, 0, 0, 0.1);
}

.logo-section {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.2);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.logo-section h2 {
  color: #ffffff;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 1px;
}

.sidebar-menu {
  border: none;
  background: transparent;
}

.sidebar-menu .el-menu-item {
  color: #bfcbd9;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  height: 56px;
  line-height: 56px;
  font-size: 14px;
}

.sidebar-menu .el-menu-item:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
}

.sidebar-menu .el-menu-item.is-active {
  background: linear-gradient(90deg, #409eff 0%, #66b1ff 100%);
  color: #ffffff;
  position: relative;
}

.sidebar-menu .el-menu-item.is-active::after {
  content: '';
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: #ffffff;
}

.sidebar-menu .el-icon {
  margin-right: 8px;
  font-size: 16px;
}
</style>
