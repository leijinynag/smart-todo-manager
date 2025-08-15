
import { createApp } from 'vue'
import { createPinia } from 'pinia'
//引入element-plus
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import App from './App.vue'
import router from './router'
import { initializeDatabase } from './utils/database'
import { useTaskStore } from './stores/taskStore'

const app = createApp(App)

//注册ElementPlus
app.use(ElementPlus)
//注册所有图标
for(const [key,component] of Object.entries(ElementPlusIconsVue)){
  app.component(key,component)
}

const pinia = createPinia()
app.use(pinia)
app.use(router)

// 初始化应用
const initializeApp = async () => {
  try {
    console.log('正在初始化应用...')

    // 初始化数据库
    const dbInitialized = await initializeDatabase()
    if (dbInitialized) {
      console.log('数据库初始化成功')
      
      // 挂载应用
      app.mount('#app')
      console.log('应用已挂载')
      
      // 在应用挂载后加载任务数据
      const taskStore = useTaskStore()
      await taskStore.loadTasks()
      console.log('任务数据加载完成')
      
    } else {
      console.warn('数据库初始化失败，但应用将继续运行')
      app.mount('#app')
    }

  } catch (error) {
    console.error('应用初始化失败:', error)
    // 即使数据库初始化失败，也要挂载应用
    app.mount('#app')
  }
}

// 启动应用
initializeApp()
