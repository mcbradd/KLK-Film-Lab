export async function run(){
 const read=file=>fetch(new URL(file+'.json',import.meta.url)).then(r=>r.json())
 const [build,views]=await Promise.all(['build','browser'].map(read))
 if(views.length!==24 || build.uvB.some(x=>x>=0))throw Error('Unexpected repair')
 const summary=name=>({outside:views.reduce((n,r)=>n+r[name].outside,0),
   maximum:Math.max(...views.map(r=>r[name].changed))})
 return {views:views.length,added:build.added,vertices:build.vertices,
   uvA:build.uvA,uvB:build.uvB,A:summary('A'),B:summary('B'),
   samples:views.filter(r=>r.frame===49||r.frame===285)}
}
