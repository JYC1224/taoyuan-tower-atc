import * as THREE from 'three';
import {instances,material} from './primitives';
import type {EscalatorSlope} from './terminalCirculationLayout';

const unit=new THREE.BoxGeometry(1,1,1);
const tread=material('#7c8582',.38,.58),riser=material('#4b5554',.52,.42),groove=material('#adb4af',.34,.65);
const skirt=material('#65706e',.38,.52),rubber=material('#252d2d',.34,.16),landing=material('#b8bfbb',.34,.48),comb=material('#d0ad57',.48,.34);
const glass=new THREE.MeshPhysicalMaterial({color:'#c2d5d4',roughness:.18,metalness:.08,transparent:true,opacity:.27,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
type Part=Parameters<typeof instances>[3][number];

export function buildEscalators(parent:THREE.Object3D,flights:readonly EscalatorSlope[]){
 buildEscalatorRows(parent,flights.filter(flight=>flight.axis==='z'));
 const crosswise=flights.filter(flight=>flight.axis==='x');
 if(!crosswise.length)return;
 const rotated=new THREE.Group();
 rotated.rotation.y=Math.PI/2;
 parent.add(rotated);
 buildEscalatorRows(rotated,crosswise.map(flight=>({...flight,axis:'z',center:-flight.center})));
}

function buildEscalatorRows(parent:THREE.Object3D,flights:readonly EscalatorSlope[]){
 const treads:Part[]=[],risers:Part[]=[],grooves:Part[]=[],landings:Part[]=[],plates:Part[]=[],skirts:Part[]=[],panels:Part[]=[],rails:Part[]=[];
 for(const {center:x,width,lowerFloor,upperFloor,lowerEnd,upperEnd} of flights){
  const rise=upperFloor-lowerFloor,dz=upperEnd-lowerEnd,run=Math.abs(dz),direction=Math.sign(dz);
  const mid=(lowerFloor+upperFloor)/2,coreZ=(lowerEnd+upperEnd)/2,tilt=-direction*Math.atan2(rise,run),length=Math.hypot(rise,run);
  const count=Math.max(1,Math.ceil(rise/.17)),stepRise=rise/count,stepRun=dz/count,bodyWidth=width+.22;
  for(let i=0;i<count;i++){
   const z=lowerEnd+(i+.5)*stepRun,y=lowerFloor+(i+1)*stepRise;
   treads.push({x,y:y-.035,z,sx:width,sy:.07,sz:Math.abs(stepRun)*.965});
   risers.push({x,y:y-stepRise/2,z:lowerEnd+i*stepRun,sx:width,sy:stepRise,sz:.045});
   for(const offset of [-.065,.065])grooves.push({x,y:y+.004,z:z+offset,sx:width*.94,sy:.012,sz:.014});
  }
  for(const [z,y,side] of [[lowerEnd,lowerFloor,-1],[upperEnd,upperFloor,1]]){
   landings.push({x,y:y+.016,z:z+direction*side*.62,sx:bodyWidth+.08,sy:.025,sz:1.22});
   plates.push({x,y:y+.038,z,sx:width+.04,sy:.022,sz:.12});
  }
  for(const side of [-1,1]){
   const railX=x+side*(bodyWidth/2-.015);
   skirts.push({x:railX,y:mid+.17,z:coreZ,sx:.12,sy:.34,sz:length,rx:tilt});
   panels.push({x:railX,y:mid+.49,z:coreZ,sx:.055,sy:.98,sz:length-1.1,rx:tilt});
   rails.push({x:railX,y:mid+1.04,z:coreZ,sx:.14,sy:.12,sz:length-1.15,rx:tilt});
  }
 }
 for(const [finish,items,receiveShadow] of [
  [tread,treads,true],[riser,risers,true],[groove,grooves,true],[landing,landings,true],[comb,plates,true],
  [skirt,skirts,false],[glass,panels,false],[rubber,rails,false],
 ] as const){
  if(!items.length)continue;
  const mesh=instances(parent,unit,finish,items);
  mesh.receiveShadow=receiveShadow;
  mesh.userData.staticFurnitureBatch=true;
 }
}
