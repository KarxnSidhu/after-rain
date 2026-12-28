import './style.css'
import { setupScene } from './descent.ts'
import { advance,initial } from './ride.ts'
import { LENGTH,QUALIFY,gates,crests } from './route.ts'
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
// Keep taps that begin and end between two animation frames.
type ActionState={steer:number,slide:boolean,tuck:boolean}
const events:{stamp:number,state:ActionState}[]=[]
let active:ActionState={steer:0,slide:false,tuck:false}
function sampleInput(){
  if(mode!=='run')return
  const state={steer:+pressed('right')-+pressed('left'),tuck:pressed('tuck'),slide:pressed('slide')}
  const prior=events.at(-1)?.state??active
  if(prior.steer!==state.steer||prior.tuck!==state.tuck||prior.slide!==state.slide){
    events.push({stamp:performance.now(),state})
  }
}
const step=1/120
const keys=new Set<string>(), pointers=new Map<number,string>()
const actions:Record<string,string>={ArrowLeft:'left',KeyA:'left',KeyD:'right',ArrowRight:'right',KeyW:'tuck',ArrowUp:'tuck',KeyS:'slide',ArrowDown:'slide',Space:'slide',KeyJ:'jump',KeyX:'jump'}
const buttons=document.querySelectorAll<HTMLButtonElement>('[data-act]')
function pressed(id:string){
  for(const key of keys)if(actions[key]===id)return true
  for(const a of pointers.values())if(a===id)return true
  return false
}
function showPress(){sampleInput();buttons.forEach(b=>b.classList.toggle('held',pressed(b.dataset.act!)))}
function releaseAll(){
  events.length=0;active={steer:0,tuck:false,slide:false};keys.clear();pointers.clear();pending=false;acc=0;last=0;showPress()
}
function timer(t:number){
  const cs=Math.floor(t*100+.00001)
  return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0')
}
function setMode(m:Mode){
  const wasMenu=mode==='menu'
  mode=m
  document.body.dataset.mode=m
  document.body.classList.toggle('settings',settings)
  document.querySelectorAll<HTMLElement>('.utilities,.startArea,#touch').forEach(box=>box.inert=m==='pause'||m==='finish')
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
  const qualified=r.hits>=QUALIFY
  const pb=qualified&&(!best||r.time<best.time)
  let stored=true
  if(pb){best={time:r.time,frames:attempts};stored=saveBest(best)}
  setMode('finish')
  el('panelTitle').textContent=pb?'New best':qualified?'Qualified':'Try again'
  const time=document.createElement('strong');time.textContent=timer(r.time)
  const stats=document.createElement('p')
  stats.textContent=r.hits+'/'+gates.length+' gates  ·  '+r.score.toLocaleString('en-US')+' pts  ·  '+r.landings+(r.landings===1?' trick':' tricks')+'  ·  '+r.impacts+(r.impacts===1?' rail hit':' rail hits')
  const note=document.createElement('p')
  note.textContent=!qualified?'Clear '+(QUALIFY-r.hits)+' more '+(QUALIFY-r.hits===1?'gate':'gates')+' to qualify.':pb?(stored?'Ghost saved. Race your line on the next run.':'Ghost available for this session.'):'Best time  '+timer(best!.time)
  el('result').replaceChildren(time,stats,note)
}
const full=el<HTMLButtonElement>('expand')
full.hidden=!document.fullscreenEnabled
async function landscape(){
  try{
    if(!document.fullscreenElement)await document.documentElement.requestFullscreen({navigationUI:'hide'})
    const orientation=screen.orientation as ScreenOrientation & {lock?:(s:string)=>Promise<void>}
    await orientation.lock?.('landscape')
  }catch{/* CSS maintains a landscape playfield in embedded browsers. */}
}
full.onclick=()=>{if(document.fullscreenElement)void document.exitFullscreen();else void landscape()}
document.addEventListener('fullscreenchange',()=>full.setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Fullscreen'))
matchMedia('(orientation:portrait)').addEventListener('change',()=>{if(r.time>.5)stop()})
start.onclick=()=>{
  if(matchMedia('(pointer:coarse)').matches&&document.fullscreenEnabled)void landscape()
  race()
}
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
const labels=new Map<string,string>()
function label(id:string,value:string){
  if(labels.get(id)!==value){el(id).textContent=value;labels.set(id,value)}
}
const raceProgress=el('progress').firstElementChild as HTMLElement
const callout=el('callout')
function showHud(){
  label('clock',timer(r.time))
  label('distance',Math.ceil(LENGTH-r.s)+' M TO GO')
  label('speed',String(Math.round(r.speed*3.6)))
  label('score',r.score.toLocaleString('en-US'))
  label('gateCount',r.hits>=QUALIFY?'QUALIFIED  ·  '+r.hits+'/'+gates.length:'GATES  '+r.hits+' / '+QUALIFY)
  label('combo',r.combo>=2?'×'+r.combo+' STREAK':'')
  el('boost').style.transform='scaleX('+Math.min(1,r.boost/1.1)+')'
  const crest=crests.some(n=>n-r.s<31&&n-r.s>-8)
  const hint=r.s<25?'Aim for the blue gates':r.flight?'Kickflip':crest?'Jump on gold':r.slidePoints>20?'Slide +'+(Math.floor(r.slidePoints/5)*5):''
  const msg=r.messageTime>0?r.message:hint
  if(callout.textContent!==msg){
    callout.textContent=msg
    callout.className=/miss|Rail/i.test(msg)?'miss':''
    if(msg&&!reduced.checked)callout.animate([{scale:'.83',opacity:0},{scale:'1.05',opacity:1},{scale:'1'}],{duration:190})
  }
  raceProgress.style.transform='scaleX('+r.s/LENGTH+')'
}
const fields=['s','offset','speed','slide','steer','air','phase'] as const
function frame(now:number){
  const dt=last?Math.max(0,(now-last)/1000):0
  last=now
  if(mode==='run')worldTime+=Math.min(.15,dt)
  if(mode==='run'){
    acc+=Math.min(.15,dt)
    while(acc>=step&&!r.finished){
      const tickEnd=now-(acc-step)*1000
      if(events.length&&events[0].stamp<=tickEnd)active=events.shift()!.state
      Object.assign(previous,r)
      advance(r,{...active,jump:pending},step)
      pending=false
      ticks++;acc-=step
      if(ticks%4===0||r.finished)attempts.push(recordPose(r))
    }
    if(r.finished)finish()
    else{showHud();if(enabled)audio?.play(r)}
  }
  const shown={...r}
  if(mode==='run')for(const k of fields)if(k!=='phase'||previous.phase<=r.phase)shown[k]=previous[k]+(r[k]-previous[k])*acc/step
  const opponent=mode==='run'&&ghost.checked?ghostPose(best,shown.time):undefined
  if(mode==='run')engine.draw(shown,worldTime,Math.min(.1,dt),mode,opponent,mirror.checked,reduced.checked,active.tuck)
  requestAnimationFrame(frame)
}
function fail(s:string){el('error').textContent=s;el('error').hidden=false}
async function startGame(){
  engine=setupScene(canvas)
  setMode('menu')
  await engine.ready
  start.disabled=false;start.querySelector('span')!.textContent='Start run'
  requestAnimationFrame(frame)
}
startGame().catch(()=>fail('Could not load the coast. Refresh to retry.'))
