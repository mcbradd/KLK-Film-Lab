const rects=[[2337,909,5,22],[3455,906,23,6],[3508,1043,4,4]]
export function apply(T,renderer,portrait,tiles){
 const normal=portrait.material.normalMap
 if(!normal||normal.flipY||normal.image.width!==4096||normal.image.height!==4096||normal.format!==T.RGBAFormat||normal.type!==T.UnsignedByteType)throw Error('Unexpected normal texture')
 if(tiles.length!==rects.length||tiles.some((tile,i)=>tile.length!==rects[i][2]*rects[i][3]*4))throw Error('Unexpected tiles')
 renderer.initTexture(normal)
 const auto=normal.mipmapsAutoUpdate
 try{
  for(const [i,[x,y,w,h]] of rects.entries()){
   normal.mipmapsAutoUpdate=i===rects.length-1
   const tile=new T.DataTexture(tiles[i],w,h,T.RGBAFormat,T.UnsignedByteType)
   renderer.copyTextureToTexture(tile,normal,null,new T.Vector2(x,y))
   tile.dispose()
  }
 }finally{normal.mipmapsAutoUpdate=auto}
}
