import { coast } from './coast.ts'
import './style.css'
import { setupScene } from './scene.ts'
import { advance,initial } from './ride.ts'
import { road } from './route.ts'
import { ghostPose,readBest,recordPose,saveBest } from './records.ts'
import { soundscape } from './sound.ts'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const start=el<HTMLButtonElement>('start'),canvas=el<HTMLCanvasElement>('game')
const reduced=el<HTMLInputElement>('reduced'),mirror=el<HTMLInputElement>('reflect'),ghost=el<HTMLInputElement>('ghost')
reduced.checked=matchMedia('(prefers-reduced-motion:reduce)').matches
type Mode='run'|'menu'|'pause'|'finish'
let mode:Mode='menu'
let r=initial(),previous=initial(),best=readBest()
let attempts=[recordPose(r)], ticks=0,acc=0,last=0,worldTime=0,pending=false
let engine:ReturnType<typeof setupScene>,audio:ReturnType<typeof soundscape>|undefined
let enabled=true,settings=false
const step=1/120
const keys=new Set<string>(), pointers=new Map<number,string>()
const actions:Record<string,string>={ArrowLeft:'left',KeyA:'left',KeyD:'right',ArrowRight:'right',KeyW:'tuck',ArrowUp:'tuck',KeyS:'slide',ArrowDown:'slide',Space:'slide',KeyJ:'jump',KeyX:'jump'}
const buttons=document.querySelectorAll<HTMLButtonElement>('[data-act]')
function pressed(id:string){
  for(const key of keys)if(actions[key]===id)return true
  for(const a of pointers.values())if(a===id)return true
  return false
}
function showPress(){buttons.forEach(b=>b.classList.toggle('held',pressed(b.dataset.act!)))}
function releaseAll(){
  keys.clear();pointers.clear();pending=false;acc=0;last=0;showPress()
}
function timer(t:number){
  const cs=Math.floor(t*100+.00001)
  return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0')
}
function setMode(m:Mode){
  const wasMenu=mode==='menu'
  mode=m
  document.body.dataset.mode=m
  settings=m==='pause'&&wasMenu
  el('hud').hidden=m!=='run'
  el('curtain').hidden=m!=='pause'&&m!=='finish'
  el('prefs').hidden=m!=='pause'
  el('result').hidden=m!=='finish'
  el('home').hidden=settings
  el('panelTitle').textContent=m==='finish'?'Run complete':settings?'Ride settings':'Paused'
  el('continue').textContent=m==='finish'?'Ride again':settings?'Done':'Resume'
  el('best').textContent=best?'BEST  '+timer(best.time):''
  releaseAll()
  if(m!=='run')audio?.mute()
  if(m==='pause'||m==='finish')el('continue').focus({preventScroll:true})
  else if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
}
function unlock(){
  if(!enabled)return
  try{audio??=soundscape();audio.wake()}catch{enabled=false;soundStatus()}
}
function soundStatus(){
  document.body.classList.toggle('muted',!enabled)
  el('sound').setAttribute('aria-pressed',String(enabled))
}
function race(){
  if(start.disabled)return
  unlock()
  r=initial();previous=initial();ticks=0;attempts=[recordPose(r)]
  setMode('run')
}
function goHome(){r=initial();previous=initial();setMode('menu')}
function next(){
  if(mode==='finish'||mode==='menu')race()
  else if(mode==='pause'){
    if(settings)goHome()
    else {unlock();setMode('run')}
  }
}
function stop(){if(mode==='run')setMode('pause')}
function finish(){
  const pb=!best||r.time<best.time
  let stored=true
  if(pb){best={time:r.time,frames:attempts};stored=saveBest(best)}
  setMode('finish')
  el('panelTitle').textContent=pb?'New best':'Run complete'
  const time=document.createElement('strong');time.textContent=timer(r.time)
  const stats=document.createElement('p')
  stats.textContent=r.score.toLocaleString('en-US')+' pts  ·  '+r.landings+(r.landings===1?' trick':' tricks')+'  ·  '+r.impacts+(r.impacts===1?' rail hit':' rail hits')
  const note=document.createElement('p')
  note.textContent=pb?(stored?'Ghost saved. Race your line on the next run.':'Ghost available for this session.'):'Best time  '+timer(best!.time)
  el('result').replaceChildren(time,stats,note)
}
start.onclick=race
el('retry').onclick=race
el('pause').onclick=stop
el('home').onclick=goHome
el('continue').onclick=next
el('options').onclick=()=>setMode('pause')
el('sound').onclick=()=>{
  enabled=!enabled;soundStatus()
  if(enabled)unlock();else audio?.mute()
}
soundStatus()
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='Escape' || e.code==='KeyP'){
    if(!e.repeat){if(mode==='run')stop();else if(mode==='pause')next()}
    return
  }
  if(e.code==='KeyR'&&mode!=='menu'&&!settings){if(!e.repeat)race();return}
  if(mode!=='run'){
    if(e.code==='Enter'&&e.target===document.body&&!e.repeat)next()
    return
  }
  if(!actions[e.code])return
  e.preventDefault()
  if(actions[e.code]==='jump'&&!e.repeat&&!pressed('jump'))pending=true
  keys.add(e.code);showPress()
})
window.addEventListener('keyup',e=>{keys.delete(e.code);showPress()})
for(const b of buttons){
  b.onpointerdown=e=>{
    if(mode!=='run')return
    e.preventDefault();b.setPointerCapture(e.pointerId)
    if(b.dataset.act==='jump'&&!pressed('jump'))pending=true
    pointers.set(e.pointerId,b.dataset.act!);showPress()
  }
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
    pointers.delete(e.pointerId);showPress()
  }
  b.oncontextmenu=e=>e.preventDefault()
}
window.addEventListener('blur',stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();last=0})
const line=Array.from({length:151},(_,i)=>{const a=road(i*2);return (i?'L':'M')+a.x.toFixed(2)+' '+(300+a.z).toFixed(2)}).join(' ')
const past=document.querySelector<SVGPathElement>('#past')!
document.querySelector('#path')!.setAttribute('d',line)
past.setAttribute('d',line)
past.style.strokeDasharray='300'
function showHud(){
  el('clock').textContent=timer(r.time)
  el('distance').textContent=Math.ceil(300-r.s)+' M TO GO'
  el('speed').textContent=String(Math.round(r.speed*3.6))
  el('score').textContent=r.score.toLocaleString('en-US')
  el('callout').textContent=r.messageTime>0?r.message:r.flight?'Kickflip':r.s>180&&r.s<212?'Jump the crest':r.slidePoints>20?'Slide +'+(Math.floor(r.slidePoints/5)*5):''
  el('progress').firstElementChild!.setAttribute('style','transform:scaleX('+r.s/300+')')
  const pt=road(r.s)
  document.querySelector('#marker')!.setAttribute('transform','translate('+pt.x+' '+(300+pt.z)+')')
  past.style.strokeDashoffset=String(300-r.s)
}
const fields=['s','offset','speed','slide','steer','air','phase'] as const
function frame(now:number){
  const dt=last?Math.max(0,(now-last)/1000):0
  last=now
  if(dt>1.5&&mode==='run')stop()
  if(mode!=='pause')worldTime+=Math.min(.05,dt)
  if(mode==='run'){
    acc+=dt
    const input={steer:+pressed('right')-+pressed('left'),tuck:pressed('tuck'),slide:pressed('slide'),jump:false}
    while(acc>=step&&!r.finished){
      input.jump=pending; pending=false
      Object.assign(previous,r)
      advance(r,input,step)
      ticks++;acc-=step
      if(ticks%4===0||r.finished)attempts.push(recordPose(r))
    }
    if(r.finished)finish()
    else{showHud();if(enabled)audio?.play(r)}
  }
  const shown={...r}
  if(mode==='run')for(const k of fields)if(k!=='phase'||previous.phase<=r.phase)shown[k]=previous[k]+(r[k]-previous[k])*acc/step
  const opponent=mode==='run'&&ghost.checked?ghostPose(best,shown.time):undefined
  engine.draw(shown,worldTime,Math.min(.05,dt),settings?'menu':mode,opponent,mirror.checked,reduced.checked)
  requestAnimationFrame(frame)
}
function fail(s:string){el('error').textContent=s;el('error').hidden=false}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();fail('Graphics paused. Waiting for the browser to restore the scene.')})
canvas.addEventListener('webglcontextrestored',()=>{el('error').hidden=true})
try{
  engine=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance',alpha:false})?setupScene(canvas):coast(canvas)
  setMode('menu')
  start.disabled=false;start.querySelector('span')!.textContent='Start run'
  requestAnimationFrame(frame)
}catch(error){
  console.error(error)
  fail('The 3D scene could not start. Open this link in a browser with WebGL 2 and hardware acceleration enabled.')
}
