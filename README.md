# Lista de tareas con asistente local

Aplicación basada en [Todo-List](https://github.com/mukhlisakhusanboyeva/Todo-List), una lista de tareas hecha con Vue 3 y Composition API. Se añadió un asistente que consulta un modelo de lenguaje local mediante Ollama.

## Requisitos

- Node.js 20.19 o posterior y npm.
- Ollama instalado.
- El modelo `llama3.2:3b` descargado. En la VM usada para el desarrollo corresponde a la cuantización Q4_K_M.

## Descargar el modelo

```bash
ollama pull llama3.2:3b
```

## Ejecutar en desarrollo

Abre tres terminales desde la carpeta del proyecto.

1. Inicia Ollama o confirma que su servicio ya está activo:

   ```bash
   ollama serve
   ```

2. Inicia el puente local, que comunica la aplicación con Ollama:

   ```bash
   node ollama-proxy/proxy.mjs
   ```

3. Instala las dependencias e inicia Vue:

   ```bash
   npm install
   npm run dev
   ```

Abre la dirección local que muestra Vite, normalmente `http://localhost:5173/`.

## Integración con Ollama

El panel de asistencia está implementado en `src/App.vue`. La aplicación consulta los modelos disponibles mediante `fetch('/ollama/api/tags')` y envía los mensajes a `fetch('/ollama/api/chat')`. Vite reenvía las rutas `/ollama` al puente local en el puerto `11435`; el puente dirige las solicitudes a la API de Ollama en `http://127.0.0.1:11434`.

El asistente recibe como contexto las tareas y sus estados. La interfaz muestra un indicador mientras Ollama genera una respuesta y mensajes de error si el servicio o el modelo no están disponibles. El historial de chat se conserva durante la sesión del navegador y se puede limpiar.

## Cambios visuales y de uso

- Interfaz en español, adaptable a pantallas pequeñas.
- Categorías de trabajo y personales, filtros, edición y marcado de tareas completadas.
- Tareas guardadas en el almacenamiento local del navegador.
- Selector de modelos, sugerencias de consulta y modo oscuro con preferencia guardada.
- Estados de carga y error visibles en el panel del asistente.

## Dificultades y solución

Ollama escucha por defecto en localhost, y el navegador no podía consultar directamente su API desde el servidor Vite. Se añadió un puente local en `ollama-proxy/proxy.mjs` y una regla proxy en `vite.config.js`. Para producción, `deploy/nginx.conf` dirige las solicitudes del asistente al mismo puente.


## Compilar para producción

```bash
npm run build
```

Los archivos compilados se generan en `dist/`. No se incluyen `node_modules/` ni `dist/` en Git: las dependencias se restauran con `npm install` y la compilación se genera con `npm run build`.
