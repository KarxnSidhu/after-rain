import * as T from 'three'
import {road} from './route.ts'

// Project the panoramic illustration on view rays, also for the reflected camera.
const panorama = `
vec3 coast(vec3 ray) {
  float bearing=atan(ray.x,-ray.z);
  vec2 tex=vec2(.5+bearing*.29, .206+asin(clamp(ray.y,-1.,1.))*1.16);
  tex.y=max(.012,tex.y);
  return texture2D(sky,tex).rgb;
}`
export function makeWater(scene:T.Scene,renderer:T.WebGLRenderer){
  const tex=new T.TextureLoader().load('./sky.webp')
  tex.wrapS=T.MirroredRepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  const sky=new T.Mesh(new T.SphereGeometry(505,40,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sky:{value:tex}},
    vertexShader:`varying vec3 ray;void main(){ray=position; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,
    fragmentShader:`varying vec3 ray;uniform sampler2D sky;`+panorama+`
    void main(){gl_FragColor=vec4(coast(normalize(ray)),1.);
    #include <colorspace_fragment>
    }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=-20
  scene.add(sky)
  const pt:number[]=[],uv:number[]=[],idx:number[]=[]
  for(let s=-40;s<=383;s+=.5){
    const r=road(s), n=pt.length/3
    for(const t of [-5.15,5.15]){
      pt.push(r.x+Math.cos(r.yaw)*t,r.y,r.z+Math.sin(r.yaw)*t)
      uv.push(t,s)
    }
    if(n)idx.push(n-2,n-1,n,n,n-1,n+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pt,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  const reflection=new T.WebGLRenderTarget(640,360,{depthBuffer:true})
  const virtual=new T.PerspectiveCamera()
  const transform=new T.Matrix4()
  const rider=new T.Vector3()
  const uniforms={sky:{value:tex},mirrorTex:{value:reflection.texture},mirrorVP:{value:transform},
    rider:{value:rider},quality:{value:1}}
  const asphalt=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,
    vertexShader:`
    varying vec3 world;varying vec2 strip; varying vec4 mirrorClip;
    uniform mat4 mirrorVP;
    void main(){
      world=position;strip=uv;mirrorClip=mirrorVP*vec4(position,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader:`
    varying vec3 world; varying vec2 strip; varying vec4 mirrorClip;
    uniform sampler2D mirrorTex,sky;
    uniform vec3 rider;uniform float quality;
    `+panorama+`
    float hash(vec2 p){
      vec3 v=fract(vec3(p.xyx)*.1031);
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float smoothNoise(vec2 p){
      vec2 u=fract(p),i=floor(p); u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
    }
    float line(float d,float halfWidth){
      float aa=max(.002,fwidth(d)*.56);
      return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(d));
    }
    void main(){
      float t=strip.x,s=strip.y;
      float dist=distance(cameraPosition,world);
      vec3 viewRay=normalize(world-cameraPosition);
      float grit=hash(floor(world.xz*103.));
      float broad=smoothNoise(strip*vec2(.42,.153));
      float mid=smoothNoise(strip*vec2(1.55,.68));
      float texel=smoothNoise(strip*vec2(5.,3.));
      float depth=.53*broad+.3*mid+.12*texel+.05*grit;
      float wet=smoothstep(.34,.58,depth+.105*(1.-smoothstep(2.,11.,abs(s))));
      float crown=.75+.25*cos(t*3.9);
      float grain=(grit-.5)*(1.-smoothstep(2.,18.,dist));
      vec3 base=vec3(.088,.115,.17)*(crown+.34*grain+.28*mid);
      vec2 coord=mirrorClip.xy/max(.001,mirrorClip.w)*.5+.5;
      coord+=vec2(texel-.5,mid-.5)*(.005+(1.-wet)*.034)+grain*.003;
      vec3 reflected=texture2D(mirrorTex,clamp(coord,.001,.999)).rgb;
      float fade=1.-smoothstep(13.,42.,dist);
      vec3 skyRay=reflect(viewRay,normalize(cross(dFdx(world),dFdy(world))));
      vec3 shine=mix(coast(skyRay),reflected,quality*fade);
      vec3 col=mix(base,shine,(.16+.68*wet)*(.66+.34*fade));
      float yellow=line(t,.095), white=line(abs(t)-4.78,.079);
      float paint=max(yellow,white);
      vec3 pigment=mix(vec3(.96,.49,.022),vec3(.86,.91,.96),white);
      col=mix(col,pigment*(1.+.15*grain),paint*(.96-.13*wet));
      float gate=step(299.,s)*step(s,300.);
      float check=mod(floor(t*2.)+floor(s*2.),2.);
      col=mix(col,vec3(.045+.9*check),gate*.91);
      if(s>192. && s<210.){
        float arrow=line(mod(s-abs(t)*-.47,4.)-2.,.21)*(1.-smoothstep(1.4,1.6,abs(t)));
        col=mix(col,vec3(.98,.7,.15),arrow*.85);
      }
      vec2 p=world.xz-rider.xz;
      float contact=exp(-dot(p*vec2(4.,2.),p*vec2(4.,2.)));
      float shade=exp(-dot(p-vec2(.43,-.25),p-vec2(.43,-.25))*2.);
      col*=1.-(.45*contact+.25*shade)/(1.+abs(world.y-rider.y)*3.);
      col=mix(col,vec3(.57,.79,.97),smoothstep(50.,210.,dist));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }))
  scene.add(asphalt)
  const plane=new T.Plane(),normal=new T.Vector3(),pos=new T.Vector3(),forward=new T.Vector3()
  const clips=[plane]
  return {
    resize(w:number,h:number){
      const ratio=Math.min(.68,1024/w,660/h)
      reflection.setSize(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio)))
    },
    draw(cam:T.PerspectiveCamera,s:number,foot:T.Vector3,high:boolean){
      rider.copy(foot)
      uniforms.quality.value=high?1:0
      if(high){
        const r=road(s)
        pos.set(r.x,r.y,r.z)
        normal.set(Math.sin(r.yaw)*r.grade,Math.sqrt(1-r.grade*r.grade),-Math.cos(r.yaw)*r.grade)
        plane.setFromNormalAndCoplanarPoint(normal,pos)
        plane.constant+=.052
        cam.updateMatrixWorld()
        virtual.copy(cam)
        virtual.position.sub(pos).reflect(normal).add(pos)
        virtual.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal).negate()
        cam.getWorldDirection(forward).reflect(normal).add(virtual.position)
        virtual.lookAt(forward)
        virtual.updateMatrixWorld()
        transform.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse)
        asphalt.visible=false
        renderer.clippingPlanes=clips
        renderer.setRenderTarget(reflection)
        renderer.render(scene,virtual)
        renderer.setRenderTarget(null)
        renderer.clippingPlanes=[]
        asphalt.visible=true
      }
      renderer.render(scene,cam)
    }
  }
}
