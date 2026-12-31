hook='F_(W);R.children'
patch="""F_(W);
window.rim={wings:v.scene,mode:{value:0}};
v.scene.traverse(mesh=>{
  if(!mesh.isMesh)return;
  for(const mat of [].concat(mesh.material)){
    if(!mat.isMeshStandardMaterial)continue;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.rimMode=window.rim.mode;
      shader.fragmentShader='uniform float rimMode;\\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',aw.replace(
          '#include <opaque_fragment>',
          `{
            vec3 eye=transformDirectionByInverseViewMatrix(normalize(vViewPosition),viewMatrix);
            float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
            float rear=rimMode==1. ? smoothstep(.25,.85,-eye.z) : smoothstep(.35,1.,-eye.z);
            vec3 light=vec3(.32,.085,.11);
            if(rimMode==2.) light=mix(vec3(.24,.11,.08),light,smoothstep(.65,.95,-eye.z));
            if(rimMode>0.) outgoingLight+=rear*pow(grazing,.7)*light;
          }
          #include <opaque_fragment>`));
    };
    mat.customProgramCacheKey=()=>'wing-turn-light';
  }
});
R.children"""
