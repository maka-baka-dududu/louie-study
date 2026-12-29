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
      const wave = y + 3.1*Math.sin(x*.01227 + 4*Math.cos(y*.02454)) + 1.2*Math.sin(x*.0368+y*.07363)
      const brightness=wood?222+14*Math.sin(wave*.18408)+7*Math.sin(wave*1.3131)+8*Math.sin(wave*.589)+21*(rnd()-.5):
       style==='limestone'?229+7*Math.sin(wave*.123)+5*Math.sin(wave*.42)+12*(rnd()-.5)-((rnd()<.017)?rnd()*55:0):
       fiber?221+34*(rnd()-.5)+8*Math.sin(local*2.4)+((a+2*b)%4)*4:
       style==='tile'?238+8*(rnd()-.5)+4*Math.sin(wave*.02454+x*.01227):241+16*(rnd()-.5)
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
    const vertical = name === 'walnut' && !horizontal
    const u=side?p.z:p.x,v=horizontal?-p.z:p.y
    uv[i*2]=(vertical?v:u)*scale
    uv[i*2+1]=(vertical?u:v)*scale
    uv1[i*2]=(p.x+8)/16
    uv1[i*2+1]=1-(p.z+6.5)/16
  }
  geom.setAttribute('uv',new THREE.BufferAttribute(uv,2))
  if(['tile','carpet','ash','weave'].includes(name))geom.setAttribute('uv1',new THREE.BufferAttribute(uv1,2))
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
      for(let i=0;i<3;i++)soft(-5.85+i*1.06,-4.17+s*1.013,.66,.65,.72)
    }
    soft(0,-1.72,1.72,.54,.88);soft(-4.777,-4.17,2.52,1.23,.79)
    soft(4.15,-4.03,1.94,1.08,.78);soft(4.15,-5.01,.79,.71,.78)
    soft(.36,-4.17,.48,3.13,.84);soft(3.6,-5.91,4.04,.48,.79)
    soft(7.22,-4,1.01,2.65,.94);soft(6.15,-4,.74,.82,.71)
    soft(0,8.64,12,.72,.65)
    for(const x of [3.246,5.058])soft(x,-4.032,.72,.96,.81)
    map.needsUpdate=true
  }
  return {map,update}
}

// Atmospheric perspective outside the glazing. Instanced city, a single draw call.
function skyline(root,rnd){
  const facade=finishMap(512,1024,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#b6c9d3');sky.addColorStop(.5,'#839daa');sky.addColorStop(1,'#576e7e')
    g.fillStyle=sky;g.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=16){
      g.fillStyle=['#324d681a','#5068813a','#f3f3ea55','#fff7d21a'][Math.floor(rnd()*4)]
      g.fillRect(x,y,15,24)
      g.fillStyle='#f9fafc55';g.fillRect(x,y,x%64===0?2:1,24)
      g.fillStyle='#4054678a';g.fillRect(x,y+24,16,5)
      if(rnd()<.2){g.fillStyle='#f5eed878';g.fillRect(x,y,15,8+rnd()*11)}
    }
    g.fillStyle='#dae0db';g.fillRect(0,0,w,6)
    g.fillStyle='#41566b';g.fillRect(0,6,w,4)
  })
  const geometry=new THREE.BoxGeometry(1,1,1)
  const mat=new THREE.MeshBasicMaterial({map:facade})
  const blocks=new THREE.InstancedMesh(geometry,mat,92)
  const dummy=new THREE.Object3D()
  for(let i=0;i<46;i++){
    const theta=i*2.39996,dist=35+rnd()*51
    const height=15+rnd()*29+(i%7===0?10:0)
    const w=6+rnd()*9,d=6+rnd()*7
    const tone=new THREE.Color([0xf4eee1,0xa3b9c8,0xc1d4d9,0xd9c8b3][i%4])
    dummy.rotation.y=(i%4)*.19
    for (let j=0;j<2;j++) {
      dummy.position.set(dist*Math.cos(theta), (j?height+1:height/2)-33,dist*Math.sin(theta))
      dummy.scale.set(j?w*.64:w,j?2:height,j?d*.62:d)
      dummy.updateMatrix()
      blocks.setMatrixAt(i*2+j,dummy.matrix)
      blocks.setColorAt(i*2+j,tone)
    }
  }
  root.add(blocks)
  return blocks
}

export function furnish(model){
 const rnd=randomStream()
 const textures=new Map()
 const contact=floorContacts()
 const finishes={limestone:['limestone',.48],walnut:['oak',.57],weave:['carpet',.64],textile:['carpet',1.62],tile:['tile',1/2.24],carpet:['carpet',1/2.4],mesh:['carpet',2.05],ash:['oak',.62],oak:['oak',.86],ceiling:['ceiling',.76]}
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
      mat.emissiveIntensity=1.45
      mat.toneMapped=false
    }
    if(name==='cove'){mat.emissive.set(0xffc375);mat.emissiveIntensity=1.6;mat.toneMapped=false}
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
     float rails = 1.-smoothstep(.02,.56,abs(abs(atLamp.x)-1.18));
     float shade = smoothstep(1.,7.,abs(hqPosition.x));
     outgoingLight*=.8+.18*shade;
     outgoingLight+=vec3(1.,.79,.51)*rails*.17;
   `:`
     float spread=exp(-3.*abs(abs(hqPosition.x)-1.51)) + .5*exp(-2.*abs(abs(hqPosition.x)-6.54));
     float edge = min(8.-abs(hqPosition.x), min(8.7-hqPosition.z, min(abs(hqPosition.z+2.),hqPosition.z+6.5)));
     outgoingLight *= .72+.21*smoothstep(.0,.53,edge);
     outgoingLight+=vec3(1.,.85,.68)*spread*.25;
   `)+'\n#include <opaque_fragment>')
 }
}
