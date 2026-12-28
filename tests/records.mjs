import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gates,LENGTH} from '../src/route.ts'
import {initial,advance} from '../src/ride.ts'
import {readBest,saveBest,recordPose,ghostPose} from '../src/records.ts'

function record(){
  const r=initial(),frames=[recordPose(r)]
  for(let tick=1;!r.finished && tick<8000;tick++){
    const aim=gates.find(g=>g.s>r.s)?.x??0
    const error=aim-r.offset-.1*r.drift
    advance(r,{steer:Math.abs(error)<.3?0:Math.sign(error),tuck:true,jump:tick===13,slide:false},1/120)
    if(tick%4===0||r.finished)frames.push(recordPose(r))
  }
  return {time:r.time,frames}
}
function storage(value){
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value})
}

test('all game controls, labels and HUD nodes referenced by the controller exist',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const controller=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8')
  const ids=[...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length)
  for(const m of controller.matchAll(/\bel(?:<\w+>)?\('([^']+)'\)/g)) assert.ok(ids.includes(m[1]),m[1])
})

test('round trip a real race and replay between its samples',()=>{
  const oldKey='veltrix.after-rain.aoi.1'
  const db=new Map([[oldKey,'legacy data']])
  storage({getItem:key=>db.get(key),setItem:(key,val)=>db.set(key,val)})
  assert.equal(readBest(),undefined)
  const run=record()
  assert.ok(saveBest(run))
  const loaded=readBest()
  assert.deepEqual(loaded,run)
  assert.equal(db.get(oldKey),'legacy data')
  assert.equal(db.size,2)
  assert.equal(ghostPose(loaded,run.time).s,LENGTH)
  assert.equal(ghostPose(loaded,1/60).s,run.frames[1][0]/2)
  assert.equal(ghostPose(loaded,run.time+.01),undefined)
})

test('discard malformed JSON, backwards progress, and incomplete races',()=>{
  const run=record()
  for(const raw of ['{',JSON.stringify({...run,frames:run.frames.slice(0,-1)}),JSON.stringify({...run,frames:run.frames.slice().reverse()})]){
    storage({getItem:()=>raw})
    assert.equal(readBest(),undefined)
  }
})
test('blocked storage retains a replayable in-memory run',()=>{
  function deny(){throw new Error('Storage unavailable')}
  storage({getItem:deny,setItem:deny})
  const race=record()
  assert.equal(readBest(),undefined)
  assert.equal(saveBest(race),false)
  assert.ok(ghostPose(race,1).s>0)
})
