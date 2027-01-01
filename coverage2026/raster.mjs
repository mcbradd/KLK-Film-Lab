// Orthographic test rig. Coordinates are physical pixels, with positive y up.
export const W=112, H=72, count=48
const {sin,cos,PI,abs,hypot}=Math
export function pupil(x,y,f) {
  const dx=x-W/2, dy=y-H/2
  const open=Math.min(1,Math.max(0,(abs(f-23)-1)/5))
  const aperture=open*15*(1-(dx/41)**2)
  return abs(dy)<aperture && hypot(dx-7*sin(2*PI*f/count),dy)<8
}
function strips(frame,yaw) {
  const a=yaw*PI/180,t=2*PI*frame/count, values=[]
  for(let i=0;i<9;i++){
    let prev
    for(let k=0;k<=4;k++){
      const u=k/4
      const x=(i-4)*8.2+13*sin(i*2.5+3*u)+6*sin(t+2*u+i)*u
      const z=7+8*cos(i*1.76)+3*sin(t+u*4+i)
      const px=W/2+x*cos(a)+z*sin(a), py=H-1-70*u
      const depth=(x*sin(a)-z*cos(a))/80
      const width=(.26+.17*i)*(1-.85*u)*(.65+.35*abs(cos(a+i)))
      const p=[px,py,depth,width*.5]
      if(prev)values.push(...prev,...p)
      prev=p
    }
  }
  return new Float32Array(values)
}

const vertex=`#version 300 es
layout(location=0) in vec4 A;
layout(location=1) in vec4 B;
uniform vec2 size;
uniform bool expandEdges;
uniform bool behind;
flat out vec4 strip;
flat out vec4 limits;
void main(){
  vec2 axis=B.xy-A.xy;
  float L=length(axis);
  vec2 n=vec2(-axis.y,axis.x)/L;
  bool endPoint=gl_VertexID>=2;
  float side=(gl_VertexID%2==0)?-1.:1.;
  vec4 v=endPoint?B:A;
  float support=expandEdges?0.5*(abs(n.x)+abs(n.y)):0.;
  vec2 xy=v.xy+n*(side*(support+v.w));
  gl_Position=vec4(2.*xy/size-1.,behind?.8:v.z,1.);
  strip=vec4(A.xy,n);
  limits=vec4(A.w,B.w,L,0.);
}`
const fragment=`#version 300 es
precision highp float;
flat in vec4 strip;
flat in vec4 limits;
uniform bool expandEdges;
out vec4 color;
// Area below one edge of a straight strip inside a unit square.
// Projecting the pixel onto its normal convolves two uniform intervals.
float area(float t, float a, float b){
  if(b<.0001)return clamp(.5+t/a,0.,1.);
  float q=max(.5*(a+b)-abs(t),0.);
  float v=min(q,b);
  float p=v*(q-.5*v)/(a*b);
  return t<0.?p:1.-p;
}
void main(){
  if(!expandEdges){color=vec4(1.);return;}
  vec2 q=gl_FragCoord.xy-strip.xy,n=strip.zw;
  float u=clamp(dot(q,vec2(n.y,-n.x))/limits.z,0.,1.);
  float h=mix(limits.x,limits.y,u),d=dot(q,n);
  float a=max(abs(n.x),abs(n.y)),b=min(abs(n.x),abs(n.y));
  float mask=clamp(area(d+h,a,b)-area(d-h,a,b),0.,1.);
  color=vec4(mask);
}`
export function createRaster(){
  const gl=document.createElement('canvas').getContext('webgl2',{antialias:false})
  if(!gl)throw Error('WebGL 2 is required to compare these strands.')
  const p=gl.createProgram()
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const s=gl.createShader(kind)
    gl.shaderSource(s,source);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  const loc=name=>gl.getUniformLocation(p,name)
  const size=loc('size'), expand=loc('expandEdges'), back=loc('behind')
  gl.uniform2f(size,W,H)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  for(let j=0;j<2;j++){
    gl.enableVertexAttribArray(j)
    gl.vertexAttribPointer(j,4,gl.FLOAT,false,32,16*j)
    gl.vertexAttribDivisor(j,1)
  }
  const FB=gl.FRAMEBUFFER,RB=gl.RENDERBUFFER
  function target(scale,samples=0){
    const f=gl.createFramebuffer()
    gl.bindFramebuffer(FB,f)
    for(const [format,slot] of [[gl.RGBA8,gl.COLOR_ATTACHMENT0],[gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]]){
      gl.bindRenderbuffer(RB,gl.createRenderbuffer())
      gl.renderbufferStorageMultisample(RB,samples,format,W*scale,H*scale)
      gl.framebufferRenderbuffer(FB,slot,RB,gl.getParameter(gl.RENDERBUFFER_BINDING))
    }
    if(gl.checkFramebufferStatus(FB)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete render target')
    if(gl.getParameter(gl.SAMPLES)!==samples)throw Error('Unexpected sample count')
    return f
  }
  const single=target(1), reference=target(16)
  const multi=[gl.RGBA8,gl.DEPTH_COMPONENT24].every(fmt=>
    gl.getInternalformatParameter(RB,fmt,gl.SAMPLES).includes(4))?target(1,4):null
  gl.disable(gl.DITHER)
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS)
  // The opaque test panel covers every pixel at z=0. Ribbons never update it.
  gl.clearDepth(.5);gl.clearColor(0,0,0,0)
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  const raw=new Uint8Array(W*H*4), large=new Uint8Array(W*H*4*256)
  function setup(frame,angle){
    const v=strips(frame,angle)
    gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW)
  }
  function draw(mode,behind=false){
    if(mode==='msaa'&&!multi)throw Error('Four samples unavailable')
    const scale=mode==='reference'?16:1, filtered=mode==='filtered'
    gl.bindFramebuffer(FB,scale===16?reference:mode==='msaa'?multi:single)
    gl.viewport(0,0,W*scale,H*scale)
    gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.depthMask(false)
    gl.uniform1i(expand,filtered);gl.uniform1i(back,behind)
    if(filtered)gl.enable(gl.BLEND)
    else gl.disable(gl.BLEND)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,36)
    if(mode==='msaa'){
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,single)
      gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST)
      gl.bindFramebuffer(FB,single)
    }
  }
  function read(mode,behind=false){
    draw(mode,behind)
    const ref=mode==='reference', bytes=ref?large:raw,scale=ref?16:1
    gl.readPixels(0,0,W*scale,H*scale,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
    if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Readback failed')
    const mask=new Uint8Array(W*H)
    if(!ref){for(let i=0;i<mask.length;i++)mask[i]=bytes[i*4]}
    else {
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        let sum=0
        for(let j=0;j<16;j++){
          const start=((y*16+j)*W+x)*64
          for(let i=start;i<start+64;i+=4)sum+=bytes[i]
        }
        mask[y*W+x]=Math.round(sum/256)
      }
    }
    return mask
  }
  return {gl,setup,read,draw,multi:!!multi}
}
