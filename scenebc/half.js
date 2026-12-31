function halfNormals(src,width,height) {
  if(width%2||height%2||src.length!==width*height*4)throw Error('Unexpected normal dimensions')
  const dst=new Uint8ClampedArray(width*height)
  const stride=4*width
  let j=0
  for(let y=0;y<height;y+=2){
    for(let x=0;x<width;x+=2){
      const i=y*stride+x*4
      const a=src[i]+src[i+4]+src[i+stride]+src[i+stride+4]-510
      const b=src[i+1]+src[i+5]+src[i+stride+1]+src[i+stride+5]-510
      const c=src[i+2]+src[i+6]+src[i+stride+2]+src[i+stride+6]-510
      const mag=Math.sqrt(a*a+b*b+c*c)
      const factor=mag>1e-8?127.5/mag:0
      dst[j++]=127.5+a*factor
      dst[j++]=127.5+b*factor
      dst[j++]=mag>1e-8?127.5+c*factor:255
      dst[j++]=255
    }
  }
  return dst
}
