// Coast dressing is baked once in short strips. One shared material and one
// indexed buffer per strip keep the main and reflection cameras inexpensive.
import * as THREE from 'three'
import { road } from './route.ts'

const {sin,cos,abs,PI,exp,pow,max,min}=Math
const TAU=2*PI
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const clamp=(x:number)=>max(0,min(1,x))
const smooth=(a:number,b:number,x:number)=>{
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
type V=THREE.Vector3
const vec=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
const up=vec(0,1,0)
const sun=vec(-.55,.78,.31).normalize()
const col=(rgb:number)=>new THREE.Color(rgb)
type C=THREE.Color
const tint=(a:C,k:number)=>a.clone().multiplyScalar(k)
const blend=(a:C,b:C,k:number)=>a.clone().lerp(b,clamp(k))
const add=(p:V,x:number,y:number,z:number)=>vec(p.x+x,p.y+y,p.z+z)
const side=(s:number)=>{const y=road(s).yaw;return vec(cos(y),0,sin(y))}
function at(s:number,u:number,h=0){
  const r=road(s)
  return vec(r.x+cos(r.yaw)*u,r.y+h,r.z+sin(r.yaw)*u)
}
const beaconS=281
const coastalPoint=(s:number)=>exp(-pow((s-beaconS)/17,2))
const bluff=(s:number)=>10+2.3*sin(s*.071)+.85*cos(s*.137)+15*coastalPoint(s)
function elevation(s:number,u:number){
  if(u<0){
    const d=max(0,-u-5.7)
    const hill=.47+.135*sin(.072*s+.19*d)+.11*cos(s*.128-.09*d)+.1*sin(.033*s)
    return -.052+d*hill*smooth(0,2,d)+.21*sin(d*1.03+s*.51)*smooth(0,3,d)
  }
  const d=max(0,u-5.9)
  const top=-.052-d*(.19+.11*sin(.07*s)+.07*cos(.24*s))*(1-.92*coastalPoint(s))
  const cliff=bluff(s)
  const t=smooth(cliff,38,u)
  return mix(top,-70-road(s).y,Math.sqrt(t)) + sin(s*.5+u*.8)*sin(t*PI)
}
const ground=(s:number,u:number,h=0)=>at(s,u,elevation(s,u)+h)

// Indexed geometry with vertex-baked stylized lighting. Surfaces are two-sided
// so the foliage and narrow roadside ribbons read in the puddle reflection too.
class Strip {
  positions:number[]=[]
  colors:number[]=[]
  indices:number[]=[]
  vertex(p:V,c:C){
    this.positions.push(p.x,p.y,p.z)
    this.colors.push(c.r,c.g,c.b)
    return this.positions.length/3-1
  }
  quad(a:number,b:number,c:number,d:number){
    this.indices.push(a,b,d,b,c,d)
  }
  face(a:V,b:V,c:V,d:V,fill:C){
    this.quad(this.vertex(a,fill),this.vertex(b,fill),this.vertex(c,fill),this.vertex(d,fill))
  }
  // Local radial basis works for inclined trunks, horizontal crossbars and wires.
  rod(a:V,b:V,ra:number,rb:number,fill:C,n=6,cap=false){
    const axis=b.clone().sub(a).normalize()
    const right=vec(0,0,0).crossVectors(axis,abs(axis.y)>.96?vec(0,0,1):up).normalize()
    const front=vec(0,0,0).crossVectors(axis,right)
    const start=this.positions.length/3
    for(let j=0;j<n;j++){
      const v=right.clone().multiplyScalar(cos(j*TAU/n)).addScaledVector(front,sin(j*TAU/n))
      const c=tint(fill,.72+.38*v.dot(sun))
      this.vertex(a.clone().addScaledVector(v,ra),c)
      this.vertex(b.clone().addScaledVector(v,rb),c)
      const i=start+j*2,k=start+((j+1)%n)*2
      this.quad(i,i+1,k+1,k)
    }
    if(cap)for(let j=1;j<n-1;j++)this.indices.push(start+1,start+1+2*j,start+3+2*j)
  }
  mesh(mat:THREE.Material){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return new THREE.Mesh(g,mat)
  }
}

function rng(seed:number){
  let n=seed>>>0
  return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}
}

