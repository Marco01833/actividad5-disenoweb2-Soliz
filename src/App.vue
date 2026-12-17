<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'

const todos = ref([])
const name = ref('')
// Guarda el tema elegido en este navegador.
const darkMode = ref(localStorage.getItem('darkMode') === 'true')
const inputContent = ref('')
const inputCategory = ref('')
const filter = ref('all')
const prompt = ref('')
const messages = ref([])
const models = ref([])
const selectedModel = ref('llama3.2:3b')
const loading = ref(false)
const modelError = ref('')
const chatError = ref('')
const messageList = ref(null)

const pendingCount = computed(() => todos.value.filter(todo => !todo.done).length)
// Muestra todas las tareas o filtra por estado.
const filteredTodos = computed(() => {
  const sorted = [...todos.value].sort((a, b) => a.createdAt - b.createdAt)
  if (filter.value === 'pending') return sorted.filter(todo => !todo.done)
  if (filter.value === 'done') return sorted.filter(todo => todo.done)
  return sorted
})
const api = (path) => `/ollama${path}`

watch(name, value => localStorage.setItem('name', value))
watch(darkMode, value => {
  localStorage.setItem('darkMode', String(value))
  document.documentElement.dataset.theme = value ? 'dark' : 'light'
})
watch(todos, value => localStorage.setItem('todos', JSON.stringify(value)), { deep: true })
watch(messages, value => sessionStorage.setItem('assistant-messages', JSON.stringify(value)), { deep: true })

function addTodo() {
  const content = inputContent.value.trim()
  if (!content || !inputCategory.value) return
  todos.value.push({
    id: crypto.randomUUID(),
    content,
    category: inputCategory.value,
    done: false,
    createdAt: Date.now(),
  })
  inputContent.value = ''
  inputCategory.value = ''
}

function removeTodo(todo) {
  todos.value = todos.value.filter(item => item.id !== todo.id)
}

async function loadModels() {
  try {
    const response = await fetch(api('/api/tags'))
    if (!response.ok) throw new Error('No se pudo consultar Ollama.')
    const data = await response.json()
    models.value = data.models ?? []
    if (models.value.length && !models.value.some(model => model.name === selectedModel.value)) {
      selectedModel.value = models.value[0].name
    }
    modelError.value = models.value.length ? '' : 'No hay modelos descargados en Ollama.'
  } catch {
    modelError.value = 'No se pudo conectar con Ollama. Comprueba que esté activo en la VM.'
  }
}

// Envía la consulta junto con las tareas para dar contexto al asistente.
async function sendMessage() {
  const content = prompt.value.trim()
  if (!content || loading.value) return
  chatError.value = ''
  messages.value.push({ role: 'user', content })
  prompt.value = ''
  loading.value = true
  await scrollMessages()

  const taskContext = todos.value.length
    ? todos.value.map(todo => `- [${todo.done ? 'hecha' : 'pendiente'}] ${todo.content} (${todo.category === 'business' ? 'trabajo' : 'personal'})`).join('\n')
    : 'Todavía no hay tareas.'
  const conversation = [
    { role: 'system', content: `Eres un asistente breve y amable integrado en una lista de tareas. Responde en español. Ayuda a organizar, priorizar y dividir tareas. Estas son las tareas actuales:\n${taskContext}` },
    ...messages.value.slice(-12).map(({ role, content: text }) => ({ role, content: text })),
  ]

  try {
    const response = await fetch(api('/api/chat'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: selectedModel.value, messages: conversation, stream: false }),
    })
    if (!response.ok) {
      const detail = await response.text()
      throw new Error(detail.includes('not found') ? 'Ese modelo no está disponible. Elige otro modelo instalado.' : 'Ollama no pudo responder. Revisa el modelo y vuelve a intentarlo.')
    }
    const data = await response.json()
    messages.value.push({ role: 'assistant', content: data.message?.content?.trim() || 'No recibí una respuesta del modelo.' })
  } catch (error) {
    chatError.value = error instanceof TypeError
      ? 'No se pudo conectar con Ollama. Comprueba que esté activo en la VM.'
      : error.message
    messages.value.pop()
    prompt.value = content
  } finally {
    loading.value = false
    await scrollMessages()
  }
}

