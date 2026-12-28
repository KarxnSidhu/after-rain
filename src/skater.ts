// Sunset rider. Space is measured in projected centimetres around the rear axle.
// Fixed contours are inked once, then articulated around their local pivots.
type Pose={steer:number,slide:number,phase:number,speed:number,air:number}
const {sin,cos,PI,min,max,abs,hypot,atan2}=Math
const contours=new Map<string,Path2D>()
const ink='#160f22',dark='#211c30',lit='#504050',cream='#fff3d7',scarlet='#fc3921',red='#df1f19',maroon='#881928',peach='#ff9b58'
export function drawSkater(c:CanvasRenderingContext2D,t:number,p:Pose,tuck:boolean|number){
  function draw(color:string,d:string,edge='',w=.95){
    let shape=contours.get(d)
    if(!shape){shape=new Path2D(d);contours.set(d,shape)}
    if(color){c.fillStyle=color;c.fill(shape)}
    if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke(shape)}
  }
  function line(col:string,d:string,width=.75){draw('',d,col,width)}
  function oval(col:string,x:number,y:number,rx:number,ry:number,edge=''){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,PI*2);c.fillStyle=col;c.fill()
    if(edge){c.lineWidth=.85;c.strokeStyle=edge;c.stroke()}
  }
  function at(x:number,y:number,a=0,sx=1,sy=1){c.save();c.translate(x,y);c.rotate(a);c.scale(sx,sy)}
  const end=()=>c.restore()
  c.save()
  c.lineJoin='round';c.lineCap='round'
  const phase=p.phase,j=sin(PI*phase),pace=min(1,p.speed/30),s=p.slide,carve=p.steer
  const skid=abs(s),turn=.54*carve+.46*s,move=sin(t*8+.4*sin(5*t))
  const low=Number(tuck)*(1-skid)*(1-j)*(1-.68*abs(carve))
  const theta=.31+.23*carve+s*1.04
  const dx=sin(theta)*42,dy=cos(theta)*11
  const tail=dy*.77+.75*abs(sin(theta))
  const roll=max(0,min(1,(phase-.13)/.68))
  const spin=2*PI*roll*roll*(3-2*roll)
  const u=cos(spin),v=sin(spin)
  // Trucks and wheels flip with the deck. Each foot uses its own truck as a pivot.
  function trucks(k:number){
    at(k*.77*dx,-10-tail-k*.77*dy+5*u+2*j)
    const width=cos(theta)*10*u
    line('#15162b','M-1 0h2',4)
    c.beginPath();c.moveTo(-width,2.5*sin(theta));c.lineTo(width,-2.5*sin(theta))
    c.lineWidth=2.7;c.strokeStyle='#464152';c.stroke();c.lineWidth=.75;c.strokeStyle='#d0d2cd';c.stroke()
    for(const a of [-1,1]){
      const x=a*width,y=-a*2.5*sin(theta)
      oval('#f64e12',x,y,4.3,4.3,ink)
      oval('#ff8b16',x+.6,y-.65,3.7,3.1)
      oval('#79291c',x+a*.9,y,1.7,2.2)
      oval(cream,x+.9,y-2.5,1.9,.55)
    }
    end()
  }
  if(u>0){trucks(1);trucks(-1)}
  at(0,-10-tail+2*j)
  c.transform(cos(theta)*u,-sin(theta)*u*.262+.98*v,-dx/42,dy/42,0,0)
  const shape='M-10 -35 Q-10 -45 0 -45 Q10 -45 10 -35 L12 34 Q12 46 0 46 Q-12 46 -12 34Z'
  draw(u<0?scarlet:'#1a1b2e',shape,ink,4)
  line('#ffac63',shape,1.8)
  if(u<0)draw(cream,'M-10 3L8 -29 1 -5 10 -10 -7 28 -2 3Z')
  end()
  if(u<=0){trucks(1);trucks(-1)}

  const hx=3+turn*13-j*2+sin(4*t)*.7,hy=-81+15*low+18*skid+4*abs(carve)+4*j+move*.75
  const push=max(0,min(1,(15-p.speed)/3))*(1-j)*(1-skid)*(1-low)*max(0,sin(t*7))
  function leg(k:number){
    const front=k<0
    const ax=-k*.7*dx+4+k*j*12+(!front?19*push:0)
    const ay=-19-tail+k*.7*dy-j*(front?11:21)+(!front?10*push:0)
    const kx=ax+k*18 +turn*7 -6*low-4+ k*(8*skid+7*j)-9*push
    const ky=ay*.46+hy*.54+(front?2:5)+4*skid-5*j
    const tx=hx+k*8,ty=hy-1
    at(tx,ty,atan2(tx-kx,ky-ty),k*.91,hypot(kx-tx,ky-ty)/38)
    draw(dark,'M-9 -4 Q-2 -14 12 -6L17 8 15 12 18 23 15 24 17 30 12 45 -8 44 -12 40 -9 28 -13 15Z',ink)
    draw('#3b3144','M3 -5 L12 -4 16 8 11 4 11 20 5 29 -5 30 0 23 -7 15 3 16 -2 8Z')
    draw(ink,'M-8 3L-4 24 7 31 -6 30 -2 41 -10 38 -8 26 -11 12Z')
    draw(lit,'M7 11 L16 9 16 22 12 25 5 23Z',ink,.7)
    draw('#3b3546','M5 10 L16 8 17 13 10 17 4 15Z',ink,.7)
    oval('#b89d8d',11,14,.92,.93)
    line('#877064','M7 19L14 17 M7 21L10 20',.58)
    line('#d58065','M12 -4L16 7M16 9L16 18',.8)
    end()
    at(ax,ay,0,front?.84:1,front?.86:1)
    draw('#d9c6c3','M-9 -4 L6 -5 9 6 8 9 -17 9 Q-21 8 -18 4L-11 1Z',ink)
    draw(cream,'M-10 -2L-2 4 3 -2 6 -2 8 3 2 2 -3 6 -18 6 -16 4Z')
    line('#724955','M-12 1L-7 3M-10 -1L-5 1 M-18 6L7 6',.7)
    line(cream,'M-17 7L7 7',1.6)
    line('#b42926','M4 -.4L7 0 7 3 5 3',1)
    end()
    at(ax,ay,atan2(kx-ax,ay-ky),k*.9,hypot(kx-ax,ay-ky)/34)
    draw(dark,'M-10 -36 Q3 -46 13 -37L14 -27 11 -19 13 -12 9 -8 11 -2 Q4 2 -8 0L-12 -8 -9 -12 -13 -22 -10 -26Z',ink)
    draw('#423747','M-10 -36L9 -37 12 -31 8 -23 0 -18 4 -13 10 -16 3 -5 -8 -3 -3 -12 -7 -15 5 -29Z')
    draw(ink,'M-9 -31L-3 -26 7 -31 -6 -20 -3 -15 -10 -10 -7 -17 -11 -22Z')
    line('#c6886d','M8 -38L13 -34 12 -26 M11 -18L12 -12 9 -8 M8 -4L9 -1',.9)
    end()
  }
  leg(-1)
  oval(dark,hx,hy,19,14,ink)
  leg(1)

  // Shoulder rig. Bring the inside glove close to the ground on a deep slide.
  const lean=-.155+turn*.55+.025*move
  const fold=1-.29*low-.2*skid-.12*pace+.06*j
  const cx=hx+sin(lean)*39*fold,cy=hy-cos(lean)*39*fold
  function arm(k:number){
    const inner=max(0,turn*k),outer=max(0,-turn*k)
    const sx=cx+k*17*cos(lean),sy=cy+k*17*sin(lean)
    const ex=sx+k*(23+6*j-9*inner-7*low),ey=sy+15+12*inner-17*outer-14*j+8*low+2*sin(t*5+k)
    const reach=19-17*j-22*outer+12*inner-18*low+2*sin(t*7+k)
    const wx=ex+k*(18+7*j-9*inner-51*low+7*outer)
    const wy=min(-16,ey+reach+11*sin(low*PI)+11*skid*inner)
    const a=atan2(sx-ex,ey-sy),b=atan2(ex-wx,wy-ey)
    at(sx,sy,a,k*.83,hypot(ex-sx,ey-sy)/30)
    draw(red,'M-9 -5 C-3 -13 8 -11 11 -3 Q14 1 11 9L14 23 11 26 12 33 Q0 40 -12 35 L-13 25 -11 21 -13 17Z',ink)
    draw(maroon,'M-10 0 L2 14 -5 11 -2 19 9 20 -7 24 4 32 -12 30 -12 25 -9 19Z')
    draw(scarlet,'M-5 -6 Q5 -12 10 -3L11 13 8 11 9 18 4 5 0 9Z')
    line(cream,'M4 -7 Q7 8 7 13 L9 25 8 33',2.8)
    line(cream,'M.5 -7Q3 4 4 13L6 26 5 32',1.2)
    line(peach,'M-2 -8 Q10 -12 11 4 M11 11 L13 20',1.25)
    end()
    at(ex,ey,b,k*.86,hypot(wx-ex,wy-ey)/29)
    draw('#da7d61','M-4 16L6 16 4 33 -2 34Z',ink)
    draw('#ffbc84','M1 21L5 20 3 32 1 32Z')
    draw(red,'M-11 -5 Q2 -9 10 -5L13 4 10 8 11 13 6 17 7 22 Q1 24 -6 22L-8 17 -13 15 -11 8 -13 6Z',ink)
    draw(maroon,'M-10 -2 L4 3 -7 3 9 12 -3 10 3 16 -6 18 -11 15 -9 9 -12 6Z')
    draw(scarlet,'M3 -6L10 -5 11 3 5 10 -4 6 8 4Z')
    line(cream,'M7 -5L9 4 6 8 7 12 4 16',2.9)
    line(cream,'M4 -5L6 4 3 8 4 12 1 16',1.2)
    line('#52192b','M-7 17L6 17 M-6 19L-5 22 M-2 19L-2 22 M2 19L2 22 M5 18L5 21',.87)
    line(peach,'M10 -4 L12 3 M10 9L10 13 6 16',1.3)
    end()
    const ga=b-k*(.18+.64*outer-.48*inner)
    at(wx,wy,ga,k,1)
    draw(dark,'M-4 -2L5 -3 6 6 5 12 3 13 2 16 0 16 -1 17 -3 15 -4 9 -8 12 -9 10 -4 3Z',ink)
    draw(lit,'M-3 0L4 -1 5 5 -2 7Z')
    line('#100c1b','M-3 3L5 1 M0 10L0 15 M3 9L3 13',.95)
    line('#f7a472','M4 -1L5 5 M4 9L4 11',.75)
    end()
  }
  if(low<.44)arm(1)
  at(hx,hy,lean,1,fold)
  // Billowing shell, elastic hem and inset panels.
  const ripple=sin(t*10)*2
  at(0,-6,0,.93+move*.022,1+ripple*.026)
  draw(red,'M-20 -36Q-11 -45 14 -43L23 -37 20 -21 Q20 -16 27 -11L24 -8Q34 1 27 7L17 9 14 12 -16 10 -22 6 -29 4 -25 -6 -28 -10 -21 -23Z',ink,1.35)
  draw(maroon,'M-23 -19L-18 -31 -9 -18 -17 -19 1 -7 -15 -10 -8 0 0 3 15 -5 14 2 24 -6 28 5 17 8 13 11 -17 9 -20 6 -27 4 -24 -7 -26 -10Z')
  draw(scarlet,'M-17 -36L-1 -42 15 -42 20 -37 16 -16 24 -11 11 -7 16 -13 2 -8 -6 -18 -4 -14 -17 -23Z')
  draw('#4c1427','M-23 4L-15 5 -18 1 1 5 21 1 15 6 24 5 16 8 13 12 -17 10Z')
  draw('#a61a23','M15 -31L21 -36 18 -18 24 -11 12 -15 17 -17Z')
  line('#ff7040','M14 -39L18 -37M20 -18L26 -11M25 -7Q31 0 27 4 M-24 -4L-27 1',1.8)
  line('#e1422e','M-16 7L-15 10M-12 7L-11 10M-7 8L-6 10 M11 8L11 10 M14 7L14 9')
  // Original double-feather badge.
  at(0,-24,-.09,.97,.96)
  for(const k of [-1,1]){
    at(0,0,0,k,1)
    draw('#b5272a','M0 11L-1 0 Q5 -6 18 -8L16 4 6 9Z')
    draw(cream,'M0 6Q1 -4 18 -8 Q17 -5 14 -4 L6 -.2 17 -3 14 .5 5 3.5 13 2 10 5 3 7 8 7 0 11Z')
    end()
  }
  end()
  end()
  draw('#921626','M-17 -46Q-11 -52 13 -51L18 -42 9 -35 -6 -34 -17 -39Z',ink)
  draw(scarlet,'M-16 -44L-13 -48 0 -45 13 -49 16 -44 9 -40 1 -39 -9 -41Z')
  line('#ff9d51','M-14 -47L-4 -46 12 -49 15 -45',1.2)
  end()
  if(low>=.44)arm(1)
  arm(-1)
  const neckX=hx+sin(lean)*46*fold,neckY=hy-cos(lean)*46*fold
  at(neckX,neckY,lean*.41+carve*.12)
  draw('#b75c4e','M-7 -11L6 -16 8 -2 3 2 -7 1Z',ink)
  // Side part, ear and loose locks.
  at(-2,-13,-.14-.13*low,.97-.13*max(0,turn),1)
  draw('#ffb681','M-11 -5L-3 -8 6 1 2 10 -8 12 -11 7 -13 6 -11 3Z',ink)
  draw('#974339','M-10 0L1 8 -2 12 5 10 4 -3Z')
  draw(dark,'M-11 -6Q-8 -15 5 -12 Q15 -11 13 1L12 7 9 5 11 10 5 8 4 12 -3 8 -1 3 -7 -1 -6 5 -10 0 -10 -3 Q-16 3 -14 8 Q-19 -1 -11 -6Z',ink)
  draw('#393454','M-9 -7Q-1 -13 8 -10L10 -8 3 -9 7 -7 0 -8 4 -5 -2 -6 -3 -4Z')
  draw('#141427','M-6 -3Q6 1 11 -4L9 4 12 9 2 4 5 10 -2 6Z')
  draw('#ffb681','M-7 3Q-8 -1 -4 1Q-1 3 -5 6Z',ink,.65)
  oval('#fff0a7',-5.8,5.6,1,1)
  line('#ffa76e','M-4 -12 Q8 -15 12 -7 M12 1 L12 5',.9)
  line('#141125','M-11 -5Q-17 -2 -20 5M-9 -10Q-14 -9 -18 -5M-11 1L-9 2 M7 6L14 13',.88)
  // Wind pulls the high ponytail out of line with the torso.
  const wave=sin(6*t)+.38*cos(13*t)
  at(7,-8,-.01-turn*.08+.18*wave+.18*j,1+.08*pace,1)
  draw('#18172b','M-2 -3 Q4 -15 24 -10 Q33 -7 40 -14 Q40 -9 34 -7 Q44 -5 52 -17 Q51 -9 46 -6 Q37 1 25 -1 Q37 5 43 0 Q37 8 24 6 Q13 7 5 1L1 4Z',ink)
  draw('#343153','M0 -4Q7 -13 23 -9 L17 -9 24 -6 8 -7 15 -5 4 -5Z M12 -3 Q40 0 49 -12 Q45 -1 30 -2Z')
  draw('#51405b','M9 -9L17 -10 15 -8 20 -7 12 -8 10 -6 5 -7Z')
  line('#281c30','M0 -4 Q9 -18 31 -12 Q46 -9 47 -23 M19 -5Q42 6 57 -18M26 -1 Q51 9 56 -6',.76)
  line('#ff995c','M1 -5 Q5 -13 18 -11 M32 -7 Q46 -4 51 -15',1)
  at(1,0,.26+.14*sin(t*8),1+.05*wave,1)
  draw('#f52a18','M-1 -3Q8 0 18 3Q24 5 36 2L32 5 38 7 Q22 11 -1 0Z',maroon,.7)
  line('#ffac53','M1 -2Q22 7 35 3',.75)
  end()
  line(red,'M1 2Q13 -11 16 -3Q14 2 2 2Q5 10 -2 9Q-7 6 1 2',1.4)
  oval(red,0,0,3,3.5,ink);oval(peach,1,-1,1.3,.95)
  end()
  end()
  end()
  end()
}