const wood=col(0x745843),heart=col(0x183f42), leafShade=col(0x146449)
const leafMid=col(0x4c9a3d),leafTop=col(0xa2ce48)
const fieldLight=col(0xaccf54),fieldDark=col(0x518e3e),fieldShade=col(0x27624b)
const rock=col(0x607782),chalk=col(0xced3b3)
const ink=col(0x192f44),steel=col(0x738a9d),white=col(0xfffdf0),gold=col(0xffb41f)
const rodGrey=col(0x95a8bb),orange=col(0xe7691d)
type Tree={s:number,u:number,h:number,seed:number}
function trees(){
  const random=rng(901)
  const list:Tree[]=[]
  for(let row=0;row<3;row++){
    for(let s=-33;s<380;s+=7+row*3+random()*10){
      const u=-(row===0?8.8+random()*3.8:row===1?14+random()*6:23+random()*9)
      if(row===0&&s>0&&s<45)continue
      list.push({s,u,h:4.6+random()*3+row*.65,seed:random()*1e7})
    }
  }
  // Deliberate framing on the first run and a break in the trees at the beacon.
  list.push({s:8.1,u:-9.8,h:6.6,seed:987},{s:26,u:-11,h:7.4,seed:2165})
  for(const s of [38,76,150,206,332])list.push({s,u:7.7,h:3.3+random()*.9,seed:s*971})
  return list
}

// Lobed horizontal crowns with a dark underside and a sun-facing yellow rim.
function crown(b:Strip,p:V,w:number,h:number,d:number,seed:number,shade:C,light:C,n:number){
  const rand=rng(seed), a=rand()*TAU
  const base=b.vertex(add(p,0,-h*.63,0),tint(shade,.71))
  const tip=b.vertex(add(p,-w*.18,h,d*.12),light)
  for(let i=0;i<n;i++){
    const angle=i*TAU/n+a
    const x=cos(angle),z=sin(angle),r=.82+rand()*.32
    const c=.5-.38*x+.16*z
    b.vertex(add(p,x*w*r,-h*(.1+rand()*.32),z*d*r),tint(shade,.58+.54*c))
    b.vertex(add(p,x*w*.82*r,h*(.31+.42*rand()),z*d*.82*r),blend(shade,light,c*(.42+rand()*.58)))
    const y=base+2+2*i,k=base+2+2*((i+1)%n)
    b.indices.push(base,k,y,tip,y+1,k+1)
    b.quad(y,y+1,k+1,k)
  }
}