function clearChat() {
  messages.value = []
  chatError.value = ''
}

async function scrollMessages() {
  await nextTick()
  if (messageList.value) messageList.value.scrollTop = messageList.value.scrollHeight
}

onMounted(() => {
  document.documentElement.dataset.theme = darkMode.value ? 'dark' : 'light'
  name.value = localStorage.getItem('name') || ''
  try {
    const savedTodos = JSON.parse(localStorage.getItem('todos') || '[]')
    todos.value = Array.isArray(savedTodos) ? savedTodos.map(todo => ({
      ...todo, id: todo.id || crypto.randomUUID(), category: todo.category || 'personal', done: Boolean(todo.done),
    })) : []
  } catch { todos.value = [] }
  try { messages.value = JSON.parse(sessionStorage.getItem('assistant-messages') || '[]') }
  catch { messages.value = [] }
  loadModels()
})
</script>

<template>
  <main class="page-shell">
    <!-- Bienvenida, nombre y control del tema. -->
    <section id="inicio" class="welcome">
      <button class="theme-toggle" type="button" @click="darkMode = !darkMode">{{ darkMode ? 'Modo claro' : 'Modo oscuro' }}</button>
      <p class="eyebrow">TU ESPACIO PARA AVANZAR</p>
      <h1>Hola<span v-if="name">, {{ name }}</span><span v-else>, ¿cómo te llamas?</span></h1>
      <input v-model="name" class="name-input" aria-label="Tu nombre" placeholder="Escribe tu nombre" maxlength="90">
      <p class="welcome-subtitle">Un paso a la vez. Hoy tienes <strong>{{ pendingCount }} {{ pendingCount === 1 ? 'tarea pendiente' : 'tareas pendientes' }}</strong>.</p>
    </section>

    <div class="workspace">
      <!-- Lista, filtros y formulario de tareas. -->
      <section class="tasks-panel panel" aria-labelledby="tasks-title">
        <div class="section-heading">
          <div>
            <p class="eyebrow">ORGANIZA TU DÍA</p>
            <h2 id="tasks-title">Mis tareas <span class="count-pill">{{ todos.length }}</span></h2>
          </div>
          <div class="filter-tabs" aria-label="Filtrar tareas">
            <button :class="{ active: filter === 'all' }" @click="filter = 'all'">Todas</button>
            <button :class="{ active: filter === 'pending' }" @click="filter = 'pending'">Pendientes</button>
            <button :class="{ active: filter === 'done' }" @click="filter = 'done'">Hechas</button>
          </div>
        </div>

        <form class="new-task" @submit.prevent="addTodo">
          <label class="sr-only" for="task-content">Nueva tarea</label>
          <input id="task-content" v-model="inputContent" placeholder="¿Qué necesitas hacer?" maxlength="180" required>
          <div class="task-form-bottom">
            <div class="category-choices" role="group" aria-label="Categoría">
              <button type="button" class="category-choice work" :class="{ selected: inputCategory === 'business' }" @click="inputCategory = 'business'">Trabajo</button>
              <button type="button" class="category-choice personal" :class="{ selected: inputCategory === 'personal' }" @click="inputCategory = 'personal'">Personal</button>
            </div>
            <button class="add-button" type="submit" :disabled="!inputContent.trim() || !inputCategory">Añadir tarea</button>
          </div>
        </form>

        <div v-if="filteredTodos.length" class="task-list">
          <article v-for="todo in filteredTodos" :key="todo.id" class="task-row" :class="{ completed: todo.done }">
            <button class="check-button" :class="{ checked: todo.done }" :aria-label="todo.done ? 'Marcar pendiente' : 'Marcar como hecha'" @click="todo.done = !todo.done">{{ todo.done ? '✓' : '' }}</button>
            <span class="task-category" :class="todo.category">{{ todo.category === 'business' ? 'Trabajo' : 'Personal' }}</span>
            <input v-model="todo.content" class="task-text" :aria-label="`Editar ${todo.content}`" maxlength="180">
            <button class="delete-button" :aria-label="`Eliminar ${todo.content}`" @click="removeTodo(todo)">×</button>
          </article>
        </div>
        <div v-else class="empty-state">
          
          <p>{{ filter === 'all' ? 'Tu lista empieza aquí.' : 'No hay tareas en esta vista.' }}</p>
          <span>{{ filter === 'all' ? 'Añade una tarea y empieza a avanzar.' : 'Prueba otro filtro o añade una tarea nueva.' }}</span>
        </div>
        <p class="storage-note"><span>↗</span> Tus tareas se guardan en este navegador.</p>
      </section>

      <!-- Panel de chat conectado con Ollama. -->
      <aside class="assistant-panel panel" aria-labelledby="assistant-title">
        <div class="assistant-heading">
          <div class="assistant-title-wrap"><p class="eyebrow">OLLAMA · IA LOCAL</p><h2 id="assistant-title">Un poco de ayuda</h2></div>
          <button v-if="messages.length" class="clear-button" @click="clearChat">Limpiar</button>
        </div>
        <p class="assistant-intro">Pide ideas para priorizar o dividir tus tareas. Tu consulta se procesa en esta máquina.</p>

        <label class="model-label" for="model-select">MODELO</label>
        <select id="model-select" v-model="selectedModel" :disabled="!models.length">
          <option v-for="model in models" :key="model.name" :value="model.name">{{ model.name }}</option>
          <option v-if="!models.length" value="llama3.2:3b">llama3.2:3b</option>
        </select>
        <p v-if="modelError" class="connection-note" role="status"><span class="status-dot offline"></span>{{ modelError }}</p>

        <div ref="messageList" class="chat-history" aria-live="polite" aria-label="Conversación con el asistente">
          <div v-if="!messages.length" class="chat-empty">
            <span class="suggestion-label">PARA EMPEZAR</span>
            <button class="suggestion" @click="prompt = 'Ayúdame a priorizar mis tareas pendientes'; sendMessage()">¿Qué debería hacer primero? <span>↗</span></button>
            <button class="suggestion" @click="prompt = 'Ayúdame a dividir mi tarea pendiente más importante en pasos pequeños'; sendMessage()">Ayúdame a dividir una tarea <span>↗</span></button>
            <p>El asistente tomará en cuenta las tareas de tu lista.</p>
          </div>
          <div v-for="(message, index) in messages" :key="`${message.role}-${index}`" class="message" :class="message.role">
            <span class="message-author">{{ message.role === 'user' ? 'TÚ' : 'ASISTENTE' }}</span>
            <p>{{ message.content }}</p>
          </div>
          <div v-if="loading" class="message assistant typing"><span class="message-author">ASISTENTE</span><p><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span><span class="sr-only">Escribiendo…</span></p></div>
        </div>
        <p v-if="chatError" class="chat-error" role="alert">{{ chatError }}</p>
        <form class="chat-composer" @submit.prevent="sendMessage">
          <label class="sr-only" for="assistant-prompt">Escribe tu consulta</label>
          <textarea id="assistant-prompt" v-model="prompt" placeholder="Escribe una consulta…" rows="2" maxlength="1200" :disabled="loading" @keydown.enter.exact.prevent="sendMessage"></textarea>
          <button type="submit" aria-label="Enviar mensaje" :disabled="loading || !prompt.trim()">↑</button>
        </form>
        <p class="enter-hint">ENTER PARA ENVIAR <span>·</span> SHIFT + ENTER PARA NUEVA LÍNEA</p>
      </aside>
    </div>
  </main>
</template>
