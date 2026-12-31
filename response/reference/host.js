;(()=>{
  const clock=()=>performance.timeOrigin+performance.now()
  const log={frames:[],callbacks:[],key:null,readyMS:0}
  window.workerTrial=log
  let worker,cover,preview,sequence=0,pending=0,latest=null,waiting=false
  let width=0,height=0
  function state(){
    const pose={...O,frame:Math.max(0,Math.min(Yt,O.frame)),windFrame:O.loopWind?Yt-Math.abs(Yt-O.phase):null}
    return pose
  }
  function hide(){
    if(cover){cover.remove();cover=null}
  }
  function send(phase){
    const pose=state()
    const data={type:'draw',id:++sequence,pose,phase,width,height}
    if(pending){
      latest=data
      return
    }
    pending=data.id
    worker.postMessage(data)
  }
  function play(){
    waiting=true
    log.playMS=clock()
    log.playFrame=O.frame
    if(cover&&preview){
      cover.getContext('2d').drawImage(preview,0,0)
      preview.close()
      preview=null
      log.previewMS=clock()
    }
    send('play')
    requestAnimationFrame(()=>{
      log.firstRAF=clock()
      log.playLabel=fe('play').getAttribute('aria-label')
      requestAnimationFrame(()=>{log.hudMS=clock()})
    })
  }
  function resize(){
    width=Math.max(16,Math.min(3200,Math.round(zt.clientWidth*Math.min(devicePixelRatio||1,2)/16)*16))
    height=width*9/16
    if(qn)send('resize')
  }
  function compose(){
    if(!qn||Ec)return
    Ew(O.frame)
    if(!waiting)send('playback')
    $a=false
    jt()
  }
  function message(data){
    if(data.type==='error')throw Error(data.message+' '+data.stack)
    if(data.type==='signal'){
      log.signalMS=clock()
      console.debug('offscreen09-first-draw')
    }
    if(data.type==='restored'&&!waiting)hide()
    if(data.type==='draw'){
      log.frames.push(data)
      if(data.id){
        if(data.id!==pending)throw Error('Unexpected sequence')
        pending=0
        if(data.phase==='play'&&waiting&&O.playing){
          log.ackMS=clock()
          log.firstFrame=data.frame
          waiting=false
          hide()
          si=performance.now()
          jt()
          vm()
        }else if(!waiting)hide()
        if(latest){
          const value=latest
          latest=null
          pending=value.id
          worker.postMessage(value)
        }
      }
    }
  }
  async function launch(){
    const assets=Aw()
    Tw(assets)
    if(assets.previous)Us=URL.createObjectURL(new Blob([assets.previous],{type:'video/mp4'}))
    if(assets.sound){
      vd=URL.createObjectURL(new Blob([assets.sound],{type:'audio/wav'}))
      sn=new Audio(vd)
      sn.preload='auto'
    }
    if(assets.framing)mx=JSON.parse(new TextDecoder().decode(assets.framing)).source
    resize()
    const canvas=zt.transferControlToOffscreen()
    Ow()
    window.addEventListener('keydown',e=>{
      if(e.key===' '&&!log.key)log.key={trusted:e.isTrusted,issued:performance.timeOrigin+e.timeStamp,handled:clock()}
    },{capture:true})
    const url=URL.createObjectURL(new Blob([WORKER_SOURCE],{type:'text/javascript'}))
    worker=new Worker(url)
    const workerAssets={}
    for(const name of ['film','motion','wings','framing','blade','mount','rest'])workerAssets[name]=assets[name]
    await new Promise((resolve,reject)=>{
      worker.onerror=event=>reject(Error(event.message))
      worker.onmessage=event=>{
        const data=event.data
        if(data.type==='ready'){
          preview=data.preview
          cover=document.createElement('canvas')
          cover.width=width
          cover.height=height
          const box=zt.getBoundingClientRect()
          Object.assign(cover.style,{position:'absolute',pointerEvents:'none',zIndex:'0',
            left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'})
          cover.setAttribute('aria-hidden','true')
          cover.getContext('2d').drawImage(data.bitmap,0,0)
          data.bitmap.close()
          zt.after(cover)
          URL.revokeObjectURL(url)
          resolve()
          return
        }
        try{message(data)}catch(e){reject(e);Mm(e)}
      }
      worker.postMessage({type:'init',canvas,width,height,assets:workerAssets,pose:state()},[canvas])
    })
    qn=true
    um(1)
    jt()
    gm.hidden=false
    fe('loader').hidden=true
    Mi.setAttribute('aria-busy','false')
    log.readyMS=performance.now()
    window.dispatchEvent(new Event('klk-ready'))
    return wd()
  }
  function pause(){
    waiting=false
    worker?.postMessage({type:'stop'})
    if(!O.playing)hide()
  }
  function tick(s){
    if(waiting)return true
    if(O.playing)log.callbacks.push([s,O.frame,clock()])
    return false
  }
  window.bridge={launch,play,pause,compose,resize,tick,waiting:()=>waiting}
})();
