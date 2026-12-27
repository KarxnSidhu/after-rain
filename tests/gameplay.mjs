import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initial,advance} from '../src/ride.ts'
import {road} from '../src/route.ts'

const dt=1/120
const neutral={steer:0, tuck:false, slide:false, jump:false}

function run(commands) {
  const r=initial()
  for(let i=0;!r.finished && i<120*60;i++) {
    const previous=r.s
    advance(r,{...neutral,...commands(r,i)},dt)
    assert.ok(r.s>previous && r.s<=300)
    assert.ok(Math.abs(r.offset)<=4.42)
    assert.ok(r.air>=0 && r.phase>=0 && r.phase<1)
    assert.ok(r.speed>0 && r.speed<=25.6)
  }
  assert.equal(r.s,300)
  assert.ok(r.finished)
  return r
}

// A closed-loop reference driver nudges inward on a bend, then corrects
// toward the middle of the road. The player's actual button input is digital.
function chase(r) {
  const desired=road(r.s+2).curve*120
  const error=desired-r.offset-r.drift*.14
  return {steer:Math.abs(error)>.34?Math.sign(error):0,tuck:true}
}

test('the road has no teleport gaps and steering signs match both bends',()=>{
  let prior=road(0)
  for(let i=1;i<=1200;i++){
    const next=road(i/4)
    const ds=Math.hypot(next.x-prior.x,next.y-prior.y,next.z-prior.z)
    assert.ok(Math.abs(ds-.25)<.001)
    assert.ok(Math.abs(next.yaw-prior.yaw)<.01)
    assert.ok(Math.abs((next.yaw-prior.yaw)*4-prior.curve)<.001)
    prior=next
  }
  assert.ok(road(56).curve>0)
  assert.ok(road(141).curve<0)
})

test('steer on takeoff, hold jump and land only once',()=>{
  const r=initial()
  for(let i=0;i<200;i++) {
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
  for(let i=0;i<110;i++)advance(r,neutral,dt)
  assert.equal(r.landings,2)
  assert.equal(r.score,300)
})

test('crest flip gets the extended arc and lands once for double points',()=>{
  const r={...initial(),s:205,speed:22}
  advance(r,{...neutral,jump:true},dt)
  for(let i=0;i<110;i++)advance(r,{...neutral,jump:i===20},dt)
  assert.ok(r.air>0)
  assert.equal(r.score,0)
  for(let i=0;i<22;i++)advance(r,neutral,dt)
  assert.equal(r.landings,1)
  assert.equal(r.score,300)
  assert.equal(r.message,'Crest flip +300')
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
  const award=r.score
  assert.ok(award>=25)
  assert.match(r.message,/Powerslide/)
  for(let i=0;i<45;i++)advance(r,neutral,dt)
  assert.equal(r.score,award)
  assert.equal(r.slidePoints,0)
})

test('a clean digital racing line beats coasting and grinding either rail',()=>{
  const race=run(chase)
  const coast=run(()=>neutral)
  assert.ok(race.time<coast.time)
  assert.ok(race.speed*3.6>=80)
  assert.equal(race.impacts,0)
  for(const steer of [-1,1]) {
    const scrape=run(()=>({steer,tuck:true}))
    assert.ok(scrape.time>race.time && scrape.impacts>0)
  }
})

test('finish time uses the exact crossing, finished states freeze and new runs reset',()=>{
  const r={...initial(),s:299.98,speed:20}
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
      trace.push([ride.s,ride.speed,ride.offset,ride.phase,ride.score,ride.impacts,ride.finished])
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
