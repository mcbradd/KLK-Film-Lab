from pose import *
from geometry import *
frames=np.arange(449)/64
wide_right=faces[np.any(right[faces],axis=1)]
wide_left=faces[np.any(left[faces],axis=1)]
assert not np.any(np.any(right[faces],axis=1)&np.any(left[faces],axis=1))

points,mats=poses(frames)
rows=[]
for f,v,mat in zip(frames,points,mats):
 q=surface_gap(v[right_faces],v[left_faces])
 rf=right_faces[q[-1][0]];lf=left_faces[q[-1][1]]
 contact=bary@v[marker]
 wrist=mat[np.where(new['names']=='LeftHand')[0][0],:3,3]*1000
 def gap(mask):
  return point_gap(v[mask],v[left_faces])
 row=dict(frame=float(f),markerMM=float(np.linalg.norm(v[thumb]-contact)),markerWristMM=float(np.linalg.norm(contact-wrist)),
  nearestMM=q[0],crossings=q[1],proper=q[2],right=rf.tolist(),left=lf.tolist(),leftGroups=dominant[lf].tolist(),rightGroups=dominant[rf].tolist(),
  thumbMM=gap(mask(['RightHandThumb'])),indexMM=gap(mask(['RightHandIndex'])),
  forearmOnlyMM=point_gap(v[right],v[cuff_faces]))
 if q[1]==0:
  hand_point,cuff_point=closest_feature(v[rf],v[lf])
  assert abs(np.linalg.norm(hand_point-cuff_point)-q[0])<1e-6
  row['proxyOffsetMM']=float(np.linalg.norm(cuff_point-contact))
  row['wristOffsetMM']=float(np.linalg.norm(cuff_point-wrist))
 broad=surface_gap(v[wide_right],v[wide_left])
 row['expandedMM']=broad[0]
 row['expandedCrossings']=broad[1]
 row['expandedProper']=broad[2]
 rows.append(row)
for k in ['markerMM','nearestMM','thumbMM','indexMM','forearmOnlyMM']:
 print(k,min((r[k],r['frame']) for r in rows))
print('hits',sum(r['crossings']>0 for r in rows),'proper',sum(r['proper']>0 for r in rows))
print('short',[(r['frame'],round(r['nearestMM'],5),r['proper']) for r in rows if r['nearestMM']<.001][:12])
for k in [0,32,64,96,128,160,192,256,384,448]:print(rows[k])
film=Path(os.environ['FILM_JS']).read_bytes()
assert hashlib.sha256(film).hexdigest()=='1f77344cdb3205e4ee753cfb0f4432d9b614e74c7ce143d7d679cf5274773955'
assert b"leftHand:'LeftHand'" in film and b'orbitRing.position.copy(anchors.leftHand)' in film
triggerNodes=[n['name'] for n in doc['nodes'] if any(k in n['name'].lower() for k in ['trigger','switch','cuff','glove'])]
out=dict(triggerNodes=triggerNodes,effectSocket='LeftHand',filmSourceSha256=hashlib.sha256(film).hexdigest(),inputs=[old['hash'],new['hash']],marker=marker.tolist(),thumb=thumb,bary=bary.tolist(),
  faces=[len(right_faces),len(left_faces),len(cuff_faces)],expandedFaces=[len(wide_right),len(wide_left)],rows=rows)
(root/'trace.json').write_text(json.dumps(out,separators=(',',':')))
