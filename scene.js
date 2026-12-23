import * as T from './vendor/build/three.module.min.js'
const view=document.querySelector('#view')
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
const canvas=renderer.domElement
view.append(canvas)
const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
const rotor=new T.Group()
scene.add(rotor,new T.HemisphereLight(0xffffff,0xffe7cf,1.75))
const sun=new T.DirectionalLight(0xfff9eb,2.1)
sun.position.set(-4,8,6)
scene.add(sun)
let yaw=0,pitch=.47,zoom=1,span=1
function draw(){
 const aspect=view.clientWidth/view.clientHeight
 const h=span*Math.max(1,1.58/aspect)/zoom
 Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h})
 camera.position.set(0,12*Math.sin(pitch),12*Math.cos(pitch))
 camera.lookAt(0,0,0)
 camera.updateProjectionMatrix()
 renderer.render(scene,camera)
}
new ResizeObserver(()=>{
 renderer.setSize(view.clientWidth,view.clientHeight)
 draw()
}).observe(view)
function add(parent,geometry,color,x,y,z,metal=false){
 const part=new T.Mesh(geometry,new T.MeshStandardMaterial({color,metalness:metal?.55:0,roughness:.62}))
 part.position.set(x,y,z)
 parent.add(part)
 return part
}
function paper(parent,w,h,d,color,x,y,z){
 return add(parent,new T.BoxGeometry(w,h,d),color,x,y,z)
}
const gold=0xffba12,ink=0x20334a
let length,body
export function build({size,wing,clips}){
 rotor.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 rotor.clear()
 length=size/4
 const width=length/2,blade=length*wing/8
 body=length-blade
 span=.59*length**.78*Math.max(1,wing/4.3)
 rotor.position.set(0,body*.36,0)
 rotor.rotation.set(0,yaw-.99,0)
 const neck=body*.22
 paper(rotor,width,neck,.004,gold,0,-neck/2,0)
 paper(rotor,width/3,body-neck,.009,0xffb20b,0,-(body+neck)/2,0)
 for(const s of [-1,1]){
  const arm=new T.Group()
  rotor.add(arm)
  arm.rotation.y=s<0?Math.PI:0
  arm.rotation.x=-.12
  paper(arm,width/2,.004,blade,0xffcb28,width/4,0,blade/2)
  for(const u of [.84,.91]) paper(arm,width/2+.001,.005,.035*blade,ink,width/4,0,u*blade)
  // folded side flaps
  const flap=paper(rotor,width/6,body-neck,.004,s>0?0xffc420:0xffa100,s*width/12,-(body+neck)/2,.013)
  flap.rotation.y=s*.11
 }
 for(let i=0;i<clips;i++){
  const pts=[new T.Vector3(.018,.04,.024)]
  for(const [y,r,start,z] of [[.13,.018,0,.024],[.003,.022,Math.PI,.024],[.14,.026,0,-.018]]){
   for(let j=0;j<=16;j++){
    const a=start+j*Math.PI/16
    pts.push(new T.Vector3(r*Math.cos(a),y+r*Math.sin(a),y===.003?z-.042*(j/16)**6:z))
   }
  }
  pts.push(new T.Vector3(-.026,.03,-.018))
  add(rotor,new T.TubeGeometry(new T.CatmullRomCurve3(pts),100,.004,10),0x647386,(i-(clips-1)/2)*.06*length,-body,0,true).scale.setScalar(length)
 }
 draw()
}
export function fly(progress,angle){
 rotor.position.y=body*.36-span*.24*progress
 rotor.rotation.y=yaw-.99+angle
 rotor.rotation.z=.06*Math.sin(angle)
 draw()
}
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
 if(!canvas.hasPointerCapture(e.pointerId))return
 yaw+=e.movementX*.012
 rotor.rotation.y+=e.movementX*.012
 pitch=T.MathUtils.clamp(pitch+e.movementY*.008,-1.4,1.4)
 draw()
}
document.querySelector('#plus').onclick=()=>{zoom=Math.min(3,zoom*1.2);draw()}
document.querySelector('#minus').onclick=()=>{zoom=Math.max(.4,zoom/1.2);draw()}
document.querySelector('#home').onclick=()=>{
 rotor.rotation.y-=yaw
 yaw=0;pitch=.47;zoom=1;draw()
}