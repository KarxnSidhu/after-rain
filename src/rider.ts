import * as THREE from 'three'

// Metres. A part is one vertex-coloured draw, regardless of the number of seams,
// patches or fittings. Build in joint-local space so poses never rebuild geometry.
const V = THREE.Vector3
const navy = 0x18284e, blue = 0x29477d, light = 0x4166a0, shadow = 0x101a39
const ivory = 0xfff4da, orange = 0xff6016, gold = 0xffb334, sole = 0xffe6bf
const rubber = 0x141b2e, hair = 0x2b1f33, hairLight = 0x503349, skin = 0xe89a70
type Ring = [y:number, rx:number, rz:number, z?:number, x?:number]

class Shape {
  points: number[] = []
  indices: number[] = []
  colours: number[] = []
  vertex(color: number,x:number,y:number,z:number) {
    const c = new THREE.Color(color)
    this.points.push(x,y,z)
    this.colours.push(c.r,c.g,c.b)
  }
  // Cross sections run bottom to top. They may shift off-axis for soft folds.
  loft(color:number, rings:Ring[], count=12) {
    const start = this.points.length / 3
    for (const [y,rx,rz,z=0,x=0] of rings) {
      const at = this.points.length / 3
      for(let i=0;i<count;i++) {
        const a = 2*Math.PI*i/count
        this.vertex(color, x+Math.cos(a)*rx,y,z+Math.sin(a)*rz)
        if(at>start) {
          const b=at+i, d=at+(i+1)%count
          this.indices.push(b-count,b,d-count,d-count,b,d)
        }
      }
    }
  }
  oval(color:number, x:number,y:number,z:number, rx:number,ry:number,rz:number, n=10) {
    const rings:Ring[]=[]
    for (let i=0;i<=6;i++) {
      const a=i*Math.PI/6, m=Math.sin(a)
      rings.push([y-ry*Math.cos(a),rx*m,rz*m,z,x])
    }
    this.loft(color,rings,n)
  }
  // Add triangles pointing toward the back of the rider.
  decal(color:number,points:number[][]) {
    const j=this.points.length/3
    for(const [x,y,z] of points) this.vertex(color,x,y,z)
    for(let i=1;i<points.length-1;i++) this.indices.push(j,j+i,j+i+1)
  }
  // Rotate primitives just added around the local origin and translate them.
  place(add:()=>void, x:number,y:number,z:number, rotX=0,rotY=0,rotZ=0) {
    const start=this.points.length
    add()
    const rot=new THREE.Euler(rotX,rotY,rotZ)
    const p=new V()
    for(let i=start;i<this.points.length;i+=3) {
      p.fromArray(this.points,i).applyEuler(rot)
      this.points[i]=p.x+x
      this.points[i+1]=p.y+y
      this.points[i+2]=p.z+z
    }
  }
  geometry() {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.points,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colours,3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

function deck(s:Shape) {
  // Maple deck with raised tips, amber rails and a narrower grip surface.
  for (const [color,y,w,d] of [[orange,-.013,.132,.52],[gold,.002,.132,.52],[rubber,.006,.125,.51]]) {
    const start=s.points.length
    s.loft(color, [[y-.014,0,0],[y-.011,w,d],[y,w,d],[y,0,0]],36)
    for(let i=start;i<s.points.length;i+=3) {
      const z=s.points[i+2]
      s.points[i]=Math.min(.132,Math.max(-.132,s.points[i]*1.41))
      s.points[i+1]+=.045*Math.pow(Math.abs(z)/d,7)
    }
  }
  for(const end of [-.35,.35]) {
    s.oval(0x819bb3,0,-.065,end,.124,.016,.018)
    s.oval(0x333b50,0,-.04,end,.046,.032,.03)
    for (const side of [-1,1]) {
      s.place(()=>{
        s.loft(0xf33318,[[-.034,0,0],[-.034,.036,.036],[-.028,.043,.043],[.028,.043,.043],[.034,.036,.036],[.034,0,0]],16)
        s.loft(0x671622,[[-.035,.022,.022],[.035,.022,.022]])
        for(const tip of [-.035,.035]) s.oval(0xffbc53,0,tip,0,.017,.004,.017,8)
      },side*.116,-.065,end,0,0,Math.PI/2)
    }
  }
}

function shoe(s:Shape) {
  s.loft(sole,[[-.109,0,0,-.038],[-.108,.061,.154,-.038],[-.086,.062,.155,-.038],[-.08,0,0,-.038]],16)
  s.loft(rubber,[[-.086,.06,.152,-.038],[-.06,.06,.142,-.034],[-.045,.056,.126,-.029],
    [-.019,.049,.09,.006],[.009,.046,.07,.01],[.023,.04,.063,.01],[.023,0,0]],16)
  for(const k of [-1,1]) {
    s.place(()=>s.oval(ivory,0,0,0,.004,.009,.067,8),k*.054,-.053,-.022,-.16)
  }
  for(let i=0;i<3;i++) s.oval(ivory,0,-.035+i*.008,-.121+i*.016,.041,.005,.008,8)
  s.oval(orange,0,-.018,.089,.021,.014,.005,8)
}

function jacket(s:Shape) {
  s.loft(shadow,[[-.014,0,0],[-.012,.151,.117],[.039,.15,.112]])
  s.loft(blue,[[.015,.143,.111],[.04,.178,.136],[.089,.183,.136,.014],[.153,.161,.131,.009],
    [.226,.17,.123],[.292,.185,.137,-.003],[.352,.193,.129],[.399,.18,.101],[.43,.101,.086],[.43,0,0]],20)
  s.loft(navy,[[.077,.166,.131,.015],[.11,.181,.14,.013],[.134,.176,.131,.012],[.156,.156,.123,.015]],16)
  s.loft(0xfbb686,[[.399,.061,.066],[.56,.058,.061]],12)
  s.loft(navy,[[.362,.12,.094],[.415,.147,.124,.013],[.456,.129,.105,.013],[.462,.082,.085]],16)
  s.loft(orange,[[.44,.11,.09],[.457,.132,.11,.012],[.464,.128,.109,.012],[.462,.087,.088]],16)
  for(const side of [-1,1]){
    s.oval(navy,.151*side,.36,.005,.085,.069,.09)
    // Mirrored swift wings on the back of the jacket.
    const patch=(col:number,coords:number[][])=>{
      const pts=coords.map(([u,y])=>[side*u,y,.142-.34*u*u/.18])
      s.decal(col,side<0?pts.reverse():pts)
    }
    patch(orange,[[0,.225],[.047,.246],[.111,.335],[.018,.287]])
    patch(gold,[[.05,.26],[.092,.292],[.128,.321]])
    patch(orange,[[.039,.239],[.073,.247],[.093,.273]])
  }
  s.decal(gold,[[-.014,.26,.143],[0,.229,.143],[.014,.26,.143],[0,.284,.143]])
}
function helmet(s:Shape) {
  s.oval(skin,0,-.01,-.005,.101,.136,.107,16)
  s.oval(hair,0,.001,.031,.109,.135,.1,16)
  for(const k of [-1,1]) {
    s.oval(hair,k*.093,-.017,-.034,.026,.117,.049)
    s.oval(rubber,k*.101,-.035,.007,.017,.074,.037)
    s.oval(orange,k*.11,-.053,.007,.011,.019,.019)
    s.oval(0x2c1c2c,k*.041,-.023,-.102,.015,.011,.006)
  }
  s.loft(navy,[[-.018,.111,.119,.003],[-.016,.134,.147,.002],[.007,.137,.149,.002],[.018,.127,.141]],20)
  s.loft(ivory,[[-.004,.134,.146],[.008,.142,.154],[.06,.138,.15],[.104,.117,.129],
    [.132,.085,.096],[.15,.047,.054],[.155,0,0]],24)
  // Cut-in rear vents and a high-visibility twin stripe.
  for(const k of [-1,1]) {
    s.oval(navy,k*.064,.055,.133,.022,.007,.007)
    s.oval(navy,k*.112,.032,.088,.013,.007,.013)
    s.place(()=>s.oval(shadow,0,0,0,.01,.006,.038),k*.048,.146,0,0,0,-k*.32)
    if(k===1) s.loft(orange,[[.021,.142,.156],[.033,.142,.156]],24)
  }
}

function ponytail(s:Shape) {
  s.oval(orange,0,.002,0,.048,.036,.04)
  for(let i=-2;i<=2;i++) {
    const k=i*.021
    s.place(()=>s.loft(i===1?hairLight:hair,[
      [0,0,0,0,k*.4],
      [.063,.027,.029,-.012,k*.68],
      [.16,.034,.052,-.052,k-.027],
      [.256,.03,.051,-.055,k*1.19-.06],
      [.34,.031,.049,.004,k*1.36-.075],
      [.411+k,.02,.041,.112,k*1.85-.095],
      [.49+k,0,0,.17-Math.abs(k),k*3-.13]
    ],8),0,0,0,Math.PI/2)
  }
}

function thigh(s:Shape) {
  s.loft(skin,[[-.461,0,0],[-.424,.061,.063],[-.36,.078,.08],[-.246,.092,.104],[-.12,.093,.104],[-.1,0,0]])
  s.loft(shadow,[[-.231,0,0],[-.228,.105,.11],[-.197,.107,.116],[-.095,.113,.124],[-.003,.111,.125],[.05,.093,.099],[.088,0,0]])
  s.loft(navy,[[-.225,.106,.113],[-.209,.109,.116]])
  s.loft(rubber,[[-.437,.075,.075],[-.419,.088,.089],[-.375,.085,.088],[-.353,.079,.083],[-.353,0,0]])
}
function shin(s:Shape) {
  s.loft(skin,[[-.412,0,0],[-.38,.037,.04],[-.24,.051,.055],[-.145,.064,.072],[-.035,.056,.056],[0,.055,.066]])
  s.loft(ivory,[[-.425,.04,.042],[-.361,.043,.045],[-.253,.054,.059],[-.241,.056,.061],[-.239,0,0]])
  for(const y of [-.288,-.264]) s.loft(navy,[[y,.055,.06],[y+.013,.055,.06]])
  s.loft(rubber,[[-.112,0,0],[-.109,.069,.071],[-.038,.08,.079],[.008,.081,.087],[.033,0,0]])
  s.oval(navy,0,0,0,.085,.086,.09)
}
function sleeve(s:Shape) {
  s.loft(blue,[[-.35,0,0],[-.326,.082,.079],[-.305,.098,.091],[-.262,.089,.083],[-.216,.091,.083],[-.16,.089,.082],[-.061,.096,.092],[0,.091,.089],[.051,.068,.061],[.07,0,0]])
  s.loft(ivory,[[-.157,.093,.086],[-.114,.096,.089]])
  s.loft(orange,[[-.18,.093,.086],[-.165,.092,.086]])
  s.loft(light,[[-.266,.091,.087],[-.241,.093,.085]])
}
function wrist(s:Shape,side:number) {
  s.loft(navy,[[-.292,.048,.046],[-.253,.058,.054],[-.248,.069,.064],[-.22,.067,.061],
    [-.182,.085,.078],[-.147,.079,.071],[-.11,.087,.079],[-.078,.08,.078],[0,.089,.084],[.033,.071,.066],[.055,0,0]])
  s.loft(blue,[[-.19,.082,.076],[-.168,.087,.08],[-.151,.081,.073]])
  s.loft(orange,[[-.26,.058,.057],[-.243,.058,.056]])
  s.oval(rubber,0,-.321,0,.046,.071,.032)
  s.oval(0x354265,side*.036,-.321,0,.015,.042,.029)
  s.oval(shadow,side*.031,-.332,-.031,.016,.035,.016)
  for(let i=0;i<4;i++) s.oval(rubber,i*.018-.027,-.374,-.009,.012,.043-Math.abs(i-1.4)*.007,.017,6)
}

const down = new V(0,-1,0)
const clamp01=(n:number)=>Math.max(0,Math.min(1,n))

export function createRider() {
  const root=new THREE.Group()
  const material=new THREE.MeshLambertMaterial({vertexColors:true})
  function part(parent:THREE.Object3D,build:(s:Shape)=>void) {
    const builder=new Shape()
    build(builder)
    const m=new THREE.Mesh(builder.geometry(),material)
    m.castShadow=true
    parent.add(m)
    return m
  }
  const board=part(root,deck)
  const pelvis=part(root,s=>s.oval(shadow,0,.004,0,.175,.136,.134,16))
  const torso=part(root,jacket)
  const head=part(torso,helmet)
  const tail=part(head,ponytail)
  head.position.set(0,.569,-.006)
  tail.position.set(0,-.043,.105)
  const sides=[-1,1].map(k=>({
    k, foot:part(root,shoe), upper:part(root,thigh), lower:part(root,shin),
    arm:part(root,sleeve), hand:part(root,s=>wrist(s,k))
  }))
  // Reuse all scratch vectors. Solve the knee on a circle around the hip-to-ankle axis.
  const axis=new V(), pole=new V(), joint=new V(), dir=new V()
  const L1=.435, L2=.417
  function pose(time:number,speed:number,steer:number,slide:number,air:number,phase:number) {
    const pace=clamp01(speed/27)
    const skid=Math.abs(slide)
    const jump=Math.sin(Math.PI*clamp01(phase))
    const unload=clamp01(air*4)
    const ripples=.006*Math.sin(time*(3+pace*8))
    const turn=steer*.58+slide*.42
    const lean=turn*(.34+.09*pace)
    const height=.966-pace*.087-skid*.121+turn*turn*.011+ripples
    const flip=clamp01((phase-.12)/.66)
    board.position.y=.108
    board.rotation.set(jump*.21,0,-2*Math.PI*flip*flip*(3-2*flip))
    pelvis.position.set(.092*turn-.006,height,.049)
    pelvis.rotation.set(-.12,-.93+lean*.22,-.12*turn,'ZXY')
    torso.position.copy(pelvis.position)
    torso.position.y+=.065
    const fold=.364+pace*.31+skid*.31-jump*.1
    torso.rotation.set(-fold,-.46+.13*Math.sin(time*2)*pace+.24*turn,-lean,'ZXY')
    // Keep the eyes tracking the exit even as the shoulders bank into the bend.
    head.rotation.set(fold*.82,.39-.41*turn,lean*.42+.02*Math.cos(time*3),'YXZ')
    tail.rotation.set(-.28*pace+.11*Math.sin(time*9)-jump*.15,
      .21*Math.sin(time*4)-.32+.49*turn,.13*Math.sin(time*7))

    for(const {k,foot,upper,lower,arm,hand} of sides) {
      foot.position.set(-.017+k*jump*.074,.225+jump*(.214-.028*k),k*(.266-.068*jump))
      foot.rotation.set(k*.11*jump,-1.21-.24*k,.04*jump*k)
      upper.position.set(k*.097,-.012,0).applyQuaternion(pelvis.quaternion).add(pelvis.position)
      axis.subVectors(foot.position,upper.position)
      const dist=axis.length()
      axis.multiplyScalar(1/dist)
      const along=(L1*L1-L2*L2+dist*dist)/(2*dist)
      const radius=Math.sqrt(Math.max(0,L1*L1-along*along))
      pole.set(.84+k*.12+.25*turn,0,-.74+k*.44)
      pole.addScaledVector(axis,-pole.dot(axis)).normalize()
      joint.copy(upper.position).addScaledVector(axis,along).addScaledVector(pole,radius)
      upper.quaternion.setFromUnitVectors(down,dir.subVectors(joint,upper.position).normalize())
      lower.position.copy(joint)
      lower.quaternion.setFromUnitVectors(down,dir.subVectors(foot.position,lower.position).normalize())

      // The outside arm counterbalances. The inside glove reaches toward the road.
      arm.position.set(k*.18,.365,.004).applyQuaternion(torso.quaternion).add(torso.position)
      const inside=Math.max(0,k*turn), outside=Math.max(0,-k*turn)
      dir.set(k*(.53+outside*.75+unload*.91),-.64+outside*.78-.61*inside+.49*unload,
        .70+k*.21+.4*pace-.81*inside).normalize()
      arm.quaternion.setFromUnitVectors(down,dir)
      hand.position.copy(arm.position).addScaledVector(dir,.307)
      dir.set(k*(.82+outside+.83*unload),-.87+.92*outside-.77*inside+.63*unload,
        -.52+.49*pace+.23*k-.35*inside).normalize()
      hand.quaternion.setFromUnitVectors(down,dir)
    }
  }
  pose(0,0,0,0,0,0)
  return {root,pose}
}
