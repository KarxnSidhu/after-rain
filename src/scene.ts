import * as T from 'three'
import { createLand } from './land.ts'
import { createRider } from './rider.ts'
import { makeWater } from './water.ts'
import { road } from './route.ts'
import type {Ride} from './ride.ts'

type Pose=Pick<Ride,'s'|'offset'|'steer'|'slide'|'air'|'phase'|'speed'>
const {sin,cos,abs}=Math
const clamp=T.MathUtils.clamp
const vec=()=>new T.Vector3()

function spray(){
  const geom=new T.BufferGeometry()
  const coords=new Float32Array(108*3)
  const attr=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage)
  geom.setAttribute('position',attr)
  const mesh=new T.Points(geom,new T.PointsMaterial({color:0xe8fdff,transparent:true,depthWrite:false,opacity:.83,size:.026}))
  mesh.frustumCulled=false
  return {mesh,update(t:number,p:Pose){
    mesh.visible=p.air<.04
    const power=.4+p.speed/45+abs(p.slide)*1.2
    const count=Math.min(108,Math.floor(power*74))
    geom.setDrawRange(0,count)
    for(let i=0;i<count;i++){
      const u=(i*.618+t*(2.8+.5*sin(i)))%1,span=sin(i*7)*.5+.51
      attr.setXYZ(i,(i%2?1:-1)*(.112+u*power*.52*span),.026+u*(1-u)*power*(.32+.39*cos(i*12)),.29+u*(.58+span)*power)
    }
    attr.needsUpdate=true
  }}
}
export function setupScene(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  const scene=new T.Scene()
  const cam=new T.PerspectiveCamera(56,1,.045,620)
  scene.background=new T.Color(0x7accff)
  scene.fog=new T.FogExp2(0xb1dcf6,.0078)
  scene.add(new T.HemisphereLight(0xfffaff,0xcaddff,1.83))
  const sun=new T.DirectionalLight(0xfff2cf,2.14)
  sun.position.set(-.55,.78,.31)
  scene.add(sun)
  const player=createRider(),ghost=createRider(),land=createLand(),sprayFX=spray()
  const ghostMat=new T.MeshBasicMaterial({color:0x98fbff,transparent:true,opacity:.37,depthWrite:false})
  ghost.root.traverse(o=>{if(o instanceof T.Mesh)o.material=ghostMat})
  player.root.add(sprayFX.mesh)
  scene.add(land,player.root,ghost.root)
  const water=makeWater(scene,renderer)
  const normal=vec(),forward=vec(),side=vec(),basis=new T.Matrix4(),camTarget=vec()
  let portrait=false, bank=0, look=0, ending=0
  function fit(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    portrait=w/h<1
    cam.aspect=w/h
    const dpr=Math.min(devicePixelRatio,1.75,Math.sqrt(2220000/(w*h)))
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
    water.resize(canvas.width,canvas.height)
  }
  addEventListener('resize',fit)
  fit()
  function place(model:ReturnType<typeof createRider>,p:Pose,t:number){
    const r=road(p.s), g=r.grade,y=r.yaw
    const lean=.13*p.steer+.48*p.slide
    side.set(cos(y),0,sin(y))
    normal.set(sin(y)*g,Math.sqrt(1-g*g),-cos(y)*g)
    forward.crossVectors(side,normal)
    model.root.position.set(r.x,r.y+.012+p.air,r.z).addScaledVector(side,p.offset)
    model.root.quaternion.setFromRotationMatrix(basis.makeBasis(side,normal,forward))
    model.root.rotateY(-lean)
    model.pose(t,p.speed,p.steer,p.slide,p.air,p.phase)
  }
  function draw(r:Ride,t:number,dt:number,mode:string,g:Pose|undefined,mirror:boolean,reduced:boolean){
    const idle=mode==='menu',finish=mode==='finish'
    ending=finish?Math.min(1,ending+dt):0
    const p=idle?{...r,s:0,offset:1.15,speed:18,steer:.34+.06*sin(t*1.4),slide:.26,phase:0,air:0}:r
    const s=p.s, aim=road(s+6+p.speed*.24)
    ghost.root.visible=!!g&&!idle&&!finish&&Math.abs(g.s-s)<100&&Math.hypot(g.s-s,g.offset-p.offset)>.85
    if(g&&ghost.root.visible)place(ghost,g,r.time)
    place(player,p,t)
    sprayFX.update(t,p)
    const a=road(s), pace=clamp((p.speed-8)/18,0,1),narrow=cam.aspect<1.3
    const dist=idle?(portrait?3.75:3.15):(portrait?5.1:4.24)+.42*pace
    const behind=road(s-dist)
    const orbit=idle?(portrait?-.88:-1.22)+(!reduced?.065*sin(t*.63):0):ending*-1.4
    const railSafe=clamp(p.offset+orbit,-4.61,4.61)
    const height=idle?(portrait?1.13:1.22):1.46+p.air*.22
    cam.position.set(behind.x+cos(behind.yaw)*railSafe,behind.y+height,behind.z+sin(behind.yaw)*railSafe)
    const smooth=1-Math.exp(-dt*7)
    const desiredBank=reduced?0:idle?-.022:clamp(-p.steer*.076-p.slide*.055-a.curve*2,-.16,.16)
    bank+=(desiredBank-bank)*smooth
    const targetYaw=idle?a.yaw+(portrait?.16:.077):a.yaw+(aim.yaw-a.yaw)*.38+p.steer*.043
    look=idle||r.time<.02?targetYaw:look+(targetYaw-look)*(1-Math.exp(-dt*10))
    const pitch=idle?(portrait?.084:.171):.063+Math.asin(a.grade)-p.air*.05
    camTarget.set(sin(look),-Math.tan(pitch),-cos(look)).add(cam.position)
    cam.lookAt(camTarget)
    cam.rotateZ(bank)
    cam.fov=(portrait?70:narrow?61:55)+(idle||reduced?0:pace*6)
    cam.updateProjectionMatrix()
    water.draw(cam,s,player.root.position,mirror)
  }
  return {draw}
}