function pine(b:Strip,t:Tree){
  const q=rng(t.seed),o=ground(t.s,t.u,-.32)
  const size=t.h,tilt=.055+q()*.1,back=q()*.22-.11
  const knot=(y:number)=>add(o,size*(tilt*y+.038*sin(y*8)),size*y,back*y*size)
  const trunk=[0,.3,.54,.72,.91].map(knot)
  for(let i=1;i<trunk.length;i++)b.rod(trunk[i-1],trunk[i],size*(.05-.009*i),size*(.042-.009*i),wood)
  const light=blend(leafMid,leafTop,.21+.59*q())
  const shade=blend(heart,leafShade,q())
  const count=t.u < -18?6:10, a=q()*TAU
  for(let i=0;i<count;i++){
    const f=i/(count-1),level=.48+.42*f+q()*.07
    const branch=knot(level-.18)
    const angle=a+2.39*i
    const radius=(1-f*.9)*size*(.18+.13*q())
    const elbow=add(branch,radius*cos(angle)*.63,size*.052,radius*sin(angle)*.63)
    const tip=add(knot(level),radius*cos(angle)+size*.069,0,radius*sin(angle))
    b.rod(branch,elbow,.018*size,.011*size,wood,4)
    b.rod(elbow,tip,size*.012,size*.005,wood,4)
    const w=size*(.17+q()*.087)
    crown(b,tip,w,w*(.48+q()*.24),w*.84,t.seed+483*i,shade,tint(light,.67+f*.49),7)
    if(t.u>-18){
      for(let j=0;j<3;j++){
        const offset=j*2.1+angle
        const side=add(tip,cos(offset)*w*.74,w*(.06+q()*.24),sin(offset)*w*.62)
        crown(b,side,w*.5,w*.27,w*.44,t.seed+17*i+j,shade,tint(light,.62+.53*f),5)
      }
    }
  }
}
function terrain(b:Strip,start:number,end:number,forest:Tree[]){
  const candidates=forest.filter(t=>t.s>start-12&&t.s<end+12)
  for(const sign of [-1,1]){
    const widths=sign===-1?[5.03,5.4,5.8,6.35,7,8,9,10,11.5,13,15,17.5,20.5,24,28,33,39]:
      [5.03,5.4,5.8,6.35,7,8,9,10,11,13,15,17.5,20,23,27,32,38]
    let last:number[]=[]
    const count=Math.ceil((end-start)/1.25)
    for(let i=0;i<=count;i++){
      const s=mix(start,end,i/count),row:number[]=[]
      for(let j=0;j<widths.length;j++){
        const u=sign*widths[j]
        const noise=sin(s*.41+.7*u)*sin(s*.17-.81*u)+.52*cos(s*.14+u*.28)+.4*sin(u*1.23-s*1.45)
        let c=blend(fieldDark,fieldLight,.59+.31*noise)
        const drop=sign>0?smooth(bluff(s)-.65,bluff(s)+1.6,u):0
        if(drop>0)c=blend(c,blend(rock,chalk,noise*.34+.28),drop)
        let shade=0
        for(const t of candidates){
          const dz=s-t.s-t.h*.2,dx=u-t.u-t.h*.41
          const k=(dx*dx+dz*dz)/(t.h*t.h)
          if(k<.4)shade=max(shade,1-smooth(.065,.34,k+.022*noise))
        }
        c=blend(c,fieldShade,shade*(.86+.09*noise))
        c.multiplyScalar(1-.31*(1-smooth(5.03,5.9,abs(u))))
        row.push(b.vertex(ground(s,u),c))
        if(i&&j)b.quad(last[j-1],row[j-1],row[j],last[j])
      }
      last=row
    }
  }
}

function verge(b:Strip,start:number,end:number){
  const r=rng(7548+start*12)
  const green=col(0x368144),lime=col(0xcadd55),cyan=col(0x96beff),purple=col(0x6551cf)
  const grass=(p:V,length:number,count:number)=>{
    const tipColor=blend(leafMid,lime,r())
    const base=blend(leafShade,green,r())
    for(let i=0;i<count;i++){
      const y=length*(.6+r()*.85)
      const x=(r()-.5)*length,z=(r()-.5)*length
      const a=add(p,x,-.05,z),d=add(a,y*(.16+r()*.22),0,(r()-.5)*y*.36)
      const t=add(a,y*(r()-.23),y,(r()-.6)*y*.64)
      b.indices.push(b.vertex(a,base),b.vertex(d,base),b.vertex(t,tipColor))
    }
  }
  for(let s=start;s<end;s+=.14+r()*.23){
    grass(ground(s,-5.70-r()*1.75),.14+r()*.31,4)
    grass(ground(s,5.5+r()*1.24),.1+r()*.21,3)
    grass(ground(s,-7.5-r()*7),.32+r()*.4,4)
  }
  for(let s=start;s<end;s+=1.7+r()*3.15){
    const pos=ground(s,-6.52-r()*2.7)
    const scale=.47+r()*.93
    // Glaucous boulders and cut stone tucked into the bank.
    if(r()<.43){
      const tintStone=blend(rock,chalk,.36+.41*r())
      crown(b,pos,scale,scale*1.15,scale*1.54,1e5*r(),ink,tintStone,6)
      crown(b,add(pos,.22,-.07,.84),scale*.87,scale*.75,scale*.76,1e5*r(),rock,tintStone,5)
    }else{
      const flower=r()>.5
      const count=3+Math.floor(3*r())
      for(let k=0;k<count;k++){
        const p=add(pos,.38*r(),-.03,k*.58)
        crown(b,p,scale*.71,scale*.85,scale*.72,1e6*r(),leafShade,blend(leafMid,leafTop,r()),6)
        if(flower){
          for(let j=0;j<5;j++){
            const a=r()*TAU,radius=scale*(.3+r()*.24),v=.11+r()*.085
            const bud=add(p,radius*cos(a),scale*(.64+r()*.17),radius*sin(a))
            crown(b,bud,v,v*.98,v,1e4*r(),purple,blend(cyan,white,r()*.58),5)
          }
        }
      }
    }
  }
  for(let i=0;i<end-start;i++){
    const s=start+(end-start)*r(),u=-5.54-r()*1.3
    const color=r()<.33?gold:white
    for(let j=0;j<6;j++){
      const p=ground(s+r()*.63,u-r()*.5,.23+r()*.14)
      const w=.03+r()*.04
      b.indices.push(b.vertex(add(p,-w,-w*.36,0),color),b.vertex(add(p,w,-w*.36,0),color),b.vertex(add(p,0,w,0),color))
    }
  }
}

