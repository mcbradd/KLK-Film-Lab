from pathlib import Path
import hashlib,json,os
p=Path(os.environ['PRIVATE_WORK']).resolve()
p.mkdir(parents=True,exist_ok=True)
source=Path(os.environ['ORIGINAL_HTML'])
film=source.read_bytes()
assert hashlib.sha256(film).hexdigest()=='53543e8cf5484e31cb74a33ddc7596b513657af7cf9cf9ce14107d0e5b38794a'
data=json.loads(Path(os.environ['IGNITION_TRACE']).read_text())
marker=data['marker']
assert marker['left']==[2205,5244,5227]
assert data['release']==2.265625
a=b'R.visible=Ne&&k==="Start"&&T>1&&T<17,R.visible&&(R.position.copy($.leftHand),'
b="""R.visible=Ne&&k==="Start"&&T>1&&T<17&&window.glowMode!=="off",R.visible&&((()=>{
 const mesh=b.getObjectByName("Start_|_Tripo_1");
 const weights=WEIGHTS,ids=INDICES;
 const point=$.leftHand.clone().set(0,0,0),tmp=point.clone();
 for(let i=0;i<3;i++)point.addScaledVector(mesh.getVertexPosition(ids[i],tmp).applyMatrix4(mesh.matrixWorld),weights[i]);
 const end=window.glowMode==="late"?8:6.2;
 const u=Math.max(0,Math.min(1,(T-RELEASE)/(end-RELEASE)));
 R.position.copy($.leftHand);
 if(window.glowMode==="peak"||window.glowMode==="late")R.position.lerp(point,1-u*u*(3-2*u));
 window.glowPoint={marker:point.toArray(),wrist:$.leftHand.toArray(),center:R.position.toArray()};
})(),""".replace('WEIGHTS',json.dumps(marker['leftWeights'])).replace('INDICES',json.dumps(marker['left'])).replace('RELEASE',str(data['release'])).encode()
light=b'else{for(let it of I)it.visible=!1;for(let it of w.root.children)it.isPointLight&&(it.intensity=0)}}r(.96)'
record=b'else{for(let it of I)it.visible=!1;for(let it of w.root.children)it.isPointLight&&(it.intensity=0)}window.glowLight=[...te.position.toArray(),te.intensity]}r(.96)'
assert film.count(a)==1 and film.count(light)==1
trial=film.replace(a,b).replace(light,record)
assert trial.replace(b,a).replace(record,light)==film
(p/'trial.html').write_bytes(trial)
(p/'manifest.json').write_text(json.dumps(dict(original=hashlib.sha256(film).hexdigest(),trial=hashlib.sha256(trial).hexdigest(),marker=marker,release=data['release'])))
print('Private copy',hashlib.sha256(trial).hexdigest())
