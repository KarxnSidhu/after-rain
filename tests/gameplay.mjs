import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initial,advance} from '../src/ride.ts'
import {road,LENGTH,gates,crests,QUALIFY} from '../src/route.ts'

const dt=1/120
const neutral={steer:0, tuck:false, slide:false, jump:false}

function run(commands) {
  const r=initial()
  for(let i=0;!r.finished && i<120*150;i++) {
    const previous=r.s
    advance(r,{...neutral,...commands(r,i)},dt)
    assert.ok(r.s>previous && r.s<=LENGTH)
    assert.ok(Math.abs(r.offset)<=4.42)
    assert.ok(r.air>=0 && r.phase>=0 && r.phase<1)
    assert.ok(r.speed>0 && r.speed<=32)
  }
  assert.equal(r.s,LENGTH)
  assert.ok(r.finished)
  return r
}

// A closed-loop reference driver aims one gate ahead and corrects
// the line at a human interval. The player's actual button input is digital.
function chase(tuck=true) {
  // Simulate reacting 6.67 times per second with a discrete left/right key.
  let steer=0
  return (r,i)=>{
    if(i%18===0){
      const desired=gates.find(g=>g.s>r.s)?.x??0
      const error=desired-r.offset-r.drift*.09
      steer=Math.abs(error)>.52?Math.sign(error):0
    }
    return {steer,tuck}
  }
}

test('the road has no teleport gaps and steering signs alternate across nine bends',()=>{
  let prior=road(0)
  for(let i=1;i<=4*1060;i++){
    const next=road(i/4)
    const ds=Math.hypot(next.x-prior.x,next.y-prior.y,next.z-prior.z)
    assert.ok(Math.abs(ds-.25)<.001)
    assert.ok(Math.abs(next.yaw-prior.yaw)<.01)
    assert.ok(Math.abs((next.yaw-prior.yaw)*4-prior.curve)<.001)
    assert.ok(next.grade>=.07&&next.grade<=.18)
    assert.ok(Math.abs(next.yaw)<=.64)
    prior=next
  }
  for(const [i,apex] of [67,151,254,345,457,560,653,748,841].entries()){
    assert.equal(Math.sign(road(apex).curve),i%2===0?1:-1)
  }
  for(const [i,g] of gates.entries()){
    assert.ok(g.s<LENGTH && Math.abs(g.x)+1.65<4.42)
    if(i)assert.ok(g.s-gates[i-1].s>=40)
  }
})

test('steer on takeoff, hold jump and land only once',()=>{
  const r=initial()
  for(let i=0;i<160;i++) {
    advance(r,{...neutral,jump:true,steer:i<22?1:0},dt)
    if(i===20) {
      assert.ok(r.air>0 && r.steer>0 && r.offset>0)
      assert.equal(r.score,0)
    }
  }
  assert.equal(r.phase,0)
  assert.equal(r.landings,1)
  assert.equal(r.score,150)
  assert.equal(r.message,'Kickflip +150')
  assert.ok(r.messageTime>0)
  advance(r,neutral,dt)
  advance(r,{...neutral,jump:true},dt)
  assert.ok(r.phase>0)
  for(let i=0;i<100;i++)advance(r,neutral,dt)
  assert.equal(r.landings,2)
  assert.equal(r.score,300)
})

test('crest flip gets the extended arc and lands once for double points',()=>{
  for(const crest of crests){
  const r={...initial(),s:crest,speed:22}
  advance(r,{...neutral,jump:true},dt)
  for(let i=0;i<110;i++)advance(r,{...neutral,jump:i===20},dt)
  assert.ok(r.air>0)
  assert.equal(r.score,0)
  for(let i=0;i<22;i++)advance(r,neutral,dt)
  assert.equal(r.landings,1)
  assert.equal(r.score,300)
  assert.equal(r.message,'Crest flip +300')
  assert.ok(r.boost>1)
  }
})

test('striking a rail midair cancels the trick and recovers inward',()=>{
  const r={...initial(),speed:25,offset:4.4,drift:5}
  advance(r,{...neutral,jump:true,steer:1},dt)
  assert.equal(r.impacts,1)
  assert.ok(r.speed<17 && r.drift<0)
  for(let i=0;i<110;i++)advance(r,neutral,dt)
  assert.ok(r.offset<3.5)
  assert.equal(r.impacts,1)
  assert.equal(r.recovery,0)
  assert.equal(r.phase,0)
  assert.equal(r.score,0)
})

