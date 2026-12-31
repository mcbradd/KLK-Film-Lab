export async function run(){
  const {files,leadBytes,errors}=await (await fetch(new URL('./result.json',import.meta.url))).json()
  if(errors.length||Object.keys(files).length!==5)throw Error('Download failure')
  for(const [name,row] of Object.entries(files)){
    if(row.unused||row.images!==row.imageSizes.length||row.imageBytes>row.bytes)
      throw Error('Invalid resource closure')
    if(['Start','Mid','Final'].includes(name)){
      if(row.bones!==128||row.tracks!==384||row.denseTracks!==126||row.clips!==1||row.maxWeightError>1e-5)
        throw Error('Actor transfer mismatch')
      row.savedBytes=leadBytes-row.bytes
      row.savedPct=100*row.savedBytes/leadBytes
    }
  }
  if(files.Wings.tracks!==11||files.Blade.tracks!==0)throw Error('Unexpected prop animation')
  return {files,leadBytes,wingOffsetFrames:Math.round(24*(files.Start.firstSeconds-files.Wings.firstSeconds))}
}
