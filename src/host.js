// DSHicon — Host half: a global task-status state machine fed by DSH events.
// Exposed to the Client through the Package-private RPC method `dshicon/status`.
// Only leaf scalars are retained; no live DSH objects are stored.

return {
  apply(ctx) {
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

    harness.handle('dshicon/status', async () => {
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
    })
  },
}
