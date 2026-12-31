window.probe=()=>{
  const image=()=>e.domElement.toDataURL()
  const full=image()
  const draw=I.concat(R)
  const visible=draw.map(o=>o.visible)
  draw.forEach(o=>o.visible=false)
  e.render(t,n)
  const plain=image()
  const bg=t.background
  t.background=new s.Color(0)
  const mesh=[]
  t.traverseVisible(o=>{if(o.isMesh)mesh.push(o)})
  const old=mesh.map(o=>o.material)
  const black=new s.MeshBasicMaterial({color:0,side:s.DoubleSide})
  const red=new s.MeshBasicMaterial({color:0xff0000,side:s.DoubleSide})
  const face=new s.MeshBasicMaterial({color:0x00ff00,side:s.DoubleSide})
  face.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 neutral;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nneutral=position;')
    shader.fragmentShader='varying vec3 neutral;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>','#include <color_fragment>\nif(neutral.y<1.43||neutral.y>1.60||neutral.z<0.0||abs(neutral.x+.008)>.09)diffuseColor.rgb=vec3(0.);')
  }
  for(const mat of [black,red,face])mat.toneMapped=false
  const gaze=mesh.find(o=>o.name==='Shared_|_Gaze')
  if(!gaze)throw Error('Missing gaze')
  mesh.forEach(o=>o.material=o===gaze?red:o.name==='Shared_|_Tripo_portrait'?face:black)
  e.render(t,n)
  const mask=image()
  const blade=[]
  ie.scene.traverse(o=>{if(mesh.includes(o))blade.push(o)})
  blade.forEach(o=>o.visible=false)
  e.render(t,n)
  const clear=image()
  mesh.forEach(o=>o.visible=o===gaze)
  e.render(t,n)
  const only=image()
  mesh.forEach((o,i)=>{o.material=old[i];o.visible=true})
  for(const mat of [black,red,face])mat.dispose()
  t.background=bg
  draw.forEach((o,i)=>o.visible=visible[i])
  e.render(t,n)
  return [full,plain,mask,only,image(),clear,blade.length]
};
