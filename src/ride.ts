import {road, LENGTH as finish, gates, crests} from './route.ts'

export type Controls = {steer: number, slide: boolean, jump: boolean, tuck: boolean}
export type Ride = {
  hits: number, combo: number, boost: number,
  s: number, offset: number, speed: number, time: number, score: number,
  steer: number, slide: number, drift: number, air: number, phase: number,
  finished: boolean, message: string, messageTime: number,
  impacts: number, landings: number, recovery: number, slidePoints: number,
  jumpHeld: boolean, jumpCooldown: number, flight: number, missed: boolean
}

const rail = 4.42 // metres from centre, leaving room for the board and shoulders
const gravity = 9.81
const clamp = (v:number, a:number, b:number) => Math.max(a, Math.min(b,v))
const damp = (a:number,b:number,k:number,dt:number) => a+(b-a)*(1-Math.exp(-k*dt))

export function initial(): Ride {
  return {
    hits:0, combo:0, boost:0,
    s:0, offset:0, speed:12, time:0, score:0,
    steer:0, slide:0, drift:0, air:0, phase:0,
    finished:false, message:'', messageTime:0,
    impacts:0, landings:0, recovery:0, slidePoints:0,
    jumpHeld:false, jumpCooldown:0, flight:0, missed:false
  }
}

function announce(r:Ride, text:string) {
  r.message=text
  r.messageTime=.87
}

// Charge is spent on the ground while riding freely. Chaining clean
// actions extends the burst briefly without allowing an unlimited reserve.
function charge(r:Ride,seconds:number){
  r.boost=Math.min(1.8,r.boost+seconds)
}

function crossGate(r:Ride,oldS:number,oldX:number){
  for(const gate of gates){
    if(gate.s<=oldS) continue
    if(gate.s>r.s) break
    // Judge the exact crossing so a last-second carve counts the same at any FPS.
    const atLine=oldX+(r.offset-oldX)*(gate.s-oldS)/(r.s-oldS)
    const error=Math.abs(atLine-gate.x)
    if(error<=1.65){
      r.hits++
      r.combo++
      const clean=error<.52
      const award=100+Math.min(5,r.combo-1)*25+(clean?50:0)
      r.score+=award
      charge(r,(clean?.64:.39)+Math.min(5,r.combo-1)*.065)
      announce(r,(clean?'Perfect':'Gate')+' +'+award)
    }else{
      r.combo=0
      r.boost=0
      r.speed=Math.max(7,r.speed*.91)
      announce(r,'Gate missed')
    }
    break
  }
}

function bankSlide(r:Ride) {
  const bonus=Math.floor(r.slidePoints/5)*5
  if(bonus>=25) {
    r.score+=bonus
    charge(r,Math.min(1.1,bonus*.013))
    announce(r,'Powerslide +'+bonus)
  }
  r.slidePoints=0
}

function startFlip(r:Ride) {
  const crest=crests.some(c=>Math.abs(r.s-c)<=10)
  // Pick an initial vertical impulse in the road frame. At the crest
  // the drop on the far side gives a longer window to catch the board.
  r.flight=crest?1.08:0.82
  r.missed=false
  r.phase=0
}

function land(r:Ride) {
  r.air=0
  r.phase=0
  r.jumpCooldown=.18
  if(!r.missed) {
    r.landings++
    if(r.flight>1) {
      r.score+=300
      charge(r,1.15)
      announce(r,'Crest flip +300')
    } else {
      r.score+=150
      announce(r,'Kickflip +150')
    }
  }
  r.flight=0
}

// One call per fixed simulation tick (1/120 s), independent of drawing.
export function advance(r:Ride, input:Controls, dt:number):void {
  if(r.finished || !(dt>0)) return
  r.messageTime=Math.max(0,r.messageTime-dt)
  r.recovery=Math.max(0,r.recovery-dt)
  r.jumpCooldown=Math.max(0,r.jumpCooldown-dt)

  const {curve,grade}=road(r.s)
  const turn=clamp(input.steer,-1,1)
  if(input.jump && !r.jumpHeld && !r.flight && !r.recovery && !r.jumpCooldown) startFlip(r)
  r.jumpHeld=input.jump
  const airborne=r.flight>0
  const braking=input.slide && !airborne && !r.recovery
  const tucked=input.tuck && !airborne && !braking && !r.recovery

  // Let the skater yaw across the line while braking. The signed pose
  // stays stable even when the road straightens and the key is still held.
  const side=Math.sign(turn)||Math.sign(r.slide)||Math.sign(curve)||1
  r.slide=damp(r.slide,braking?side:0,airborne?18:9,dt)
  r.steer=damp(r.steer,turn,airborne?5:12,dt)

  // Push at low speed, coast on gravity, trade air resistance against tuck.
  const boostActive=r.boost>0 && !airborne && !braking && !r.recovery
  r.boost=Math.max(0,r.boost-dt*(boostActive?1:.28))
  const push=airborne?0:clamp((19-r.speed)*.38,0,3.4)
  const drag=(tucked ? .00165 : .00345)*r.speed*r.speed
  const dragAtSpeed=Math.max(0,r.speed-24)*(boostActive?.15:.95)
  const drive=gravity*grade+push+(tucked?1.2:0)+(boostActive?6.9:0)-drag-dragAtSpeed
  const brake=braking?5.5:0
  const scrub=airborne?0:Math.abs(r.steer)*.44
  r.speed=clamp(r.speed+(drive-brake-scrub)*dt,7,32)

  // Frenet frame: bends pull the rider toward the outside edge. Carving
  // counters that pull, a slide makes a tighter turn at the cost of speed.
  const lateralLimit=.186*r.speed+2.15
  const outward=clamp(curve*r.speed*r.speed*(braking?.11:.255),-3.4,3.4)
  const target=turn*lateralLimit*(braking?1.24:1)-outward
  if(r.recovery>.28) {
    r.drift=damp(r.drift,-Math.sign(r.offset)*3.3,9,dt)
  } else if(airborne) {
    r.drift=damp(r.drift,target*.46,2.8,dt)
  } else {
    r.drift=damp(r.drift,target,braking?6.5:11,dt)
  }

  const forward=Math.sqrt(Math.max(1,r.speed*r.speed-r.drift*r.drift))
  const progress=forward/(1-curve*r.offset)
  // Fractional final tick prevents identical times from quantizing to 8 ms.
  const h=Math.min(dt,(finish-r.s)/progress)
  const oldS=r.s,oldX=r.offset
  r.time+=h
  r.offset+=r.drift*h
  r.s+=progress*h

  crossGate(r,oldS,oldX)
  if(Math.abs(r.offset)>=rail) {
    r.offset=Math.sign(r.offset)*rail
    r.drift=-Math.sign(r.offset)*3.3
    r.recovery=.72
    r.speed=Math.max(7,r.speed*.64)
    r.combo=0
    r.boost=0
    r.impacts++
    r.slidePoints=0
    r.missed=airborne
    announce(r,'Rail hit')
  } else if(braking) {
    // Score distance across an actual turn, never time spent holding a key.
    const gripTurn=clamp(Math.abs(curve)*85,0,1)
    const carve=Math.max(0,turn*Math.sign(curve))
    r.slidePoints+=gripTurn*carve*r.speed*h*8
  } else if(r.slidePoints>0) bankSlide(r)

  if(airborne) {
    r.phase+=h/r.flight
    if(r.phase>=1) land(r)
    else r.air=.5*gravity*r.flight*r.flight*r.phase*(1-r.phase)
  }
  if(r.s>=finish-1e-8) {
    r.s=finish
    bankSlide(r)
    r.finished=true
  }
}