function guard(b:Strip,start:number,end:number){
  const bands:[number,number,C][]=[
    [5.43,.46,steel],[5.31,.50,rodGrey],[5.31,.57,white],
    [5.38,.63,steel],[5.31,.7,rodGrey],[5.31,.78,white],[5.46,.78,rodGrey]
  ]
  let prev:number[]=[]
  const n=Math.ceil((end-start)/1.8)
  for(let i=0;i<=n;i++){
    const s=mix(start,end,i/n),row=bands.map(([u,h,c])=>b.vertex(at(s,u,h),c))
    if(i)for(let j=1;j<row.length;j++)b.quad(prev[j-1],row[j-1],row[j],prev[j])
    prev=row
  }
  for(let s=Math.ceil(start/4)*4;s<end;s+=4){
    b.rod(at(s,5.48,-.21),at(s,5.48,.73),.077,.071,rodGrey,5)
    if(s%12===0){
      b.rod(at(s,5.41,.77),at(s,5.41,.964),.029,.029,steel,4)
      const f=side(s),back=at(s,5.41,.954)
      const toward=vec(-f.z,0,f.x)
      b.rod(back,back.clone().addScaledVector(toward,.08),.109,.107,steel,9,true)
      b.rod(back.clone().addScaledVector(toward,.081),back.clone().addScaledVector(toward,.091),.088,.088,gold,9,true)
    }
    if(s%8===0){
      b.rod(at(s,-5.37,-.15),at(s,-5.37,.73),.055,.047,white,5)
      b.rod(at(s,-5.37,.73),at(s,-5.37,.91),.047,.047,orange,5)
      b.rod(at(s,-5.37,.91),at(s,-5.37,.95),.047,.047,white,5,true)
    }
  }
}

function chevron(b:Strip,s:number,u:number){
  const h=1.56
  b.rod(at(s,u,-.23),at(s,u,h),.048,.048,steel,6)
  const frame=(x:number,y:number,depth=0)=>at(s-depth,u+x,h+y)
  const panel=(w:number,t:number,d:number,c:C)=>b.face(frame(-w,-t,d),frame(-w,t,d),frame(w,t,d),frame(w,-t,d),c)
  panel(.458,.543,0,ink)
  panel(.417,.497,.014,gold)
  const sign=u<0?1:-1,px=(x:number,y:number)=>frame(x*sign,y,.024)
  for(let i=-1;i<2;i+=2)b.face(px(-.318,i*.427),px(-.018,i*.427),px(.296,0),px(-.004,0),ink)
}

