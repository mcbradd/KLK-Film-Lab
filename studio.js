import * as T from './vendor/three.js'

// A small, generated latitude-longitude studio. Fixed softboxes produce
// consistent reflections while orbiting. No photography or remote HDRI.
function lightRoom(renderer) {
  const w=256, h=128, data=new Float32Array(w*h*4)
  const lamps=[
    [-1.4, .83, .76, .12, [6,7,10]], [.66,.5,.13,.72,[7,4,2]],
    [2.4,-.13,.2,.51,[1,2,5]], [-2.2,.05,.16,.68,[4,2,1]],
    [.04,1.12,1,.26,[4,5,7]], [1.64,-.45,.85,.06,[3,2,2]],
    [-.36,-.61,.46,.04,[2,2,3]]
  ]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const lon=(x/w-.5)*Math.PI*2, lat=(y/h-.5)*Math.PI
    const offset=4*(x+y*w)
    data.set([.054,.065,.09,1],offset)
    for(const [a,b,sw,sh,color] of lamps){
      const strength=Math.exp(-(((lon-a)/sw)**6+((lat-b)/sh)**6))
      for(let i=0;i<3;i++)data[offset+i]+=strength*color[i]
    }
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  map.mapping=T.EquirectangularReflectionMapping
  map.needsUpdate=true
  const pmrem=new T.PMREMGenerator(renderer)
  const room=pmrem.fromEquirectangular(map)
  pmrem.dispose()
  map.dispose()
  return room
}
export function createStudio(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,1,.05,120)
  const room=lightRoom(renderer)
  scene.environment=room.texture
  scene.environmentIntensity=.66
  scene.add(new T.HemisphereLight(0xdce8ff,0x795568,1.05))
  for(const [color,intensity,x,y,z] of [[0xfff1df,2.4,-3,5,4],[0x98cfff,2.6,5,3,-3],[0xffb07b,1,-2,0,-3]]){
    const l=new T.DirectionalLight(color,intensity)
    l.position.set(x,y,z)
    scene.add(l)
  }
  let current,root
  function resize(){
    const w=Math.max(1,canvas.clientWidth), h=Math.max(1,canvas.clientHeight)
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2400000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
  }
  function dispose(){
    if(!current)return
    current.dispose?.()
    const resources=new Set()
    root.traverse(item=>{
      if(item.geometry)resources.add(item.geometry)
      if(item.material)for(const mat of [].concat(item.material)){
        resources.add(mat)
        for(const v of Object.values(mat))if(v?.isTexture)resources.add(v)
      }
    })
    for(const item of resources)item.dispose()
    scene.remove(root)
    renderer.renderLists.dispose()
  }
  function set(create,id){
    dispose()
    root=new T.Group()
    scene.add(root)
    current=create({root,id,camera,renderer})
    return current
  }
  function draw(state){
    if(!current)return
    const {yaw,pitch}=state
    const dist=Math.max(current.width/camera.aspect,current.height)*.5/Math.tan(16*Math.PI/180)
    camera.fov=32
    camera.zoom=state.zoom??1
    camera.position.setFromSphericalCoords(dist,Math.PI/2-pitch,yaw)
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    const observation=current.update({...state,camera})
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    return observation
  }
  resize()
  return {set,draw,resize,renderer}
}
