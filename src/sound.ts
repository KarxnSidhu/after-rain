import type {Ride} from './ride.ts'
// Filtered noise for wheel hiss, wind and sliding tyres. No recorded audio.
export function soundscape(){
  const ac=new AudioContext()
  const master=ac.createGain()
  master.gain.value=0
  master.connect(ac.destination)
  const wave=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate)
  const samples=wave.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
  function noise(freq:number, q:number){
    const src=ac.createBufferSource(), filter=ac.createBiquadFilter(), gain=ac.createGain()
    src.buffer=wave; src.loop=true; filter.type='bandpass'; filter.frequency.value=freq; filter.Q.value=q;gain.gain.value=0
    src.connect(filter).connect(gain).connect(master);src.start(0,Math.random()*2)
    return {src,filter,gain:gain.gain}
  }
  const wind=noise(450,.55), wheels=noise(900,2.5),skid=noise(3200,1.1),thump=noise(135,1)
  let touch=false,hits=0
  return {
    wake:()=>ac.resume().catch(()=>{}),
    mute:()=>master.gain.setTargetAtTime(0,ac.currentTime,.03),
    play(r:Ride){
      const t=ac.currentTime,pace=r.speed/26,onRoad=r.air<.02
      master.gain.setTargetAtTime(.42,t,.065)
      wind.gain.setTargetAtTime(.07+.24*pace*pace,t,.12)
      wheels.filter.frequency.setTargetAtTime(450+580*pace,t,.07)
      wheels.gain.setTargetAtTime(onRoad?.12+.22*pace:0,t,.022)
      skid.gain.setTargetAtTime(onRoad?Math.abs(r.slide)*.45:0,t,.053)
      if((!touch&&onRoad&&r.time>.1)||hits<r.impacts) {
        thump.gain.cancelScheduledValues(t)
        thump.gain.setValueAtTime(2,t)
        thump.gain.exponentialRampToValueAtTime(.001,t+.28)
      }
      hits=r.impacts;touch=onRoad
    }
  }
}
