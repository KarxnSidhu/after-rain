// Arc-length table. Positive heading rotates toward the ocean.
type Section = {x:number,y:number,z:number,yaw:number,curve:number,grade:number}
const path:Section[]=[]
let x=0, y=0, z=0
const gauss=(a:number,b:number)=>Math.exp(-((a/b)**2))
const heading=(s:number)=>.36*Math.tanh((s-56)/23)-.46*Math.tanh((s-141)/25)+.345*Math.tanh((s-245)/28)+.14
for(let i=0;i<=2000;i++){
  const s=(i-240)*.25, yaw=heading(s)
  const curve=(heading(s+.05)-heading(s-.05))*10
  const grade=.133+.033*Math.cos(s*.034)-.087*gauss(s-197,9)+.082*gauss(s-216,11)
  path.push({x,y,z,yaw,grade,curve})
  const step=.25*Math.sqrt(1-grade*grade)
  x+=Math.sin(yaw)*step; z-=Math.cos(yaw)*step; y-=grade*.25
}
const start={...path[240]}
for(const p of path){p.x-=start.x;p.y-=start.y;p.z-=start.z}
export function road(s:number):Section{
  const f=Math.min(path.length-1.001,Math.max(0,s*4+240)), i=f|0, a=path[i], b=path[i+1], w=f-i
  return {x:a.x+(b.x-a.x)*w,y:a.y+(b.y-a.y)*w,z:a.z+(b.z-a.z)*w,
    yaw:a.yaw+(b.yaw-a.yaw)*w,grade:a.grade+(b.grade-a.grade)*w,curve:a.curve+(b.curve-a.curve)*w}
}
