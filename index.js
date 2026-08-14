// DSHicon — mounted Host half.
//
// This is the mountable form of the DSHicon state machine, following the
// tutorial's plugin-module convention: the module named-exports an `apply`
// function, and Cordis calls it with the plugin context (`ctx`).
//
// It observes agent/tool lifecycle events process-wide (this host row's ctx is
// untagged, so the scoped agent events reach it) and serves the resulting
// status JSON to the browser Client half over a webServer route:
//
//   GET /dshicon/status  →  { phase, tool, error, justFinished }
//
// The dynamic (cordis_define) variant lives in src/host.js and speaks the
// package-private `harness.handle('dshicon/status')` RPC instead; if `harness`
// happens to be available here (e.g. when the same code is mounted through the
// dynamic runner), the same handler is registered there too.
//
// Only leaf scalars are retained; no live DSH objects are stored.

export function apply(ctx) {
  const running = new Set()   // agent ids currently in 'running' status
  const activeTools = {}      // tool name -> in-flight execution count
  let lastTool = null         // most recent tool name (string | null)
  let lastError = null        // last error message (string | null), sticky until new activity
  let justFinished = false    // set when the running set drains to empty; consumed on read

  function agentIdOf(payload) {
    const agent = payload && payload.agent
    return agent && typeof agent.id === 'string' ? agent.id : null
  }

  function onDrained() {
    justFinished = true
    // Safety valve: if every agent is idle, no tool can still be in flight.
    for (const k of Object.keys(activeTools)) delete activeTools[k]
    lastTool = null
  }

  ctx.on('agent/status', (payload) => {
    if (!payload) return
    const id = agentIdOf(payload)
    const wasBusy = running.size > 0
    if (payload.status === 'running') {
      if (id) running.add(id)
      lastError = null
    } else {
      if (id) running.delete(id)
      if (wasBusy && running.size === 0) onDrained()
    }
  })

  ctx.on('agent/disposed', (payload) => {
    const id = agentIdOf(payload)
    if (!id) return
    const wasBusy = running.size > 0
    running.delete(id)
    if (wasBusy && running.size === 0) onDrained()
  })

  // Waterfall wrapper: observe only, must faithfully chain next().
  ctx.on('tools/execute', (exec, next) => {
    const name = exec && typeof exec.name === 'string' ? exec.name : 'tool'
    activeTools[name] = (activeTools[name] || 0) + 1
    lastTool = name
    lastError = null
    return next()
  })

  ctx.on('tools/result', (exec) => {
    const name = exec && typeof exec.name === 'string' ? exec.name : null
    if (name && activeTools[name] !== undefined) {
      activeTools[name] = Math.max(0, activeTools[name] - 1)
      if (activeTools[name] === 0) delete activeTools[name]
    }
  })

  ctx.on('agent/error', (payload) => {
    const err = payload && payload.error
    if (err === undefined || err === null) return
    const message = err && typeof err.message === 'string' ? err.message : String(err)
    lastError = String(message).slice(0, 200)
  })

  function snapshot() {
    const active = Object.keys(activeTools).filter((k) => activeTools[k] > 0)
    let phase = 'idle'
    if (lastError) phase = 'error'
    else if (active.length > 0) phase = 'tooling'
    else if (running.size > 0) phase = 'thinking'
    const out = {
      phase,
      tool: active.length > 0 ? lastTool : null,
      error: lastError,
      justFinished,
    }
    justFinished = false
    return out
  }

  const webServer = ctx.get('webServer')
  if (webServer !== undefined) {
    ctx.effect(() => webServer.register({
      kind: 'prefix',
      path: '/dshicon',
      handler: (req, res) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.writeHead(405)
          res.end()
          return
        }
        const pathname = new URL(req.url ?? '/', 'http://x').pathname
        if (pathname !== '/dshicon/status') {
          res.writeHead(404)
          res.end()
          return
        }
        const body = JSON.stringify(snapshot())
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        })
        res.end(req.method === 'HEAD' ? undefined : body)
      },
    }), 'dshicon: status route')
  }

  // Dual-use path: when this code runs inside the dynamic runner the `harness`
  // builtin is present and the Client half can call host.call('dshicon/status').
  if (typeof harness !== 'undefined') {
    ctx.effect(() => harness.handle('dshicon/status', async () => snapshot()), 'dshicon: rpc')
  }
}
