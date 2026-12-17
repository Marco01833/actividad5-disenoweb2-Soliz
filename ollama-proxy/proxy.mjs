import http from 'node:http'

// ollama solo escucha en localhost este puente permite usarlo desde la web
const ollama = 'http://127.0.0.1:11434'
// limita las rutas disponibles a las que necesita el asistente
const allowedPaths = new Set(['/api/tags', '/api/chat'])
const server = http.createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname
  // rechaza rutas o métodos que el puente no utiliza
  if (!allowedPaths.has(path) || !['GET', 'POST'].includes(request.method)) {
    response.writeHead(404, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ error: 'Not found' }))
    return
  }
  try {
    // reenvía el cuerpo de la consulta cuando se usa POST
    const body = request.method === 'POST' ? await readBody(request) : undefined
    const upstream = await fetch(`${ollama}${path}`, {
      method: request.method,
      headers: body === undefined ? undefined : { 'Content-Type': request.headers['content-type'] || 'application/json' },
      body,
      signal: AbortSignal.timeout(300_000), // Permite esperar a que el modelo genere la respuesta
    })
    response.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store' })
    response.end(Buffer.from(await upstream.arrayBuffer()))
  } catch (error) {
    // informa a Nginx cuando ollama no responde
    response.writeHead(502, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ error: 'Ollama no está disponible', detail: error.message }))
  }
})

function readBody(request) {
  // junta los fragmentos recibidos en una sola solicitud
  return new Promise((resolve, reject) => {
    const chunks = []
    request.on('data', chunk => chunks.push(chunk))
    request.on('end', () => resolve(Buffer.concat(chunks)))
    request.on('error', reject)
  })
}

// escucha en el puerto que Nginx usa para llegar al puente
server.listen(11435, '0.0.0.0', () => console.log('Ollama bridge listening on :11435'))
