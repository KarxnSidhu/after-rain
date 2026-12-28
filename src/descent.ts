import {road,gates,crests,LENGTH} from './route.ts'
import {drawSkater} from './skater.ts'
import {createSurface} from './asphalt.ts'
import type {Ride} from './ride.ts'
type Pose=Pick<Ride,'s'|'offset'|'steer'|'slide'|'air'|'phase'|'speed'>
type Spot={x:number,y:number,u:number,s:number}
const {cos,sin,max,min,abs,floor,PI}=Math
const clamp=(x:number,a:number,b:number)=>max(a,min(x,b))
const noise=(i:number)=>sin(i*456.321)*.5+.5

export function setupScene(canvas:HTMLCanvasElement){
  const c=canvas.getContext('2d',{alpha:false})!
  function load(name:string){const im=new Image();im.src='./'+name+'.webp';return im}
  const sky=load('coastline'),trees=load('vegetation')
  // Pre-scale a small atlas so distant shrubs do not repeatedly sample a 1.5k image.
  const small=document.createElement('canvas')
  small.width=384;small.height=256
  const ready=Promise.all([sky.decode(),trees.decode()]).then(()=>{
    small.getContext('2d')!.drawImage(trees,0,0,384,256)
  })
  const {tile,noise:hill}=createSurface()
  let w=0,h=0,bank=0,lean=0,boost=0,quality=1,slow=0,fold=0
  function fit(){
    const size=canvas.clientWidth*canvas.clientHeight
    const scale=min(1.75,devicePixelRatio,Math.sqrt(1300000/max(1,size)))*quality
    w=canvas.width=Math.round(canvas.clientWidth*scale)
    h=canvas.height=Math.round(canvas.clientHeight*scale)
  }
  addEventListener('resize',fit);fit()
  function poly(col:string,...points:number[]){
    c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath();c.fillStyle=col;c.fill()
  }
  function line(col:string,width:number,...points:number[]){
    c.lineWidth=width;c.strokeStyle=col;c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.stroke()
  }
  function ellipse(x:number,y:number,a:number,b:number,color:string){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,PI*2);c.fill()
  }
  function sprite(index:number,x:number,y:number,size:number,flip=false){
    if(x+size*.51<0||x-size*.51>w||y-size>h*1.18||!trees.naturalWidth)return
    if(flip){c.save();c.translate(2*x,0);c.scale(-1,1)}
    if(size<165)c.drawImage(small,index%3*128+1,floor(index/3)*128+1,126,126,x-size*.5,y-size,size,size)
    else c.drawImage(trees,index%3*512+3,floor(index/3)*512+4,506,504,x-size*.5,y-size,size,size)
    if(flip)c.restore()
  }
  function draw(r:Ride,t:number,dt:number,mode:string,g:Pose|undefined,mirror:boolean,reduced:boolean,tuck:boolean){
    if(!w||!h||mode==='menu')return
    if(mode==='run'&&quality>.68){
      slow=dt>.031?slow+1:max(0,slow-1)
      if(slow>11){quality=quality>.83?.82:.67;slow=0;fit()}
    }
    const lite=quality<.8
    const a=road(r.s),aim=road(r.s+13)
    const force=reduced?0:1
    fold+=(Number(tuck)-fold)*(1-Math.exp(-dt*11))
    if(r.time<.03)bank=lean=boost=0
    bank+=((.052*r.steer+.045*r.slide+a.curve*1.1)*force-bank)*(1-Math.exp(-dt*7))
    lean+=(r.steer-lean)*(1-Math.exp(-dt*9))
    boost+=((r.boost>.01?1:0)-boost)*(1-Math.exp(-dt*6))
    const yaw=a.yaw+(aim.yaw-a.yaw)*.52+lean*.019
    const lens=h*(1.02-force*(.075*boost+.05*r.speed/32))
    const horizon=h*.356,dist=5.35,eye=2.55+.24*r.air
    const side=r.offset*.83+lean*.18
    // Project metre stations into a local camera, suppressing grade at long range.
    // Use path distance for depth to keep the strip monotone on hairpins.
    function project(s:number):Spot{
      const b=road(s),d=s-r.s
      const x=(b.x-a.x)*cos(yaw)+(b.z-a.z)*sin(yaw)
      const u=lens/max(.4,d+dist)
      return {x:w*.5+(x-side)*u,y:horizon+(eye+(a.grade*d+b.y-a.y)*.39/(1+abs(d)*.043))*u,u,s}
    }
    const edge=(p:Spot,d:number)=>p.x+p.u*d
    const strip:Spot[]=[]
    for(let i=floor(r.s)+(lite?82:111);i>=floor(r.s)-4;i--){
      const d=i-r.s
      if(d>(lite?30:46)&&i%4!==0&&i!==358&&i!==611)continue
      if(d>(lite?12:23)&&i%2!==0&&i!==611)continue
      strip.push(project(i))
    }
    c.fillStyle='#65bae1';c.fillRect(0,0,w,h)
    c.save()
    const shake=force*max(0,r.recovery-.48)
    c.translate(w*.5+h*shake*.024*sin(t*150),h*.5+h*shake*.043*cos(t*151))
    if(!lite)c.rotate(bank);c.translate(-w*.5,-h*.5)
    // Pan the bay only by camera bearing. Near vegetation moves at its projected depth.
    const sw=max(w*1.6,h*2.96),sh=sw/3
    const ox=(w-sw)*.5-sw*(.06+.20*yaw),oy=horizon-.55*sh
    if(sky.naturalWidth){
      c.drawImage(sky,ox,oy,sw,sh)
      c.drawImage(sky,0,sky.naturalHeight-10,sky.naturalWidth,10,ox,oy+sh-1,sw,h)
    }
    for(let i=0;i<7;i++){
      const x=w*(.63+sin(i*5)*.139-yaw*.4)-((t*.009)%1)*w,y=h*(.15+.055*sin(i+1)+.014*cos(t+i))
      const k=h*(.005+.003*sin(i))
      line('#193452bb',max(.9,h*.0018),x-k,y-k*.55*cos(t*3+i),x,y,x+k,y-k*.65*cos(t*3+i))
    }
    const asphalt=new Path2D()
    for(const p of strip)asphalt.lineTo(edge(p,-5.14),p.y)
    for(let i=strip.length-1;i>=0;i--)asphalt.lineTo(edge(strip[i],5.14),strip[i].y)
    asphalt.closePath()
    c.save();c.clip(asphalt)
    c.fillStyle='#768cad';c.fillRect(-w,-h,w*3,h*3)
    if(mirror&&sky.naturalWidth){
      c.save();c.translate(0,2*horizon+.09*h);c.scale(1,-1)
      c.drawImage(sky,ox,oy-.27*h,sw,sh*1.56);c.restore()
    }
    for(let i=0;i<strip.length-1;i++){
      const p=strip[i],q=strip[i+1]
      if(p.y>h*1.22)break
      const b=edge(q,-5.25),end=edge(q,5.25)
      if(mirror&&p.s%8===0&&p.s<r.s+43){
        c.save();c.translate(0,2*p.y);c.scale(1,-1);c.globalAlpha=.55
        sprite(0,edge(p,-6),p.y,7*p.u)
        c.restore()
      }
      const sy=(((1024-q.s*16-16)%1024)+1024)%1024
      // Small slices near the camera keep the painted puddles attached on curves.
      const count=max(1,min(lite?12:60,Math.ceil((q.y-p.y)/(lite?12:6))))
      for(let j=0;j<count;j++){
        const f=j/count,u=p.u+(q.u-p.u)*(f+.5/count)
        const left=p.x+(q.x-p.x)*(f+.5/count)-u*5.25
        const top=Math.round(p.y+(q.y-p.y)*f),bottom=Math.round(p.y+(q.y-p.y)*(f+1/count))
        if(bottom>top)c.drawImage(tile,0,sy+16*f,256,16/count,left,top,10.5*u,bottom-top)
      }
      if(p.s%17===0)poly('#19284b44',b,q.y,end,q.y+q.u*.67,end,q.y+q.u*.82,b,q.y+.18*q.u)
    }
    const haze=c.createLinearGradient(0,horizon,0,h)
    haze.addColorStop(0,'#fff3dcaf');haze.addColorStop(.24,'#aed5ff12');haze.addColorStop(1,'#121a3a58')
    c.fillStyle=haze;c.fillRect(-w,0,3*w,h*1.5)
    c.restore()
    function ribbon(d:number,width:number,level:number,col:string){
      c.beginPath()
      for(const p of strip)c.lineTo(edge(p,d),p.y-level*p.u)
      for(let i=strip.length-1;i>=0;i--){const p=strip[i];c.lineTo(edge(p,d+width),p.y-level*p.u)}
      c.closePath();c.fillStyle=col;c.fill()
    }
    ribbon(0,.105,0,'#ffb439');ribbon(-.115,.05,0,'#fff1b7')
    for(const dir of [-1,1])ribbon(dir*4.77-.07,.14,0,'#fff7e6')
    // The approach to each kicker is marked on the same stations used by physics.
    for(const center of crests)for(let s=center-9;s<center+10;s+=3){
      if(s-r.s>70||s<r.s-3)continue
      const l=project(s),p=project(s+1.55),q=project(s-.6)
      for(const dir of [-1,1])poly('#ffdd62',l.x,l.y,edge(q,dir*3.2),q.y,edge(l,dir*3.2),l.y,p.x,p.y)
    }
    if(LENGTH-r.s<95){
      for(let j=0;j<3;j++){
        const p=project(LENGTH-j*.55),q=project(p.s-.55)
        for(let i=-10;i<10;i++)poly((i+j)%2?'#152039':'#fffbea',edge(p,i*.5),p.y,edge(p,i*.5+.5),p.y,edge(q,i*.5+.5),q.y,edge(q,i*.5),q.y)
      }
    }
    // Roadside retaining wall, garden terraces and overhead lines.
    for(let i=0;i<strip.length-1;i++){
      const p=strip[i],q=strip[i+1],x=edge(p,-5.1),X=edge(q,-5.1),u=p.u,v=q.u,s=p.s
      const left=edge(p,-8),L=edge(q,-8),tier=1.8+hill(s)*1.3
      poly('#314f37',x,p.y+1,X,q.y+1,L,q.y-v*tier,left,p.y-u*tier,-w,p.y-u*tier,-w,p.y+2)
      poly('#394a54',x,p.y,X,q.y,X,q.y-v*.57,x,p.y-u*.57)
      poly('#a2b3af',x,p.y-u*.57,X,q.y-v*.57,X,q.y-v*.67,x,p.y-u*.67)
      if(s%2===0)line('#17283799',.013*u,x,p.y,x,p.y-.56*u)
      if(s%8===0){
        const town=(s>85&&s<195)||(s>410&&s<555)||(s>745)
        c.globalAlpha=clamp(((lite?82:111)-s+r.s)/33,.07,1)
        const id=town&&s%24!==0?5:abs(s/8)%3
        const height=id===5?8.8:7+noise(s)*5
        sprite(id,left-u*.64,p.y-u*.45,height*u,s%16===0)
        c.globalAlpha=1
      }
      if(s%2===0&&s<r.s+41)sprite(s%6===0?3:4,edge(p,-6.36),p.y-u*.16,(2.68+noise(s)*.95)*u,s%4===0)
      if(s===358||s===611)viaduct(c,x-u*1.2,p.y,u,t,s===358)
      if(s>=722&&s<=806&&s%8===0)arch(c,p.x,p.y,u)
      if(s%24===0){
        const pole=edge(p,-5.68),far=project(s+24),next=edge(far,-5.68)
        const height=p.y-7.5*u
        for(const shift of [-.7,.2,.84]){
          c.beginPath();c.moveTo(pole+shift*u,height);c.quadraticCurveTo((pole+next)*.5,(height+far.y-7.5*far.u)*.5+1.6*far.u,next+shift*far.u,far.y-7.5*far.u)
          c.strokeStyle='#20283c';c.lineWidth=max(.75,.016*far.u);c.stroke()
        }
        line('#293347',.16*u,pole,p.y,pole,height-.6*u)
        line('#675c58',.045*u,pole+.055*u,p.y,pole+.055*u,height-.6*u)
        line('#283049',.1*u,pole-u,height,pole+u,height)
        for(let j=0;j<3;j++)line('#ffbf39',.16*u,pole,p.y-(.8+j*.26)*u,pole,p.y-(.93+j*.26)*u)
      }
      const b=edge(p,5.1),B=edge(q,5.1)
      if(s%4===0){
        line('#343f5b',.13*u,b,p.y,b,p.y-.89*u)
        line('#bdc9cf',.061*u,b+.04*u,p.y,b+.04*u,p.y-.89*u)
      }
      for(const [level,col] of [[.31,'#304468'],[.75,'#6d8194'],[.84,'#fff5da']] as const){
        const l=p.y-level*u,k=q.y-level*v
        poly(col,b-.4,l,B+.4,k,B+.4,k+.096*v,b-.4,l+.096*u)
      }
      if(s%8===0)ellipse(b,p.y-.89*u,.063*u,.061*u,'#ff9a1c')
      if(s%12===0&&abs(road(s).curve)>.008){
        const dir=road(s).curve>0?1:-1,px=dir>0?x:b,y=p.y-1.6*u
        line('#263958',.06*u,px,p.y,px,y)
        c.fillStyle='#172645';c.fillRect(px-u*.37,y-u*.4,.74*u,.8*u)
        line('#ffc638',.154*u,px-dir*.14*u,y-.3*u,px+dir*.147*u,y,px-dir*.14*u,y+.3*u)
      }
    }
    function gate(s:number,offset:number,finish=false){
      if(s<r.s-.85||s>r.s+70)return
      c.save();c.globalAlpha=clamp((s-r.s+.85)/1.72,0,1)*clamp((70-s+r.s)/15,0,1)
      const p=project(s),x=edge(p,offset),u=p.u,y=p.y
      const width=finish?4.92:1.65,height=finish?4.2:2.62
      const col=finish?'#ffe574':'#54fffb'
      const bg=c.createLinearGradient(0,y-2.5*u,0,y)
      bg.addColorStop(0,'#44ffe914');bg.addColorStop(.84,'#25fdeb15');bg.addColorStop(1,'#39fffab0')
      c.fillStyle=bg;c.fillRect(x-width*u,y-height*u,2*width*u,height*u)
      for(const dir of [-1,1]){
        const X=x+width*u*dir
        line('#0a2246',.146*u,X,y,X,y-height*u)
        line(col,.079*u,X,y,X,y-height*u)
        line('#fff',.027*u,X,y,X,y-height*u)
        poly('#072d51',X,y-u*height,X,y-u*.55,X-dir*.37*u,y-u*.31,X-dir*.37*u,y-u*height)
        for(let k=0;k<3;k++){
          const Y=y-u*(.83+.43*k)
          line(col,.083*u,X-dir*.07*u,Y-.15*u,X-dir*.27*u,Y,X-dir*.07*u,Y+.15*u)
        }
      }
      line(col,.055*u,x-width*u,y,x+width*u,y)
      const Y=y-u*height
      line('#0e2645',.48*u,x-width*u,Y,x+width*u,Y)
      line(col,.07*u,x-width*u,Y+.22*u,x+width*u,Y+.22*u)
      if(finish){c.textAlign='center';c.font='bold '+u*.44+'px sans-serif';c.fillStyle=col;c.fillText('F I N I S H',x,Y+.15*u)}
      else for(let j=-1;j<=1;j++)line(col,.097*u,x+(j*.55-.2)*u,Y-.103*u,x+j*.55*u,Y+.068*u,x+(j*.55+.2)*u,Y-.103*u)
      c.restore()
    }
    gate(LENGTH,0,true)
    for(let i=gates.length-1;i>=0;i--)gate(gates[i].s,gates[i].x)
    function rider(p:Pose,isGhost:boolean){
      const spot=project(p.s),u=spot.u,y=spot.y,x=edge(spot,p.offset)
      c.save()
      if(!isGhost){
        ellipse(x,y,.58*u,.122*u,'#0913335c')
        ellipse(x,y,.23*u,.075*u,'#0913339e')
      }else c.globalAlpha=.36
      c.translate(x,y);c.scale(u/100,u/100)
      if(mirror&&!isGhost&&p.air<.1&&!lite){
        c.save();c.scale(1,-.74);c.globalAlpha=.26
        drawSkater(c,t,p,fold);c.restore()
      }
      c.translate(0,-p.air*100)
      drawSkater(c,t,p,isGhost?0:fold)
      if(!isGhost&&p.air<.025){
        for(let j=0;j<(lite?18:52);j++){
          const v=(noise(j)+t*(2.3+.9*sin(j)))%1
          const sx=(j%2?1:-1)*(11+v*(28+48*abs(p.slide))*noise(j+32))
          const sy=v*(v-.68)*85+v*18*noise(j+87)
          ellipse(sx,sy,.24+noise(j+2)*.78,1.34,'#e1faffb0')
        }
      }
      c.restore()
    }
    if(g&&g.s>r.s-1.8&&g.s<r.s+75&&Math.hypot(g.s-r.s,g.offset-r.offset)>.9)rider(g,true)
    rider(r,false)
    c.restore()
    if(force&&!lite)for(let i=0;i<28;i++){
      const d=(i*23.972+r.s*.025+t*.045)%1
      const x=w*(.5+(noise(i)-.5)*(1.75*d+.24)+.067*sin(i+t*1.42))
      const y=h*(.32+d*(sin(44*i)*.8+.14)+.1*cos(i+t*2.3))
      c.save();c.translate(x,y);c.rotate(t*3+i);ellipse(0,0,d*d*h*.009,d*d*h*.003, i%3?'#ffdc85cf':'#fffef1de');c.restore()
    }
    if(force&&r.speed>18){
      const strength=clamp((r.speed-18)*.022+.6*boost,0,1)
      for(let j=0;j<(lite?20:42);j++){
        const f=(noise(j)+t*(.98+.35*sin(j)))%1
        const vx=(j%2?1:-1)*w*.52,vy=(noise(j+82)-.5)*h*1.3
        const k=.61+f*.53
        line('rgba(230,255,255,'+strength*.52*sin(f*PI)+')',.8+noise(j)*1.6,w*.5+vx*k,h*.42+vy*k,w*.5+vx*(k+.1*f),h*.42+vy*(k+.1*f))
      }
    }
    if(r.recovery>.42){
      const flash=c.createLinearGradient(0,0,w,0)
      flash.addColorStop(0,'#f33824');flash.addColorStop(.24,'transparent');flash.addColorStop(.76,'transparent');flash.addColorStop(1,'#f33824')
      c.fillStyle=flash;c.globalAlpha=2*(r.recovery-.42);c.fillRect(0,0,w,h);c.globalAlpha=1
    }
  }
  return {draw,ready}
}

