import {road} from './route.ts'

export type Controls = {steer: number, slide: boolean, jump: boolean, tuck: boolean}
export type Ride = {
  s: number, offset: number, speed: number, time: number, score: number,
  steer: number, slide: number, drift: number, air: number, phase: number,
  finished: boolean, message: string, messageTime: number,
  impacts: number, landings: number, recovery: number, slidePoints: number,
  jumpHeld: boolean, jumpCooldown: number, flight: number, missed: boolean
}

const finish = 300
const rail = 4.42 // metres from centre, leaving room for the board and shoulders
const gravity = 9.81
const clamp = (v:number, a:number, b:number) => Math.max(a, Math.min(b,v))
const damp = (a:number,b:number,k:number,dt:number) => a+(b-a)*(1-Math.exp(-k*dt))

export function initial(): Ride {
  return {
    s:0, offset:0, speed:9, time:0, score:0,
    steer:0, slide:0, drift:0, air:0, phase:0,
    finished:false, message:'', messageTime:0,
    impacts:0, landings:0, recovery:0, slidePoints:0,
    jumpHeld:false, jumpCooldown:0, flight:0, missed:false
  }
}

function announce(r:Ride, text:string) {
  r.message=text
  r.messageTime=1.05
}

function bankSlide(r:Ride) {
  const bonus=Math.floor(r.slidePoints/5)*5
  if(bonus>=25) {
    r.score+=bonus
    announce(r,'Powerslide +'+bonus)
  }
  r.slidePoints=0
}

function startFlip(r:Ride) {
  const crest=r.s>=192 && r.s<=212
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
  const push=airborne?0:clamp((18-r.speed)*.32,0,3.1)
  const drag=(tucked ? .00165 : .00345)*r.speed*r.speed
  const drive=gravity*grade+push+(tucked ? .86 : 0)-drag
  const brake=braking?5.1:0
  const scrub=airborne?0:Math.abs(r.steer)*.44
  r.speed=clamp(r.speed+(drive-brake-scrub)*dt,6.5,25.6)

  // Frenet frame: bends pull the rider toward the outside edge. Carving
  // counters that pull, a slide makes a tighter turn at the cost of speed.
  const lateralLimit=.225*r.speed+.85
  const outward=curve*r.speed*r.speed*(braking ? .20 : .43)
  const target=turn*lateralLimit*(braking?1.15:1)-outward
  if(r.recovery>.28) {
    r.drift=damp(r.drift,-Math.sign(r.offset)*3.3,9,dt)
  } else if(airborne) {
    r.drift=damp(r.drift,target,.8,dt)
  } else {
    r.drift=damp(r.drift,target,braking?4.1:8.2,dt)
  }

  const forward=Math.sqrt(Math.max(1,r.speed*r.speed-r.drift*r.drift))
  const progress=forward/(1-curve*r.offset)
  // Fractional final tick prevents identical times from quantizing to 8 ms.
  const h=Math.min(dt,(finish-r.s)/progress)
  r.time+=h
  r.offset+=r.drift*h
  r.s+=progress*h

  if(Math.abs(r.offset)>=rail) {
    r.offset=Math.sign(r.offset)*rail
    r.drift=-Math.sign(r.offset)*3.3
    r.recovery=.72
    r.speed=Math.max(6.5,r.speed*.64)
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
