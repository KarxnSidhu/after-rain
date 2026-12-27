import type {Ride} from './ride.ts'
type Frame=[number,number,number,number,number,number,number]
type RecordRun={time:number,frames:Frame[]}
const key='veltrix.after-rain.aoi.1'
const rate=30
export function readBest():RecordRun|undefined{
  try{
    const j=JSON.parse(localStorage.getItem(key)||'null')
    if(!j||!Number.isFinite(j.time)||j.time<9||j.time>65||!Array.isArray(j.frames)||
      Math.abs(j.frames.length-j.time*rate)>3)return
    let last=-1
    for(const row of j.frames){
      if(!Array.isArray(row)||row.length!==7||!row.every(Number.isFinite))return
      const [s,x,v,a,b,h,f]=row
      if(s<last||s<0||s>300||Math.abs(x)>5||v<0||v>30||Math.abs(a)>1||Math.abs(b)>1||h<0||h>3||f<0||f>1)return
      last=s
    }
    if(last===300&&j.frames[0][0]===0)return j
  }catch{/* Continue in session-only mode. */}
}
export function recordPose(r:Ride):Frame{
  return [r.s,r.offset,r.speed,r.steer,r.slide,r.air,r.phase].map(x=>Number(x.toFixed(4))) as Frame
}
export function saveBest(run:RecordRun){
  try{localStorage.setItem(key,JSON.stringify(run));return true}catch{return false}
}
export function ghostPose(run:RecordRun|undefined,t:number){
  if(!run||t>run.time)return
  const i=Math.floor(t*rate),a=run.frames[i],b=run.frames[i+1]??a
  if(!a)return
  const frac=t*rate-i
  const [s,offset,speed,steer,slide,air,phase]=a.map((v,k)=>k===6&&b[k]<v?v:v+(b[k]-v)*frac)
  return {s,offset,speed,steer,slide,air,phase}
}
