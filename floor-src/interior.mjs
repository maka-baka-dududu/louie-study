import * as THREE from "three";

// World-space finishes keep the grain continuous across meshes joined for export.
function finishMap(width,height,paint){
  const c=document.createElement("canvas")
  c.width=width;c.height=height
  paint(c.getContext("2d"),width,height)
  const texture=new THREE.CanvasTexture(c)
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping
  texture.anisotropy=4
  texture.colorSpace=THREE.SRGBColorSpace
  return texture
}
function randomStream(){
  let n=136331
  return ()=>(n=Math.imul(1664525,n)+1013904223>>>0)/4294967296
}
function grain(rnd,style){
  return finishMap(512,512,(g,w,h)=>{
    const img=g.createImageData(w,h)
    const fiber=style==='carpet',wood=style==='oak'
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const a=x>>7,b=y>>7, index=4*(x+w*y)
      const local=fiber?(((a+b)%2?x:y)%128):0
      const brightness=wood?240+6*Math.sin(y*.2+Math.sin(x*.012)*2.9)+6*Math.sin(y*2.05+Math.cos(x*.043)*.9)+11*(rnd()-.5):
       fiber?221+34*(rnd()-.5)+8*Math.sin(local*2.4)+((a+2*b)%4)*4:
       style==='tile'?249+6*(rnd()-.5):241+16*(rnd()-.5)
      img.data[index]=img.data[index+1]=img.data[index+2]=brightness
      img.data[index+3]=255
    }
    g.putImageData(img,0,0)
    if(style==='tile'||fiber){
      g.fillStyle=fiber?'#41495230':'#68696285'
      for(let i=0;i<512;i+=fiber?128:256){
        g.fillRect(i,0,1.2,512);g.fillRect(0,i,512,1.2)
      }
    }
    if(wood){
      g.fillStyle='#6c543633'
      for(let i=0;i<512;i+=64)g.fillRect(0,i,512,1)
    }
  })
}
function project(mesh,name,scale){
  const geom=mesh.geometry,pos=geom.attributes.position,normal=geom.attributes.normal
  const p=new THREE.Vector3(),n=new THREE.Vector3()
  const uv=new Float32Array(pos.count*2),uv1=new Float32Array(pos.count*2)
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
    n.fromBufferAttribute(normal,i).transformDirection(mesh.matrixWorld)
    const horizontal=Math.abs(n.y)>.67,side=Math.abs(n.x)>.67
    uv[i*2]=(side?p.z:p.x)*scale
    uv[i*2+1]=(horizontal?-p.z:p.y)*scale
    uv1[i*2]=(p.x+8)/16
    uv1[i*2+1]=1-(p.z+6.5)/16
  }
  geom.setAttribute('uv',new THREE.BufferAttribute(uv,2))
  if(['tile','carpet','ash'].includes(name))geom.setAttribute('uv1',new THREE.BufferAttribute(uv1,2))
}

// One softly filtered contact map for the whole floor. Redraw only when desks move.
function floorContacts(){
  const map=finishMap(1024,1024,()=>{})
  map.colorSpace=THREE.NoColorSpace
  map.channel=1
  const g=map.image.getContext('2d')
  let key
  const update=seats=>{
    const layout=Array.from(seats.values(),r=>r.root.position.toArray().join(',')).join('/')
    if(layout===key)return
    key=layout
    g.setTransform(1,0,0,1,0,0)
    g.fillStyle='white';g.fillRect(0,0,1024,1024)
    g.setTransform(64,0,0,64,512,416)
    function soft(x,z,sx,sz,opacity){
      g.save()
      g.translate(x,z);g.scale(sx,sz)
      const grad=g.createRadialGradient(0,0,0,0,0,1)
      grad.addColorStop(0,'rgba(0,0,0,'+opacity+')')
      grad.addColorStop(.48,'rgba(0,0,0,'+opacity*.62+')')
      grad.addColorStop(1,'rgba(0,0,0,0)')
      g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore()
    }
    if(seats.size<8)soft(5.38,3.79,1.74,.799,.84)
    for(const {root,index} of seats.values()){
      const {x,z}=root.position
      const sc=root.scale.x
      soft(x,z,1.96*sc,1.25,.70)
      soft(x,z+.56,.78,.74,.68)
      for(let i=0;i<5;i++)soft(x-.26*Math.sin(i*1.2566),z+.57+.26*Math.cos(i*1.2566),.09,.098,.97)
      soft(x-.10,z+.10,.145,.206,.87)
      soft(x+.10,z+.10,.145,.206,.87)
      soft(x+(index%2?-1:1)*.65*sc,z-.06,.47,.58,.84)
      for(const s of [-1,1]){
        soft(x+s*.94*sc,z-.14,.19,.72,.81)
        for(const dz of [-.47,.2])soft(x+s*.94*sc,z+dz,.098,.11,.81)
      }
    }
    for(let s of [-1,1]){
      for(let z of [.26,3.33,6.43])soft(s*7.43,z,.68,1.61,.8)
      for(let z of [-5.73,-1.3,7.49])soft(s*(z>7?6.69:7.37),z,.44,.47,.92)
      soft(s*4,-2,5.5,.25,.53);soft(s*7.97,1,.52,13,.76)
      for(let i=0;i<4;i++)soft(-5.5+i,-4.15+s*1.03,.66,.65,.56)
    }
    soft(0,-1.65,2.37,.54,.86);soft(-4,-4.15,3.33,1.26,.76)
    soft(3.58,-3.45,2.85,1.08,.65);soft(3.58,-4.36,.79,.71,.65)
    soft(7.22,-4,1.01,2.65,.94);soft(6.15,-4,.74,.82,.71)
    soft(0,8.64,12,.72,.65)
    for(const x of [2.35,4.81])soft(x,-3.45,.72,.96,.75)
    map.needsUpdate=true
  }
  return {map,update}
}

