export function createMarks(T,scene,table){
  const valid=['baseline','ankle','constrained','depth']
  const rows=table.rows
  const marks=[]
  let mode='baseline'
  for(let side=0;side<2;side++){
    const geometry=new T.PlaneGeometry(1,1)
    const texture=new T.DataTexture(new Uint8Array(table.width*table.height),table.width,table.height,T.RedFormat)
    texture.minFilter=T.LinearFilter
    texture.magFilter=T.LinearFilter
    texture.needsUpdate=true
    const material=new T.ShaderMaterial({
      uniforms:{strength:{value:0},map:{value:texture},useDepth:{value:false}},
      transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
      vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`
        varying vec2 coord;
        uniform float strength;
        uniform sampler2D map;
        uniform bool useDepth;
        void main(){
          vec2 p=(coord-.5)*2.;
          float d=length(p);
          float edge=1.-smoothstep(.38,1.,d);
          float shape=useDepth?texture2D(map,coord).r:exp(-2.2*dot(p,p));
          float alpha=.34*strength*shape*edge;
          if(alpha<.002)discard;
          gl_FragColor=vec4(.023,.007,.023,alpha);
          #include <colorspace_fragment>
        }`
    })
    const mesh=new T.Mesh(geometry,material)
    mesh.name='Contact | '+(side?'Right':'Left')
    mesh.visible=false
    mesh.renderOrder=5
    scene.add(mesh)
    marks.push({mesh,material,texture,index:-1})
  }
  const dir=new T.Vector3(.4263071228,.6543318629,.6245895055)
  const setMode=name=>{
    if(!valid.includes(name))throw Error('Unknown contact mode')
    mode=name
    if(mode==='baseline')for(const m of marks)m.mesh.visible=false
  }
  function update(frame,look){
    const tick=Math.max(0,Math.min(1440,frame*4))
    const j=Math.floor(tick),k=Math.min(1440,j+1)
    for(let side=0;side<2;side++){
      const m=marks[side]
      const a=rows[2*j+side],b=rows[2*k+side]
      const f=a[2]===b[2]?tick-j:0
      const strength=1-T.MathUtils.smoothstep(T.MathUtils.lerp(a[3],b[3],f),3,27)
      m.mesh.visible=mode!=='baseline'&&look===a[2]&&strength>0
      if(!m.mesh.visible)continue
      const position=mode==='ankle'?4:5
      const center=new T.Vector3().fromArray(a[position]).lerp(new T.Vector3().fromArray(b[position]),f)
      const axis=new T.Vector3().fromArray(a[6]).lerp(new T.Vector3().fromArray(b[6]),f).normalize()
      const cross=new T.Vector3(-axis.z,0,axis.x)
      const normal=axis.clone().cross(cross)
      const matrix=new T.Matrix4().makeBasis(axis,cross,normal)
      m.mesh.position.copy(center).addScaledVector(dir,-.002/dir.y)
      m.mesh.quaternion.setFromRotationMatrix(matrix)
      const size=.78+.22*strength
      m.mesh.scale.set(.17*size,.09*size,1)
      m.mesh.updateMatrixWorld(true)
      m.material.uniforms.strength.value=strength
      m.material.uniforms.useDepth.value=mode==='depth'
      if(mode==='depth'){
        const index=2*(f>.5?k:j)+side
        if(index!==m.index){
          const bytes=atob(rows[index][8]||'')
          m.texture.image.data.fill(0)
          for(let i=0;i<bytes.length;i++)m.texture.image.data[i]=bytes.charCodeAt(i)
          m.texture.needsUpdate=true
          m.index=index
        }
      }
    }
  }
  function dispose(){
    for(const m of marks){
      scene.remove(m.mesh);m.texture.dispose();m.material.dispose();m.mesh.geometry.dispose()
    }
  }
  return {update,setMode,dispose,marks,get mode(){return mode}}
}
