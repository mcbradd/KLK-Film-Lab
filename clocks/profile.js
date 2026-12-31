async function profile(config) {
  await klk.ready
  const gl = document.querySelector('#film').getContext('webgl2')
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const out = {
    renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
    viewport: [gl.drawingBufferWidth,gl.drawingBufferHeight],
    dpr: devicePixelRatio,
    ext: !!ext, groups: [],
    spec: config, timeOriginMS: performance.timeOrigin
  }
  if (!ext) return out
  const elapsed = ext.TIME_ELAPSED_EXT
  out.counterBits = gl.getQuery(elapsed,ext.QUERY_COUNTER_BITS_EXT)
  if (!out.counterBits || gl.getError() !== gl.NO_ERROR) return out
  const next = () => new Promise(resolve => requestAnimationFrame(resolve))
  const pose = (s,options) => {
    if (s.playing || s.turn || s.loopWind || s.frame !== options.frame ||
        s.fit !== options.fit || s.yaw !== options.yaw || s.pitch !== options.pitch ||
        s.effects !== options.effects || s.zoom !== 1 || !s.wind || s.portrait ||
        s.width !== 1920 || s.height !== 1080) throw Error('Unexpected held state')
    return [s.camera.position,s.camera.quaternion,s.camera.fov,s.camera.target]
  }
  if (config.prewarm > 0) {
    out.prewarmStartMS=performance.now()
    for(let i=0;i<config.prewarm;i++){
      await next()
      const point=config.poses[i%config.poses.length]
      klk.sample(point.frame,{...point,effects:i%2===0,look:'auto',portrait:false,wind:true,performance:true,
        scarf:1,pleats:1,hair:1,zoom:1})
    }
    out.prewarmEndMS=performance.now()
  }
  for (const point of config.poses) {
    const base = {look:'auto',portrait:false,wind:true,performance:true,scarf:1,pleats:1,hair:1,
      zoom:1,...point}
    const group = {point,rows:[],camera:null,disjointEvents:0,warmup:config.warmup,warmStartMS:performance.now()}
    out.groups.push(group)
    const pending = new Map()
    const check = (state,options) => {
      const view = pose(state,options)
      if (!group.camera) group.camera = view
      return JSON.stringify(view) === JSON.stringify(group.camera)
    }
    for (let i=0;i<config.warmup;i++) {
      await next()
      const options = {...base,effects:i%2===0}
      if (!check(klk.sample(point.frame,options),options)) throw Error('Warm-up camera changed')
    }
    await next()
    group.warmFinishMS=performance.now()
    if (gl.getError() !== gl.NO_ERROR) throw Error('GL error after warm-up')
    gl.getParameter(ext.GPU_DISJOINT_EXT)
    const order = Array.from({length:config.blocks},(_,i)=>i%2 ?
      [false,true,true,false] : [true,false,false,true]).flat()
    const drain = () => {
      if (gl.isContextLost()) throw Error('WebGL context lost')
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT)
      if (disjoint) {
        group.disjointEvents++
        for (const [q,row] of pending) {
          row.status='disjoint'
          gl.deleteQuery(q)
        }
        pending.clear()
        return
      }
      for (const [q,row] of pending) {
        if (!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)) continue
        const ns = gl.getQueryParameter(q,gl.QUERY_RESULT)
        const err = gl.getError()
        row.status = err===gl.NO_ERROR && Number.isSafeInteger(ns) && ns>0 && ns<1e9 ?
          'valid' : 'invalid'
        row.ns = Number.isFinite(ns) ? ns : null
        row.error = err
        row.waitMS = performance.now()-row.issuedMS
        gl.deleteQuery(q)
        pending.delete(q)
      }
    }
    for (const [index,effects] of order.entries()) {
      await next()
      drain()
      const options = {...base,effects}
      const row = {index,effects,status:'pending',issuedMS:performance.now()}
      group.rows.push(row)
      const q = gl.createQuery()
      if (!q || gl.getQuery(elapsed,gl.CURRENT_QUERY)) {
        row.status='invalid'
        row.reason='query unavailable or active'
        if (q) gl.deleteQuery(q)
        continue
      }
      gl.beginQuery(elapsed,q)
      let state
      const start=performance.now()
      try {
        state=klk.sample(point.frame,options)
      } finally {
        row.cpuMS=performance.now()-start
        gl.endQuery(elapsed)
      }
      gl.flush()
      row.draws=state.render.draws
      row.triangles=state.render.triangles
      row.error=gl.getError()
      if (row.error!==gl.NO_ERROR || !check(state,options)) {
        row.status='invalid'
        row.reason='GL error or camera mismatch'
        gl.deleteQuery(q)
        continue
      }
      pending.set(q,row)
    }
    const deadline=performance.now()+config.timeoutMS
    while (pending.size && performance.now()<deadline) {
      await next()
      drain()
    }
    for (const [q,row] of pending) {
      row.status='pending'
      row.reason='query not ready at deadline'
      gl.deleteQuery(q)
    }
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      group.disjointEvents++
      for (const row of group.rows) if (row.status==='valid') row.status='disjoint'
    }
  }
  return out
}