// Atmospheric perspective outside the glazing. Instanced city, a single draw call.
function skyline(root,rnd){
  const facade=finishMap(512,1024,(g,w,h)=>{
    g.fillStyle='#acbdc6';g.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=16){
      g.fillStyle=['#7594ac','#6c8496','#748fa5','#9fb5c2','#cedae0'][Math.floor(rnd()*5)]
      g.fillRect(x,y,15,24)
      g.fillStyle='#f9fafc66';g.fillRect(x,y,1,24)
      g.fillStyle='#485c734a';g.fillRect(x,y+24,16,3)
      if(rnd()<.3){g.fillStyle='#e9e4d56c';g.fillRect(x,y,15,10)}
    }
  })
  const geometry=new THREE.BoxGeometry(1,1,1)
  const mat=new THREE.MeshBasicMaterial({map:facade})
  const blocks=new THREE.InstancedMesh(geometry,mat,66)
  const dummy=new THREE.Object3D()
  for(let i=0;i<66;i++){
    const theta=i*2.4,dist=31+rnd()*44
    const height=13+rnd()*40
    dummy.position.set(dist*Math.cos(theta),height/2-29,dist*Math.sin(theta))
    dummy.scale.set(7+rnd()*9,height,8+rnd()*6)
    dummy.updateMatrix()
    blocks.setMatrixAt(i,dummy.matrix)
    blocks.setColorAt(i,new THREE.Color().setScalar(.84+rnd()*.38))
  }
  root.add(blocks)
  return blocks
}

export function furnish(model){
 const rnd=randomStream()
 const textures=new Map()
 const contact=floorContacts()
 const finishes={tile:['tile',1/2.24],carpet:['carpet',1/2.4],mesh:['carpet',2.05],ash:['oak',.62],oak:['oak',.86],ceiling:['ceiling',.76]}
 const glazed=new Set(['glass','film'])
 model.updateMatrixWorld(true)
 model.traverse(obj=>{
    if(!obj.isMesh)return
    const mat=obj.material, name=mat.name
    if(glazed.has(name)){
      mat.transparent=true;mat.depthWrite=false;mat.side=THREE.FrontSide
      mat.envMapIntensity=.62
    }
    if(['leaf','olive','spring','fern'].includes(name))mat.side=THREE.DoubleSide
    if(name==='lamp'||name==='down'){
      mat.emissive.set(name==='lamp'?0xfff7e8:0xffebc8)
      mat.emissiveIntensity=2.8
      mat.toneMapped=false
    }
    if(name==='tile'||name==='ceiling')luminousFinish(mat,name==='tile')
    if(!finishes[name])return
    const [style,scale]=finishes[name]
    if(!textures.has(style))textures.set(style,grain(rnd,style))
    mat.map=textures.get(style)
    project(obj,name,scale)
    if(obj.geometry.attributes.uv1)mat.aoMap=contact.map
 })
 const city=skyline(model.getObjectByName('Envelope'),rnd)
 return {update:contact.update,dispose(){city.dispose();contact.map.dispose()}}
}
// Trace a reflected view ray to the light grid in the ceiling. The blurred
// rectangular footprint approximates a satin finish without a second render.
function luminousFinish(mat,isTile){
 mat.customProgramCacheKey=()=>isTile?'porcelain':'acoustic'
 mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 hqPosition;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
   #include <worldpos_vertex>
   hqPosition=(modelMatrix*vec4(transformed,1.)).xyz;
   `)
   shader.fragmentShader='varying vec3 hqPosition;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',(isTile?`
     vec3 eyeDir = normalize(hqPosition-cameraPosition);
     vec2 atLamp = hqPosition.xz + eyeDir.xz * (3.035/max(.001,-eyeDir.y));
     vec2 nearest = clamp(floor(atLamp/vec2(3.,2.4)+.5),vec2(-2.,-2.),vec2(2.,3.))*vec2(3.,2.4);
     vec2 delta = abs(atLamp-nearest) - vec2(.21,.53);
     float blur=.19+.42*(1.+eyeDir.y);
     float sheen = 1.-smoothstep(-.18,blur,length(max(vec2(0.),delta))+min(0.,max(delta.x,delta.y)));
     outgoingLight*=.82+.12*smoothstep(1.,7.,abs(hqPosition.x));
     outgoingLight+=vec3(.99,.97,.89)*sheen*.26;
   `:`
     vec2 delta=mod(hqPosition.xz+vec2(1.5,1.2),vec2(3.,2.4))-vec2(1.5,1.2);
     float spread = exp(-2.*dot(delta*vec2(1.1,.82),delta*vec2(1.1,.82)));
     float edge = min(8.-abs(hqPosition.x), min(8.7-hqPosition.z, min(abs(hqPosition.z+2.),hqPosition.z+6.5)));
     outgoingLight *= .79+.22*smoothstep(.0,.53,edge);
     outgoingLight+=vec3(1.,.968,.89)*spread*.23;
   `)+'\n#include <opaque_fragment>')
 }
}
