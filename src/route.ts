// All distances are metres of travel down the road's centreline.
// Positive offsets face out to sea. A pair of gates teaches each corner.
export const LENGTH=900
export const QUALIFY=10
export const gates:{s:number,x:number}[]=[
  {s:38,x:.7},   {s:79,x:2.2},
  {s:129,x:-1.6},{s:172,x:-2.5},
  {s:225,x:2.1}, {s:268,x:2.6},
  {s:320,x:-2.2},{s:366,x:-.6},
  {s:426,x:2.7}, {s:473,x:.7},
  {s:529,x:-1.8},{s:574,x:-2.7},
  {s:626,x:2.5}, {s:674,x:1.2},
  {s:722,x:-2.6},{s:766,x:-1.4},
  {s:817,x:2.4}, {s:866,x:-1.6}
]
export const crests:number[]=[183,380,585,777]

// A rolling summit lifts just after a gate, with a landing zone before the next.
const bends=[
  [67,.45,28],[151,-.46,28],[254,.51,23],[345,-.48,25],[457,.56,24],
  [560,-.54,27],[653,.48,23],[748,-.53,22],[841,.42,24],[919,.03,30]
]
function heading(s:number){
  let yaw=-.18, prior=yaw
  for(const [centre,exit,width] of bends){
    yaw+=(exit-prior)*(.5+.5*Math.tanh((s-centre)/width))
    prior=exit
  }
  return yaw
}

type Section = {x:number,y:number,z:number,yaw:number,curve:number,grade:number}
const path:Section[]=[]
let x=0, y=0, z=0
const gauss=(a:number,b:number)=>Math.exp(-((a/b)**2))
for(let i=0;i<=4*(LENGTH+300);i++){
  const s=(i-240)*.25, yaw=heading(s)
  const curve=(heading(s+.05)-heading(s-.05))*10
  let grade=.124+.015*Math.cos(s*.043)
  for(const crest of crests)grade+=.04*gauss(s-crest-18,12)-.038*gauss(s-crest,9)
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
