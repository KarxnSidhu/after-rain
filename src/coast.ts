// Canvas mode for browsers without WebGL. Reuse the simulation, road table,
// and an atlas rendered from the original rider at different joint angles.
import {road} from './route.ts'
import type {Ride} from './ride.ts'
type Pose=Pick<Ride,'s'|'offset'|'steer'|'slide'|'air'|'phase'|'speed'>
const {cos,sin,min,max,abs,round}=Math
function picture(src:string){const im=new Image(); im.src='./'+src+'.webp';return im}
export function coast(canvas:HTMLCanvasElement){
  const c=canvas.getContext('2d',{alpha:false})!
  const sky=picture('sky'),title=picture('coast'),sheet=picture('motion')
  let w=0,h=0
  function fit(){
    const scale=min(1.6,devicePixelRatio,Math.sqrt(1600000/(canvas.clientWidth*canvas.clientHeight)))
    w=canvas.width=round(canvas.clientWidth*scale)
    h=canvas.height=round(canvas.clientHeight*scale)
  }
  fit()
  addEventListener('resize',fit)
  function fill(color:string,...xy:number[]){
    c.fillStyle=color;c.beginPath();c.moveTo(xy[0],xy[1])
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
    c.closePath();c.fill()
  }
  function ellipse(color:string,x:number,y:number,a:number,b:number){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill()
  }
  function draw(r:Ride,t:number,_dt:number,mode:string,g:Pose|undefined,mirror:boolean,reduced:boolean){
    c.fillStyle='#5fc9f9';c.fillRect(0,0,w,h)
    if(mode==='menu'&&title.naturalWidth){
      const s=max(w/1920,h/1080)*(reduced?1:1.01+.009*sin(t*.6))
      c.drawImage(title,(w-1920*s)*(w<h?.65:.5),(h-1080*s)*.5,1920*s,1080*s)
      return
    }
    const a=road(r.s),yaw=a.yaw+(road(r.s+12).yaw-a.yaw)*.35
    const focal=h*(w<h?.72:.95),horizon=h*.402,cam=w<h?4.1:4.45,eye=1.83+r.air*.2
    function at(s:number){
      const p=road(s),x=p.x-a.x,z=p.z-a.z
      const u=focal/max(.35,cam+x*sin(yaw)-z*cos(yaw))
      return {x:w/2+(x*cos(yaw)+z*sin(yaw)-r.offset)*u,y:horizon+eye*u,u}
    }
    c.save()
    c.translate(w*.5,h*.5)
    if(!reduced)c.rotate((r.steer*.048+r.slide*.036))
    c.translate(-w*.5,-h*.5)
    const sw=max(1.65*w,2.2*h),sh=sw*.417,ox=(w-sw)*.5-yaw*.24*sw
    if(sky.naturalWidth)c.drawImage(sky,ox,horizon-sh*.803,sw,sh)
    const sea=c.createLinearGradient(0,horizon,0,h)
    sea.addColorStop(0,'#27c6e8');sea.addColorStop(.65,'#086897')
    c.fillStyle=sea;c.fillRect(-w,horizon+.185*sh,3*w,h)
    // Painter's order. The projected centre and rail positions follow the two bends.
    for(let i=Math.floor(r.s)+112;i>=Math.floor(r.s)-4;i--){
      const p=at(i),q=at(i+1),u=p.u,v=q.u,x=p.x,y=p.y,X=q.x,Y=q.y
      if(Y>h*1.35)continue
      const l=x-5.15*u,L=X-5.15*v,b=x+5.15*u,B=X+5.15*v
      const hi=3.5+sin(i*.093)*1.3,H=3.5+sin((i+1)*.093)*1.3
      fill(i%5?'#88bb52':'#8fc253',-2*w,y+1,l,y+1,L,Y-1,L-4*v,Y-H*v,-2*w,Y-H*v)
      fill('#b1d569',l,y,l-.7*u,y-.053*u,L-.7*v,Y-.053*v,L,Y)
      fill('#5c7591',l,y+1,b,y+1,B,Y-1,L,Y-1)
      if(mirror&&sky.naturalWidth){
        c.save();c.beginPath();c.moveTo(l,y+1);c.lineTo(b,y+1);c.lineTo(B,Y-1.5);c.lineTo(L,Y-1.5);c.clip()
        c.globalAlpha=.56;c.translate(0,2*horizon);c.scale(1,-1);c.drawImage(sky,ox,horizon-sh*.803,sw,sh);c.restore()
        for(let k=0;k<4;k++){
          const j=i*41+k*13
          ellipse('#33446848',x+3.65*u*sin(j),y-(y-Y)*(.51+.45*cos(j*2)),u*(.21+.39*abs(cos(j))),.022*u)
        }
      }
      function stripe(d:number,width:number,col:string,top=d){
        fill(col,x+(d-width)*u,y+1,x+(d+width)*u,y+1,X+(top+width)*v,Y-.5,X+(top-width)*v,Y-.5)
      }
      stripe(0,.09,'#ffbd3a');stripe(-4.8,.08,'#fffceb');stripe(4.8,.08,'#fffceb')
      if(i===299)for(let k=-10;k<10;k++)stripe(k*.5+.25,.25,k%2?'#142d46':'#ffffff')
      if(i>=192&&i<212&&i%4===0){stripe(1.35,.35,'#ffda34',0);stripe(-1.35,.35,'#ffda34',0)}
      if(i%3===0)fill('#758f99',b-.11*u,y,b+.09*u,y,b+.09*u,y-.85*u,b-.11*u,y-.85*u)
      fill('#a2bac5',b,y-.58*u,b,y-.84*u,B,Y-.84*v,B,Y-.58*v)
      fill('#fffdfa',b,y-.78*u,b,y-.86*u,B,Y-.86*v,B,Y-.78*v)
      if(i%5===0){
        const base=l-1.4*u,sz=u*(1.7+sin(i)*.6)
        c.fillStyle='#664b39';c.fillRect(base-.1*u,y-3.5*sz,.2*u,3*sz)
        for(let k=0;k<4;k++){
          const m=sz*(1.2-k*.16),yy=y-(1.1+k*.57)*sz
          fill('#29654b',base-m,yy,base,yy-1.45*m,base+m,yy)
          fill('#5b9c4b',base-m,yy,base,yy-1.45*m,base+.2*m,yy-.55*m)
        }
      }
      if(i%9===0&&abs(road(i).curve)>.008){
        const d=road(i).curve>0?1:-1,px=d>0?l:b
        c.fillStyle='#445770';c.fillRect(px-u*.05,y-1.8*u,.1*u,1.8*u)
        c.fillStyle='#ffbe2c';c.fillRect(px-u*.4,y-1.95*u,.8*u,.91*u)
        fill('#183349',px-d*.27*u,y-1.91*u,px+d*.29*u,y-1.51*u,px-d*.27*u,y-1.08*u,px-d*.27*u,y-1.32*u,px,y-1.51*u,px-d*.27*u,y-1.69*u)
      }
    }
    function skater(p:Pose,ghost:boolean){
      const pos=at(p.s),u=pos.u,x=pos.x+p.offset*u,y=pos.y-p.air*u,size=2.44*u
      const n=p.phase?18+round(16*p.phase):abs(p.slide)>.25?13+round(4*p.slide):4+round(4*p.steer)
      c.save()
      if(ghost)c.globalAlpha=.42
      else ellipse('#07182e70',x,pos.y,.47*u,.093*u)
      if(sheet.naturalWidth){
        const stamp=()=>c.drawImage(sheet,(n%7)*320,Math.floor(n/7)*320,320,320,x-size*.5,y-size*.765,size,size)
        if(mirror&&!ghost){c.save();c.globalAlpha=.32;c.translate(0,2*pos.y);c.scale(1,-1);stamp();c.restore()}
        stamp()
      }
      if(!ghost&&!p.air&&!reduced)for(let j=0;j<46;j++){
        const f=(j*.615+t*3)%1
        ellipse('#dbf8ffbb',x+(j%2?-1:1)*u*(.12+f*(.39+abs(p.slide))*(.6+.4*sin(j))),y+u*(f*.15+.04-.3*f*(1-f)*cos(j)),.01*u,.007*u)
      }
      c.restore()
    }
    if(g&&g.s>=r.s-1.2&&Math.hypot(g.offset-r.offset,g.s-r.s)>.85)skater(g,true)
    skater(r,false)
    c.restore()
  }
  return {draw}
}
