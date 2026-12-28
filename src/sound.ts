import type {Ride} from './ride.ts'

// Continuous contact and air layers share their noise buffers with the short
// transients. All changes use the audio clock, including the two truck contacts.
export function soundscape(){
  const ac=new AudioContext()
  const master=ac.createGain()
  master.gain.value=0
  master.connect(ac.destination)

  function texture(stereo:boolean){
    const buffer=ac.createBuffer(stereo?2:1,ac.sampleRate*3,ac.sampleRate)
    for(let channel=0;channel<buffer.numberOfChannels;channel++){
      const samples=buffer.getChannelData(channel)
      let grit=.5
      for(let i=0;i<samples.length;i++){
        if(!stereo && Math.random()<185/ac.sampleRate)grit=.24+Math.random()**3*1.55
        samples[i]=(2*Math.random()-1)*(stereo?1:grit)
      }
    }
    return buffer
  }
  const air=texture(true),asphalt=texture(false)

  function voice(buffer:AudioBuffer,hz:number,q:number){
    const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain()
    src.buffer=buffer
    filter.type='bandpass'
    filter.frequency.value=hz
    filter.Q.value=q
    gain.gain.value=0
    src.connect(filter).connect(gain).connect(master)
    return {src,level:gain.gain,hz:filter.frequency}
  }

  function bed(buffer:AudioBuffer,hz:number,q:number){
    const v=voice(buffer,hz,q)
    v.src.loop=true
    v.src.start(0,Math.random()*2.7)
    return (t:number,frequency:number,level:number,rate:number,lag:number)=>{
      v.hz.setTargetAtTime(frequency,t,.055)
      v.level.setTargetAtTime(level,t,lag)
      v.src.playbackRate.setTargetAtTime(rate,t,.065)
    }
  }
  const wind=bed(air,320,.62),roll=bed(asphalt,115,.85)
  const grain=bed(asphalt,620,1.1),spray=bed(air,4200,1.4),slide=bed(asphalt,1700,.92)

  // Soft onset even for the clicks. A finite source releases the entire graph.
  function burst(t:number,from:number,to:number,q:number,level:number,rise:number,duration:number){
    const v=voice(air,from,q)
    v.hz.setValueAtTime(from,t)
    v.hz.exponentialRampToValueAtTime(to,t+duration)
    v.level.setValueAtTime(0,t)
    v.level.linearRampToValueAtTime(level,t+rise)
    v.level.exponentialRampToValueAtTime(.0001,t+duration)
    v.src.start(t,Math.random()*2)
    v.src.stop(t+duration+.015)
  }
  function trucks(t:number,delay:number,weight:number){
    for(let i=0;i<2;i++){
      const contact=t+i*delay,k=weight*(i ? .76 : 1)
      burst(contact,285,78,.85,1.9*k,.004,.19)
      burst(contact,1450,420,1,.46*k,.002,.078)
    }
  }

  let playing=false,wasAir=false,impacts=0,hits=0,boost=0,lastTime=-1,nextJoint=0
  return {
    wake:()=>ac.resume().catch(()=>{}),
    mute(){
      playing=false
      master.gain.setTargetAtTime(0,ac.currentTime,.019)
    },
    play(r:Ride){
      const t=ac.currentTime,s=r.s,pace=Math.min(1.12,r.speed/28)
      const airborne=r.air>.01,ground=airborne?0:1,skid=Math.abs(r.slide)
      const wet=.52+.25*Math.sin(s*.37)+.2*Math.sin(s*.84)
      const fast=Math.min(1,r.boost*3)
      const spin=.55+pace*.73
      if(!playing||r.time<lastTime){
        playing=true
        master.gain.setTargetAtTime(.48,t,.046)
        nextJoint=s+7
        wasAir=airborne
        impacts=r.impacts
        hits=r.hits
        boost=r.boost
      }
      wind(t,220+380*pace+125*fast,.044+.225*pace*pace+.045*fast,1,.13)
      roll(t,80+113*pace,ground*(.49+pace*.65)*(1-.42*skid),spin,.018)
      grain(t,295+525*pace,ground*(.13+.25*pace)*(1-.23*wet),spin,.021)
      spray(t,3550+790*wet,ground*wet*pace*(.077+.075*skid),1,.04)
      slide(t,1080+880*pace+240*Math.sin(s*1.44),ground*skid*(.33+.27*pace),spin,.032)

      if(r.impacts>impacts){
        burst(t,315,68,.79,2.65,.006,.39)
        burst(t,3100,690,2.1,.62,.003,.31)
        burst(t+.041,1330,540,5,.54,.003,.37)
      }else if(wasAir&&!airborne){
        trucks(t,.029,1)
        burst(t,3400,1450,.65,.23,.02,.33)
      }else if(!wasAir&&airborne){
        burst(t,590,190,.87,.86,.003,.113)
        burst(t,1900,4300,1,.11,.048,.26)
      }else if(s>=nextJoint&&ground){
        trucks(t,.64/Math.max(6,r.speed),.22+.09*wet)
      }
      if(s>=nextJoint)nextJoint=s+9+6*Math.sin(s*.77)**2
      if(r.hits>hits)burst(t,950,5350,1.35,.33,.064,.37)
      if(r.boost>boost+.075){
        burst(t,670,96,.63,.98,.092,.73)
        burst(t+.026,3220,510,.81,.21,.12,.58)
      }
      wasAir=airborne
      impacts=r.impacts
      hits=r.hits
      boost=r.boost
      lastTime=r.time
    }
  }
}
