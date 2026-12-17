import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@fontsource/chakra-petch/latin-400.css'
import '@fontsource/chakra-petch/latin-500.css'
import '@fontsource/chakra-petch/latin-600.css'
import '@fontsource/chakra-petch/latin-700.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-600.css'
import './main.css'
import App from './App.vue'
import { createAppRouter } from './router'
import { useProgressStore } from './stores/progress'

const app = createApp(App)
app.use(createPinia())
// Progress loads before routing so the first screen can depend on it.
await useProgressStore().load()
app.use(createAppRouter())
app.mount('#app')