test('a controlled slide slows down and banks its points once on release',()=>{
  const r={...initial(),s:48,speed:20}
  for(let i=0;i<48;i++)advance(r,{...neutral,slide:true,steer:1},dt)
  assert.ok(r.slide>.75 && r.speed<19)
  assert.equal(r.score,0)
  assert.ok(r.slidePoints>25)
  advance(r,neutral,dt)
  assert.ok(r.boost>0)
  const award=r.score
  assert.ok(award>=25)
  assert.match(r.message,/Powerslide/)
  for(let i=0;i<45;i++)advance(r,neutral,dt)
  assert.equal(r.score,award)
  assert.equal(r.slidePoints,0)
})

test('a clean digital racing line beats coasting and grinding either rail',()=>{
  const race=run(chase())
  const coast=run(()=>neutral)
  assert.equal(race.hits,gates.length)
  assert.equal(race.combo,race.hits)
  assert.ok(coast.hits<QUALIFY)
  const held=run(()=>({tuck:true}))
  assert.ok(held.hits<QUALIFY)
  assert.equal(run(chase(false)).hits,gates.length)
  assert.ok(race.time<coast.time && race.time<held.time)
  assert.ok(race.speed*3.6>=80)
  assert.equal(race.impacts,0)
  for(const steer of [-1,1]) {
    const scrape=run(()=>({steer,tuck:true}))
    assert.ok(scrape.time>race.time && scrape.impacts>0)
  }
})

test('finish time uses the exact crossing, finished states freeze and new runs reset',()=>{
  const r={...initial(),s:LENGTH-.02,speed:20}
  advance(r,neutral,dt)
  assert.ok(r.finished && r.time>0 && r.time<dt)
  const finished=structuredClone(r)
  advance(r,{...neutral,jump:true},dt)
  assert.deepEqual(r,finished)
  const restarted=initial()
  assert.equal(restarted.s,0)
  assert.equal(restarted.finished,false)
  assert.equal(restarted.score,0)
  assert.equal(restarted.messageTime,0)
  assert.equal(restarted.jumpHeld,false)
})

// Feed the same sequence into simulation ticks grouped at different display rates.
function replay(hz) {
  const ride=initial(), trace=[]
  let carry=0, tick=0
  for(let frame=0;frame<60*hz && !ride.finished;frame++) {
    carry+=120
    while(carry>=hz && !ride.finished) {
      carry-=hz
      const steer=tick>=350 && tick<415?1:tick>=837 && tick<940?-1:0
      advance(ride,{steer,tuck:true,slide:tick>=350 && tick<415,jump:tick===82 || tick===1133},dt)
      trace.push([ride.s,ride.speed,ride.offset,ride.phase,ride.score,ride.impacts,ride.hits,ride.combo,ride.boost,ride.finished])
      tick++
    }
  }
  assert.ok(ride.finished && ride.score>=150)
  return trace
}
test('same input ticks under 30, 60, 120 and 144 Hz produce identical traces',()=>{
  const base=replay(120)
  for(const hz of [30,60,144])assert.deepEqual(replay(hz),base)
})

test('centre scores once, streak builds, a miss drops charge and resets combo',()=>{
  const r={...initial(),s:gates[0].s-.01,offset:gates[0].x}
  advance(r,neutral,dt)
  assert.equal(r.hits,1)
  assert.equal(r.combo,1)
  assert.equal(r.score,150)
  for(let i=0;i<20;i++)advance(r,neutral,dt)
  assert.equal(r.score,150)
  const charged=r.speed
  r.s=gates[1].s-.01
  r.offset=gates[1].x+1.5
  advance(r,neutral,dt)
  assert.equal(r.hits,2)
  assert.equal(r.combo,2)
  assert.equal(r.score,275)
  assert.ok(r.boost>0)
  r.s=gates[2].s-.01
  r.offset=gates[2].x+1.75
  advance(r,neutral,dt)
  assert.equal(r.hits,2)
  assert.equal(r.combo,0)
  assert.equal(r.boost,0)
  assert.ok(r.speed<charged)
})
