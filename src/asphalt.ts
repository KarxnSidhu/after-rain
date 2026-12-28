import Noise from 'fastnoise-lite'

// A stationary road-space wetness map, independent of screen size or frame rate.
export function createSurface(){
  const field=new Noise(711)
  field.SetFrequency(.029)
  const tile=document.createElement('canvas')
  tile.width=256;tile.height=1024
  const ctx=tile.getContext('2d')!
  const pixels=ctx.createImageData(256,1024)
  let state=12345
  for(let y=0;y<1024;y++){
    for(let x=0;x<256;x++){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      const grain=state/4294967296-.5
      const patch=field.GetNoise(x,y*.75)+.35*field.GetNoise(3*x,3*y)+grain*.29
      const streak=Math.cos(x*.081)**8
      const dry=Math.min(1,Math.max(0,patch*3+.45+streak*.16))
      const l=34*grain+10*patch-7*streak
      const i=(y*256+x)*4
      pixels.data[i]=44+l;pixels.data[i+1]=54+l;pixels.data[i+2]=78+l
      pixels.data[i+3]=70+dry*152+grain*31
    }
  }
  ctx.putImageData(pixels,0,0)
  return {tile,noise:(s:number)=>field.GetNoise(s*2,30)}
}
