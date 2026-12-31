let maskScene, meshCopies, maskTarget
window.probe=()=>{
  if(!maskScene){
    maskScene=new s.Scene()
    maskTarget=new s.WebGLRenderTarget(960,540)
    meshCopies=[]
    const mat=color=>new s.MeshBasicMaterial({color,side:s.DoubleSide,toneMapped:false})
    const black=mat(0),red=mat(0xff0000),green=mat(0x00ff00),blue=mat(0x0000ff)
    green.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 neutral;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nneutral=position;')
      shader.fragmentShader='varying vec3 neutral;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>','#include <color_fragment>\nif(neutral.y<1.43||neutral.y>1.60||neutral.z<0.0||abs(neutral.x+.008)>.09)diffuseColor.rgb=vec3(0.);')
    }
    const blade=new Set()
    ie.scene.traverse(o=>{if(o.isMesh)blade.add(o)})
    t.traverse(o=>{
      if(!o.isSkinnedMesh&&!blade.has(o))return
      const copy=o.clone(false)
      copy.material=blade.has(o)?blue:o.name==='Shared_|_Gaze'?red:o.name==='Shared_|_Tripo_portrait'?green:black
      copy.matrixAutoUpdate=false
      copy.frustumCulled=false
      copy.castShadow=false
      copy.receiveShadow=false
      maskScene.add(copy)
      meshCopies.push([o,copy])
    })
  }
  for(const [o,copy] of meshCopies){
    copy.matrix.copy(o.matrixWorld)
    copy.visible=true
    for(let k=o;k;k=k.parent)copy.visible=copy.visible&&k.visible
  }
  const pixels=new Uint8Array(960*540*4)
  e.setRenderTarget(maskTarget)
  e.render(maskScene,n)
  e.readRenderTargetPixels(maskTarget,0,0,960,540,pixels)
  e.setRenderTarget(null)
  let eye=0,face=0,blade=0
  for(let i=0;i<pixels.length;i+=4){
    eye+=pixels[i]>127
    face+=pixels[i+1]>127
    blade+=pixels[i+2]>127
  }
  return [eye,face,blade]
};