function viaduct(c:CanvasRenderingContext2D,x:number,y:number,u:number,t:number,train:boolean){
  c.save();c.translate(x,y);c.scale(u,u)
  function rect(fill:string,left:number,top:number,width:number,height:number){
    c.fillStyle=fill;c.fillRect(left,top,width,height)
  }
  for(let i=-3;i<6;i++){
    rect('#2e364b',i*13-1,-6.2,1.5,i<2?6.4:23)
    rect('#b58d78',i*13+.15,-6.2,.4,i<2?6.4:23)
    rect('#515670',i*13-1.7,-6.3,3,1)
  }
  rect('#222c45',-45,-7,135,1.18);rect('#a34c35',-45,-7,135,.8)
  rect('#ee9b58',-45,-7.02,135,.12)
  if(train)for(let j=-3;j<8;j++){
    const X=j*12+(t*12)%12
    if(x+(X+12)*u<0||x+X*u>c.canvas.width*1.1)continue
    rect('#1e2b45',X+.2,-7.65,11.6,.64)
    rect('#efd8a5',X,-10.18,11.88,2.71)
    rect('#ba3b22',X,-8.45,11.88,.94)
    rect('#464656',X+.05,-10.42,11.77,.29)
    rect('#99898a',X+2,-10.72,4,.3)
    for(let k=0;k<7;k++){
      rect('#1e3b56',X+.24+1.65*k,-9.82,1.42,1.16)
      rect('#6991a4',X+.27+1.65*k,-9.79,1.32,.46)
      rect('#fdaf78',X+.27+1.65*k,-9.75,.045,1)
    }
  }
  for(let j=-40;j<76;j+=2)rect('#362e34',j,-7.98,.064,1)
  rect('#443533',-40,-7.98,120,.067)
  c.restore()
}
function arch(c:CanvasRenderingContext2D,x:number,y:number,u:number){
  c.save();c.translate(x,y);c.scale(u,u)
  for(const dir of [-1,1]){
    c.fillStyle='#842326';c.fillRect(dir*5.3-.25,-6.7,.54,6.9)
    c.fillStyle='#ff5722';c.fillRect(dir*5.3-.02,-6.7,.27,6.9)
    c.fillStyle='#242439';c.fillRect(dir*5.3-.32,-1,.68,1.2)
  }
  c.fillStyle='#c4341c';c.fillRect(-6.2,-5.12,12.4,.34);c.fillRect(-.28,-6.43,.56,1.4)
  c.strokeStyle='#e6401f';c.lineWidth=.5;c.beginPath();c.moveTo(-7,-6.84);c.quadraticCurveTo(0,-5.82,7,-6.84);c.stroke()
  c.translate(0,-.42);c.lineWidth=.48;c.strokeStyle='#29253a';c.beginPath();c.moveTo(-7.6,-7);c.quadraticCurveTo(0,-5.7,7.6,-7);c.stroke()
  c.restore()
}
