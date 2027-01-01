import * as T from '../vendor/three.js'
import {stations,across,widthAt} from './motion.mjs'

function silk(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec2 st;
      varying vec3 N;
      void main(){
        st=uv;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 N;
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 l=normalize(vec3(-.5,.65,.74));
        vec3 tone=gl_FrontFacing?vec3(.055,.38,.46):vec3(.53,.049,.106);
        float y=abs(st.y*2.-1.);
        float hem=smoothstep(.9,.97,y);
        float thin=1.-smoothstep(.01,.025,abs(y-.84));
        float weave=sin(st.x*470.)*(1.-smoothstep(.004,.014,fwidth(st.x)));
        float stripe=1.-smoothstep(.01,.04,abs(fract(st.x*12.)-.5));
        vec3 dye=tone*(.55+.72*max(dot(n,l),0.)+.04*weave);
        dye+=vec3(.1,.11,.13)*stripe*smoothstep(.4,.78,y);
        vec3 trim=st.y>.5?vec3(1.,.58,.1):vec3(.56,.8,1.);
        dye=mix(dye,trim,.8*hem+.5*thin);
        float h=dot(n,normalize(l+vec3(0.,0.,1.)));
        dye+=vec3(.83,.84,.74)*pow(max(h,0.),23.)*.65;
        dye+=vec3(.16,.20,.24)*pow(1.-abs(n.z),3.);
        gl_FragColor=vec4(dye,1.);
        #include <colorspace_fragment>
      }`
  })
}

export function model(scene){
  const geometry=new T.BufferGeometry()
  const positions=new Float32Array((stations+1)*(across+1)*3)
  const uv=[],indices=[]
  for(let i=0;i<=stations;i++){
    for(let j=0;j<=across;j++){
      uv.push(i/stations,j/across)
      const a=i*(across+1)+j,b=a+across+1
      if(i<stations && j<across)indices.push(a,b,a+1,b,b+1,a+1)
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const surface=new T.Mesh(geometry,silk())
  surface.frustumCulled=false
  scene.add(surface)
  const silver=new T.MeshStandardMaterial({color:0xa9c2db,metalness:.43,roughness:.3})
  const gold=new T.MeshStandardMaterial({color:0xfabb61,metalness:.46,roughness:.31})
  const rod=new T.CylinderGeometry(.04,.04,1,12)
  const ends=[0,stations].map(i=>{
    const band=new T.Mesh(rod,gold)
    const cap=new T.Mesh(new T.SphereGeometry(.081,16,12),silver)
    scene.add(band,cap)
    return {i,band,cap}
  })
  const marks=[silver,gold].map(material=>{
    const dot=new T.Mesh(new T.SphereGeometry(.065,16,12),material)
    scene.add(dot)
    return dot
  })
  const a=new T.Vector3(),b=a.clone(),up=new T.Vector3(0,1,0)
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffecae,depthTest:false}))
  line.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3))
  line.renderOrder=1
  scene.add(line)
  return {positions,update(track,t,method){
    track.sample(t,method,positions)
    geometry.attributes.position.needsUpdate=true
    geometry.computeVertexNormals()
    for(const {i,band,cap} of ends){
      const k=i*(across+1)*3
      a.fromArray(positions,k)
      b.fromArray(positions,k+across*3)
      band.position.copy(a).lerp(b,.5)
      band.scale.y=a.distanceTo(b)
      band.visible=band.scale.y>.00001
      if(band.visible)band.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
      cap.position.copy(band.position)
    }
    const mid=stations/2*(across+1)*3
    marks.forEach((dot,i)=>{
      dot.position.fromArray(positions,mid+i*across*3)
      line.geometry.attributes.position.setXYZ(i,...dot.position.toArray())
    })
    line.geometry.attributes.position.needsUpdate=true
    line.geometry.computeBoundingSphere()
    return widthAt(positions)
  }}
}
