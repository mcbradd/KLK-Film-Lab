// Open helical strips driven by the torso axis.
const weave=(()=>{
 const geom=new s.BufferGeometry(),vertices=[],uv=[],idx=[]
 for(let lane=0;lane<9;lane++){
  const base=vertices.length/3
  for(let j=0;j<=128;j++){
   for(const side of [-1,1]){
    vertices.push(lane,j/128,side)
    uv.push(j/128,(side+1)/2)
   }
   if(j<128){
    const i=base+2*j
    idx.push(i,i+1,i+2,i+2,i+1,i+3)
   }
  }
 }
 geom.setIndex(idx)
 geom.setAttribute('position',new s.Float32BufferAttribute(vertices,3))
 geom.setAttribute('uv',new s.Float32BufferAttribute(uv,2))
 const uniforms={phase:{value:0},gain:{value:0},safe:{value:[0,1,2].map(()=>new s.Vector3())}}
 const mat=new s.ShaderMaterial({uniforms,side:s.DoubleSide,forceSinglePass:true,transparent:true,depthTest:true,depthWrite:false,
  vertexShader:`varying vec2 cord;
   uniform float phase;
   void main(){
    cord=uv;
    float id=position.x,q=uv.x;
    float signA=id<5.?1.:-1.;
    float turn=signA*(q*10.1+phase*.19)+id*2.39996;
    float drift=sin(2.*turn+id-.12*phase);
    float h=(q-.5)*.59+.115*sin(turn+id*.68)+.046*drift+.065*cos(5.*id);
    float radius=.393+.049*cos(turn*3.+id+.11*phase)+.078*sin(id*3.)+.12*h*h;
    float w=pow(max(0.,sin(q*3.14159)),.73)*(.039+.014*cos(id*2.5)+.008*drift);
    h+=position.z*w;
    radius+=position.z*.012*sin(turn+id);
    vec3 p=vec3(radius*sin(turn),h,radius*cos(turn));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`varying vec2 cord;
   uniform float phase,gain;
   uniform vec3 safe[3];
   void main(){
    float h=cord.y,u=cord.x;
    float taper=smoothstep(.0,.14,u)*(1.-smoothstep(.83,1.,u))*smoothstep(0.,.12,h)*(1.-smoothstep(.88,1.,h));
    float wisp=.5+.5*sin(h*49.+2.1*sin(7.*u+phase*.32));
    float edge=pow(abs(2.*h-1.),4.);
    float glint=pow(.5+.5*cos(15.*u-phase*.48+2.*h),6.);
    float feather=.34+.45*wisp+.21*glint;
    vec3 ink=mix(vec3(.53,.035,.181),vec3(1.,.27,.409),.38*wisp+.62*glint)+vec3(.54,.37,.32)*edge;
    for(int i=0;i<3;++i){
     float d=distance(gl_FragCoord.xy,safe[i].xy)/max(.001,safe[i].z);
     taper*=smoothstep(1.15,1.89,d);
    }
    gl_FragColor=vec4(ink,taper*gain*(.63+.36*feather));
   }`})
 const mesh=new s.Mesh(geom,mat)
 mesh.frustumCulled=false
 mesh.renderOrder=4
 mesh.visible=false
 t.add(mesh)
 const axis=new s.Vector3(),up=new s.Vector3(0,1,0)
 const update=(frame,gain)=>{
  const f=frame-(frame<200?101:298)
  mesh.visible=gain>0&&Math.abs(f)<6
  if(!mesh.visible)return
  const length=axis.subVectors($.chest,$.hips).length()
  axis.normalize()
  const high=Math.max(length+.025,$.head.clone().sub($.hips).dot(axis)-.08)
  mesh.position.copy($.hips).addScaledVector(axis,(high-.53)/2)
  mesh.scale.set(1,high+.53,1)
  mesh.quaternion.setFromUnitVectors(up,axis)
  uniforms.phase.value=f*(.015+.985*s.MathUtils.smoothstep(Math.abs(f),1,5))
  uniforms.gain.value=gain*(1-s.MathUtils.smoothstep(Math.abs(f),1.25,6))
 }
 update.safe=uniforms.safe.value
 return update
})()
window.wrapTrial=(frame,gain,guard=true)=>{
 const regions=['head','leftHand','rightHand'].map((key,i)=>{
  const center=$[key].clone()
  if(i===0)center.addScaledVector($.head.clone().sub($.chest).normalize(),.08)
  const p=center.clone().project(n)
  const q=center.add(new s.Vector3(i===0?.108:.075,0,0).applyQuaternion(n.quaternion)).project(n)
  return [(p.x+1)*480,(p.y+1)*270,Math.abs(q.x-p.x)*480]
 })
 regions.forEach(([x,y,r],i)=>weave.safe[i].set(x,y,guard?r:0))
 weave(frame,gain)
 e.render(t,n)
 const gl=e.getContext(),a=new Uint8Array(960*540*4)
 gl.readPixels(0,0,960,540,gl.RGBA,gl.UNSIGNED_BYTE,a)
 if(gl.getError()!==gl.NO_ERROR)throw Error('read failed')
 weave(frame,0)
 return {a,regions}
}
window.wrapMeasure=cfg=>{
 const {f,fit,yaw,pitch,step,prior,next,gain}=cfg
 const draw=(frame,look)=>{
  const state=klk.sample(frame,{fit,yaw,pitch,zoom:1,effects:true,look})
  const base=wrapTrial(frame,0)
  const trial=wrapTrial(frame,gain,cfg.guard)
  return {base,trial,camera:JSON.stringify(state.camera)}
 }
 const diff=(x,y)=>{
  let count=0
  for(let i=0;i<x.a.length;i+=4)if(Math.max(Math.abs(x.a[i]-y.a[i]),Math.abs(x.a[i+1]-y.a[i+1]),Math.abs(x.a[i+2]-y.a[i+2]))>=32)count++
  return count
 }
 const change=(x,y)=>['base','trial'].map(k=>diff(x[k],y[k]))
 const p=draw(f-step,prior),q=draw(f-step,next),r=draw(f,next)
 if(p.camera!==q.camera)throw Error('Mismatched cameras')
 function regional({base,trial}){
  return base.regions.map(([cx,cy,radius])=>{
   let total=0,hits=0
   for(let y=Math.max(0,Math.floor(cy-radius));y<Math.min(540,cy+radius);y++)
    for(let x=Math.max(0,Math.floor(cx-radius));x<Math.min(960,cx+radius);x++){
     if((x+.5-cx)**2+(y+.5-cy)**2>radius**2)continue
     total++
     const j=(y*960+x)*4
     if(Math.max(...[0,1,2].map(k=>Math.abs(base.a[j+k]-trial.a[j+k])))>=32)hits++
    }
   return [hits,total]
  })
 }
 return {actual:change(p,r),held:change(p,q),motion:change(q,r),regions:[regional(p),regional(r)],full:diff(p.base,p.trial)}
}