function utility(b:Strip,s:number){
  const arm=(d:number,x:number,h:number)=>at(d,-6.42+x,8.25+h)
  const beam=col(0x4a5266)
  b.rod(at(s,-6.42,-.6),at(s,-6.42,8.63),.153,.092,rodGrey,8,true)
  b.rod(arm(s,-1.36,0),arm(s,1.36,0),.075,.075,beam,4)
  b.rod(arm(s,-1,0),arm(s,0,-1.02),.027,.027,beam,4)
  b.rod(arm(s,1,0),arm(s,0,-1.02),.027,.027,beam,4)
  b.rod(at(s,-6.42,.41),at(s,-6.42,1.6),.16,.158,ink,8)
  for(let i=0;i<3;i++)b.rod(at(s,-6.42,.52+i*.39),at(s,-6.42,.68+i*.39),.16,.16,gold,8)
  for(const [x,h] of [[-1.21,.22],[0,.79],[1.21,.22]]){
    b.rod(arm(s,x,0),arm(s,x,h),.057,.059,beam,5,true)
    b.rod(arm(s,x,h-.119),arm(s,x,h-.02),.092,.092,rodGrey,6)
    if(s+31>380) continue
    const start=arm(s,x,h),end=arm(s+31,x,h)
    let prev=start
    for(let i=1;i<=12;i++){
      const t=i/12,p=start.clone().lerp(end,t)
      p.y-=4*t*(1-t)*(.87+h*.33)
      b.rod(prev,p,.023,.023,ink,3)
      prev=p
    }
  }
}
function beacon(b:Strip){
  const p=ground(beaconS,17,-.92)
  const coral=col(0xe6442d),glass=col(0x488aa0)
  function layer(y:number,h:number,r:number,r2:number,c:C){
    b.rod(add(p,0,y,0),add(p,0,y+h,0),r,r2,c,16,true)
  }
  layer(0,1.69,3.85,3.3,steel)
  layer(1.67,8.74,2.26,1.54,white)
  layer(8.04,1.02,1.83,1.74,coral)
  layer(10.29,.44,1.53,2.17,white)
  layer(10.73,.23,2.2,2.2,ink)
  layer(10.96,.63,1.38,1.38,coral)
  layer(11.59,1.47,1.23,1.23,glass)
  layer(13.06,1.15,1.66,.32,coral)
  layer(14.2,.88,.067,.057,ink)
  let prev=add(p,2.12,11.86,0)
  for(let j=1;j<=12;j++){
    const x=cos(j*TAU/12),z=sin(j*TAU/12)
    const top=add(p,2.12*x,11.86,2.12*z)
    b.rod(prev,top,.042,.042,ink,4)
    b.rod(top,add(top,0,-.92,0),.039,.039,ink,4)
    b.rod(add(p,1.24*x,11.53,1.24*z),add(p,1.24*x,13.07,1.24*z),.071,.071,coral,4)
    prev=top
  }
  for(let j=0;j<3;j++){
    const y=3+j*2.05,z=2.17-j*.15
    b.face(add(p,-.22,y,z),add(p,.22,y,z),add(p,.22,y+.84,z-.03),add(p,-.22,y+.84,z-.03),ink)
  }
}

export function createLand():THREE.Group{
  const group=new THREE.Group()
  group.name='Sundrenched headlands'
  const forest=trees()
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})
  for(let start=-40;start<380;start+=60){
    const end=start+60,b=new Strip()
    terrain(b,start,end,forest)
    guard(b,start,end)
    for(const t of forest)if(t.s>=start&&t.s<end)pine(b,t)
    verge(b,start,end)
    for(let s=-23;s<380;s+=31)if(s>=start&&s<end)utility(b,s)
    for(const centre of [56,141,245])for(const delta of [-8,1,10]){
      const s=centre+delta
      if(s>=start&&s<end)chevron(b,s,centre===141?5.96:-5.96)
    }
    if(beaconS>=start&&beaconS<end)beacon(b)
    const strip=b.mesh(material)
    strip.name='Headland '+start
    group.add(strip)
  }
  return group
}
