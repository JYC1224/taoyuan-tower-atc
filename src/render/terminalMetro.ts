import * as THREE from 'three';
import {box,canvasTexture,cylinder,instances,material,seeded} from './primitives';
import {buildingRectEdges,solidSlabPanels,t2EscalatorOpenings,T2_FLOOR_LEVELS,type BuildingBounds,type BuildingRect} from './terminalBuildingLayout';
import {METRO_CONCOURSE_FLOOR as B1,METRO_PLATFORM_FLOOR as B2,terminal2MetroLayout} from './terminalMetroLayout';
import {buildEscalators} from './terminalEscalators';
import {hallAreaLight} from './terminalPublicHalls';
import {addCeilingLightReflections,addFloorContactShadows,terminalFloorMaterial} from './terminalFloorLighting';
import type {WalkSlope} from './terminalWalk';

type Layout=ReturnType<typeof terminal2MetroLayout>;
type Platform=Layout['platforms'][number];
type Part=Parameters<typeof instances>[3][number];
const unit=new THREE.BoxGeometry(1,1,1);
const steel=material('#a6aeae',.32,.61),frame=material('#394749',.48,.33);
const pale=material('#d9dcd6',.68,.10),wall=material('#aeb8b2',.60,.14);
const jade=new THREE.MeshStandardMaterial({color:'#aac4ba',roughness:.42,metalness:.085,emissive:'#556861',emissiveIntensity:.14});
const lightFace=new THREE.MeshBasicMaterial({color:'#fff6e7',toneMapped:false});
const coolLight=new THREE.MeshBasicMaterial({color:'#e7f6ff',toneMapped:false});
const transitBlue='#152943',blue='#203862';

function batch(parent:THREE.Object3D,finish:THREE.Material,items:Part[]){
 if(items.length)instances(parent,unit,finish,items).userData.staticFurnitureBatch=true;
}

function finishPlane(parent:THREE.Object3D,location:BuildingRect,y:number,finish:THREE.Material,ceiling=false){
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(location.width,location.depth),finish);
 plane.rotation.x=ceiling?Math.PI/2:-Math.PI/2;
 plane.position.set(location.x,y,location.z);
 plane.receiveShadow=!ceiling;
 parent.add(plane);
}

function roomsSlab(parent:THREE.Object3D,rect:BuildingRect,y:number,finish:THREE.Material,holes:BuildingRect[]=[]){
 for(const panel of solidSlabPanels(rect,holes)){
  box(parent,panel.width,.33,panel.depth,panel.x,y-.165,panel.z,wall);
  finishPlane(parent,panel,y+.011,finish);
 }
}

function sign(parent:THREE.Object3D,label:string,translation:string,x:number,y:number,z:number,width:number,heading:number,background=blue){
 const texture=canvasTexture(768,150,ctx=>{
  ctx.fillStyle=background;ctx.fillRect(0,0,768,150);
  ctx.fillStyle='#e9eef2';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 55px "Microsoft JhengHei", sans-serif';ctx.fillText(label,384,47,716);
  ctx.font='36px Arial, sans-serif';ctx.fillText(translation,384,110,716);
 });
 const plaque=new THREE.Mesh(new THREE.PlaneGeometry(width,.68),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));
 plaque.rotation.y=heading;plaque.position.set(x,y,z);plaque.userData.staticTerminalSign=true;parent.add(plaque);
}

function roomWalls(parent:THREE.Object3D,rect:BuildingRect,y:number,top:number,finish:THREE.Material,openWest=0,openEast=0){
 const {left,right,near,far}=buildingRectEdges(rect),height=top-y;
 for(const z of [near,far])box(parent,rect.width+.21,height,.23,rect.x,y+height/2,z,finish);
 for(const [x, opening] of [[left,openWest],[right,openEast]]){
  const span=(rect.depth-opening)/2;
  if(span<=.02)continue;
  for(const z of [near+span/2,far-span/2])box(parent,.22,height,span,x,y+height/2,z,finish);
 }
}

function roomLight(parent:THREE.Object3D,rect:BuildingRect,base:number,ceiling:number,intensity:number,color:string){
 const lamp=hallAreaLight(parent,rect.x,ceiling-.20,rect.z,rect.width,rect.depth,intensity,color);
 lamp.userData.hallLightBounds.bottom=base;
 return lamp;
}

function stoneTexture(){
 const noise=seeded(130203),map=canvasTexture(512,512,ctx=>{
  ctx.fillStyle='#bbb8aa';ctx.fillRect(0,0,512,512);
  for(let i=0;i<16000;i++){
   const x=noise()*512,z=noise()*512,w=.4+noise()*2.5;
   ctx.fillStyle=i%6?'rgba(54,55,50,.22)':'rgba(250,245,220,.38)';
   ctx.fillRect(x,z,w,w*.72);
  }
  ctx.strokeStyle='rgba(52,49,43,.32)';ctx.lineWidth=2;ctx.strokeRect(.8,.8,510.4,510.4);
 });
 map.wrapS=map.wrapT=THREE.RepeatWrapping;
 return map;
}

function floorMaterials(){
 const map=stoneTexture();
 const concourse=terminalFloorMaterial('polished',{color:'#e0edf5',map,bumpMap:map,bumpScale:.0026,emissive:'#a6adae',emissiveIntensity:.13});
 concourse.userData.worldUV=1/1.45;
 const gallery=concourse.clone();
 gallery.color.set('#efeadc');gallery.emissive.set('#a9a392');gallery.userData.worldUV=1/1.65;
 const platform=terminalFloorMaterial('satin',{color:'#f2f1ea',map,bumpMap:map,bumpScale:.0015,emissive:'#b3b7af',emissiveIntensity:.13});
 platform.userData.worldUV=1/.84;
 return {concourse,gallery,platform};
}

function muralWall(parent:THREE.Object3D,mural:BuildingRect){
 const random=seeded(132602),texture=canvasTexture(1024,384,ctx=>{
  const wash=ctx.createLinearGradient(0,0,950,400);
  wash.addColorStop(0,'#905437');wash.addColorStop(.49,'#c48655');wash.addColorStop(1,'#71422e');
  ctx.fillStyle=wash;ctx.fillRect(0,0,1024,384);
  for(let row=0;row<9;row++)for(let column=0;column<24;column++){
   const x=column*43+(row%2)*6,y=row*43;
   ctx.fillStyle=random()>.45?'rgba(255,180,109,.13)':'rgba(76,39,22,.21)';ctx.fillRect(x,y,42,42);
   ctx.fillStyle='rgba(255,180,130,.23)';ctx.fillRect(x+1,y+1,39,1);
  }
  ctx.save();ctx.translate(518,198);ctx.strokeStyle='#683a27';ctx.shadowColor='#523020';ctx.shadowBlur=6;ctx.lineWidth=5;
  for(let i=0;i<34;i++){
   const a=i*Math.PI/17,end=121+38*random();
   ctx.beginPath();ctx.moveTo(Math.cos(a)*86,Math.sin(a)*86);ctx.lineTo(Math.cos(a+.06)*end,Math.sin(a+.06)*end);ctx.stroke();
  }
  ctx.fillStyle='#b56e43';ctx.beginPath();ctx.arc(0,0,77,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#dea272';ctx.beginPath();ctx.arc(-3,-3,69,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<6;i++){
   const radius=28+i*6;
   ctx.beginPath();ctx.arc(0,0,radius,i*.61,i*.61+Math.PI*1.37);ctx.stroke();
  }
  ctx.restore();
  for(let i=0;i<14000;i++){
   ctx.fillStyle=i%2?'rgba(49,30,17,.10)':'rgba(255,218,154,.14)';ctx.fillRect(random()*1024,random()*384,1.2,1);
  }
 });
 const copper=new THREE.MeshStandardMaterial({color:'#fff4df',map:texture,bumpMap:texture,bumpScale:.034,metalness:.36,roughness:.60,emissive:'#a15335',emissiveMap:texture,emissiveIntensity:.48});
 box(parent,mural.width,4.18,mural.depth,mural.x,B1+2.09,mural.z,frame);
 const artwork=new THREE.Mesh(new THREE.PlaneGeometry(mural.depth-.34,3.9),copper);
 artwork.position.set(mural.x-mural.width/2-.009,B1+2.14,mural.z);artwork.rotation.y=-Math.PI/2;parent.add(artwork);
 box(parent,.16,.064,mural.depth-.55,mural.x-mural.width/2-.07,B1+4.12,mural.z,lightFace).castShadow=false;
}

function transferGallery(parent:THREE.Object3D,layout:Layout,finish:THREE.Material){
 const {gallery,mural}=layout,{left,right,near,far}=buildingRectEdges(gallery),top=B1+4.55;
 roomsSlab(parent,gallery,B1,finish);
 roomWalls(parent,gallery,B1,top,pale,gallery.depth,gallery.depth);
 box(parent,gallery.width,.20,gallery.depth,gallery.x,top+.10,gallery.z,pale);
 const trims:Part[]=[],panels:Part[]=[];
 for(const z of [near+.122,far-.122]){
  trims.push({x:gallery.x,y:B1+.16,z,sx:gallery.width,sy:.28,sz:.06});
  for(let x=left+.9;x<right-.45;x+=2.15)panels.push({x,y:B1+2.13,z,sx:2.12,sy:3.45,sz:.055});
 }
 batch(parent,frame,trims);batch(parent,wall,panels);
 for(const offset of [-4.1,4.1])box(parent,gallery.width-.8,.028,.21,gallery.x,top-.025,gallery.z+offset,lightFace).castShadow=false;
 roomLight(parent,gallery,B1,top,.86,'#fff0d8');
 muralWall(parent,mural);
 sign(parent,'A13 機場捷運','AIRPORT MRT',right-1.5,B1+3.48,gallery.z,6.1,Math.PI/2,transitBlue);
 sign(parent,'第二航廈・美食廣場','TERMINAL 2  /  FOOD COURT',left+1.6,B1+3.55,gallery.z,6.9,-Math.PI/2,transitBlue);
}

function fareGates(parent:THREE.Object3D,layout:Pick<Layout,'gates'|'dividers'|'hallColumns'|'service'>,floor:number=B1){
 const bodies:Part[]=[],caps:Part[]=[],readers:Part[]=[];
 for(const gate of layout.gates){
  const {x,z,width,depth}=gate;
  bodies.push({x,y:floor+.56,z,sx:width,sy:1.02,sz:depth});
  caps.push({x,y:floor+1.11,z,sx:width+.03,sy:.12,sz:depth+.027});
  for(const side of [-1,1])readers.push({x:x+side*.62,y:floor+1.179,z,sx:.21,sy:.018,sz:.20});
 }
 batch(parent,steel,bodies);batch(parent,material('#44354d',.44,.19),caps);
 batch(parent,new THREE.MeshBasicMaterial({color:'#72bd93',toneMapped:false}),readers);
 const partition=new THREE.MeshPhysicalMaterial({color:'#9bb5ad',transparent:true,opacity:.32,roughness:.28,depthWrite:false,forceSinglePass:true});
 for(const r of layout.dividers){
  box(parent,r.width,1.56,r.depth,r.x,floor+.86,r.z,partition).castShadow=false;
  box(parent,.29,.14,r.depth,r.x,floor+.12,r.z,frame);
  box(parent,.24,.087,r.depth,r.x,floor+1.68,r.z,steel);
 }
 addFloorContactShadows(parent,floor+.023,[...layout.gates,...layout.hallColumns,layout.service],.22);
}

function ticketOffice(parent:THREE.Object3D,{service,vending}:Pick<Layout,'service'|'vending'>,floor:number=B1,facing:1|-1=1){
 const glass=new THREE.MeshPhysicalMaterial({color:'#adc3c0',transparent:true,opacity:.26,roughness:.21,depthWrite:false,forceSinglePass:true});
 const ellipse=(y:number,height:number,finish:THREE.Material)=>{
  const mesh=cylinder(parent,1,1,height,service.x,y,service.z,finish,36);
  mesh.scale.set(service.width/2,1,service.depth/2);mesh.castShadow=false;
 };
 ellipse(floor+.1,.2,steel);ellipse(floor+.57,.94,jade);ellipse(floor+1.64,1.22,glass);ellipse(floor+2.57,.62,frame);
 for(let i=0;i<5;i++)ellipse(floor+2.29+i*.126,.046,steel);
 const display=material('#214463',.36,.025);
 for(const v of vending){
  box(parent,v.width,1.97,v.depth,v.x,floor+.99,v.z,steel);
  box(parent,v.width-.18,.56,.02,v.x,floor+1.48,v.z-v.depth/2-.013,display);
  box(parent,.36,.13,.027,v.x,floor+.91,v.z-v.depth/2-.02,frame);
 }
 sign(parent,'詢問處','INFORMATION',service.x+facing*(service.width/2+.041),floor+2.41,service.z,2.35,facing*Math.PI/2,transitBlue);
}

function stairGuard(parent:THREE.Object3D,platform:Platform,glass:THREE.Material){
 const hole=buildingRectEdges(platform.opening),y=B1+.47,side=platform.opening.landing!.edge;
 for(const x of [hole.left,hole.right]){
  box(parent,.045,.91,platform.opening.depth,x,y,platform.opening.z,glass).castShadow=false;
  box(parent,.118,.082,platform.opening.depth,x,y+.47,platform.opening.z,steel);
 }
 const z=side==='near'?hole.far:hole.near;
 box(parent,platform.opening.width,.91,.045,platform.opening.x,y,z,glass).castShadow=false;
 box(parent,platform.opening.width,.082,.115,platform.opening.x,y+.47,z,steel);
}

function concourse(parent:THREE.Object3D,layout:Layout,finish:THREE.MeshPhysicalMaterial){
 const {concourse:rect,gallery,gates,hallColumns}=layout,{left,right,near,far}=buildingRectEdges(rect),top=B1+4.46;
 roomsSlab(parent,rect,B1,finish,layout.platforms.map(p=>p.opening));
 roomWalls(parent,rect,B1,top,frame,0,gallery.depth);
 box(parent,rect.width,.2,rect.depth,rect.x,top+.10,rect.z,pale);
 const panels:Part[]=[],columns:Part[]=[],grid:Part[]=[],light:Part[]=[];
 for(const z of [near+.129,far-.129]){
  for(let x=left+1.0;x<right-.75;x+=1.93){
   for(const y of [B1+.74,B1+2.34,B1+3.63])panels.push({x,y,z,sx:1.88,sy:y>B1+3?1.0:1.53,sz:.064});
  }
 }
 for(const p of hallColumns){
  columns.push({x:p.x,z:p.z,y:(B1+top)/2,sx:p.width,sy:top-B1,sz:p.depth});
  box(parent,p.width+.06,.31,p.depth+.06,p.x,B1+.155,p.z,steel);
 }
 const pitch=3.12,first=left+2.8,last=right-1.9,rows=[rect.z-13,rect.z,rect.z+13] as const;
 for(let x=first;x<=last;x+=pitch){
  grid.push({x,y:top-.057,z:rect.z,sx:.12,sy:.115,sz:rect.depth-.3});
  for(const z of rows)light.push({x,y:top-.123,z,sx:.29,sy:.06,sz:.35});
 }
 for(let z=near+.65;z<far-.5;z+=1.42)grid.push({x:rect.x,y:top-.065,z,sx:rect.width-.35,sy:.10,sz:.062});
 batch(parent,jade,panels);batch(parent,pale,columns);batch(parent,steel,grid);batch(parent,lightFace,light);
 roomLight(parent,rect,B1,top,1.03,'#f1f7ef');
 addCeilingLightReflections(finish,{axis:'x',first,last,pitch,height:top-.12,rows},.21,1.03,rect);
 fareGates(parent,layout);ticketOffice(parent,layout);
 sign(parent,'A13 機場第二航廈站','AIRPORT TERMINAL 2',right-2.3,B1+3.58,rect.z,7.5,Math.PI/2,transitBlue);
 sign(parent,'←  2 月台          1 月台  →','TAIPEI                         ZHONGLI',gates[0].x+.84,B1+3.42,rect.z,9.4,Math.PI/2,transitBlue);
 sign(parent,'出口 1・第二航廈','EXIT 1  /  TERMINAL 2',gates[0].x-.84,B1+3.43,rect.z,7.9,-Math.PI/2,transitBlue);
 const glass=new THREE.MeshPhysicalMaterial({color:'#a6bebe',roughness:.24,transparent:true,opacity:.37,depthWrite:false,forceSinglePass:true});
 for(const platform of layout.platforms)stairGuard(parent,platform,glass);
}

function stationStairs(parent:THREE.Object3D,slope:WalkSlope){
 let s=slope;
 if(slope.axis==='x'){
  const rotated=new THREE.Group();
  rotated.rotation.y=Math.PI/2;
  parent.add(rotated);
  parent=rotated;
  s={...slope,center:-slope.center};
 }
 const dz=s.upperEnd-s.lowerEnd,rise=s.upperFloor-s.lowerFloor,n=Math.ceil(rise/.165),run=dz/n,riser=rise/n;
 const steps:Part[]=[],nosings:Part[]=[],handrails:Part[]=[];
 for(let i=0;i<n;i++){
  const z=s.lowerEnd+(i+.5)*run,y=s.lowerFloor+(i+.5)*riser;
  steps.push({x:s.center,y,z,sx:s.width,sy:riser,sz:Math.abs(run)});
  nosings.push({x:s.center,y:y+riser/2+.009,z:z-run*.41,sx:s.width-.05,sy:.016,sz:.043});
 }
 const length=Math.hypot(dz,rise),rx=-Math.atan(rise/dz),midZ=(s.upperEnd+s.lowerEnd)/2,midY=(s.lowerFloor+s.upperFloor)/2;
 for(const side of [-1,1]){
  const x=s.center+side*(s.width/2-.035);
  handrails.push({x,y:midY+.96,z:midZ,sx:.075,sy:.082,sz:length,rx});
  handrails.push({x,y:midY-.115,z:midZ,sx:.105,sy:.32,sz:length,rx});
  for(let step=0;step<=n;step+=4)handrails.push({x,y:s.lowerFloor+step*riser+.46,z:s.lowerEnd+step*run,sx:.051,sy:.94,sz:.052});
 }
 batch(parent,pale,steps);batch(parent,frame,nosings);batch(parent,steel,handrails);
}

function platformLift(parent:THREE.Object3D,{lift,side}:Platform){
 const x=lift.x-side*lift.width/2;
 for(const y of [B1,B2]){
  box(parent,lift.width,2.88,lift.depth,lift.x,y+1.44,lift.z,frame);
  for(const offset of [-.43,.43])box(parent,.035,2.23,.839,x-side*.018,y+1.25,lift.z+offset,steel);
  sign(parent,'月台電梯','LIFT',x-side*.04,y+2.57,lift.z,1.72,-side*Math.PI/2,transitBlue);
 }
}

function railPlatforms(parent:THREE.Object3D,layout:Layout,finish:THREE.Material){
 const {track}=layout,tracks=buildingRectEdges(track),bed=material('#2e3335',.92,.05);
 box(parent,track.width,.40,track.depth,track.x,B2-.99,track.z,bed);
 box(parent,track.width,.19,track.depth,track.x,B2+3.57,track.z,frame);
 const sleepers:Part[]=[];
 for(const x of [track.x-2.56,track.x+2.56]){
  for(const offset of [-.78,.78])box(parent,.083,.129,track.depth-.18,x+offset,B2-.67,track.z,steel);
  for(let z=tracks.near+.5;z<tracks.far;z+=.62)sleepers.push({x,y:B2-.75,z,sx:2.31,sy:.09,sz:.18});
 }
 batch(parent,wall,sleepers);
 for(const z of [tracks.near,tracks.far])box(parent,track.width,4.37,.22,track.x,B2+1.42,z,frame);

 const doorGlass=new THREE.MeshPhysicalMaterial({color:'#334951',roughness:.20,metalness:.13,transparent:true,opacity:.62,depthWrite:false,forceSinglePass:true});
 const tactile=material('#bda050',.77,.07);
 for(const platform of layout.platforms){
  const {bounds,trackEdgeX,side,opening,number}=platform,edge=buildingRectEdges(bounds),top=B2+3.67;
  roomsSlab(parent,bounds,B2,finish);
  const outerX=side<0?edge.left:edge.right;
  box(parent,.22,3.78,bounds.depth,outerX,B2+1.89,bounds.z,jade);
  for(const z of [edge.near,edge.far])box(parent,bounds.width,3.78,.24,bounds.x,B2+1.89,z,wall);
  for(const panel of solidSlabPanels(bounds,[opening]))box(parent,panel.width,.16,panel.depth,panel.x,top+.08,panel.z,pale);
  const glass:Part[]=[],uprights:Part[]=[],ceiling:Part[]=[],stripLights:Part[]=[];
  const bays=44,pitch=bounds.depth/bays;
  for(let i=0;i<bays;i++){
   const z=edge.near+pitch*(i+.5);
   // Driver-side PSD leaves stay closed during a walk on the platform.
   for(const offset of [-pitch*.244,pitch*.244])glass.push({x:trackEdgeX,y:B2+1.36,z:z+offset,sx:.045,sy:2.45,sz:pitch*.47});
   for(const offset of [-pitch/2,0])uprights.push({x:trackEdgeX,y:B2+1.4,z:z+offset,sx:.105,sy:2.8,sz:.064});
   if(z<opening.z-opening.depth/2-.5||z>opening.z+opening.depth/2+.5)
    ceiling.push({x:bounds.x,y:top-.115,z,sx:bounds.width-.20,sy:.16,sz:.167});
  }
  for(const offset of [1.1,8.7])stripLights.push({x:trackEdgeX+side*offset,y:top-.061,z:bounds.z,sx:.13,sy:.042,sz:bounds.depth-.75});
  batch(parent,doorGlass,glass);batch(parent,frame,uprights);batch(parent,pale,ceiling);batch(parent,coolLight,stripLights);
  box(parent,.21,.17,bounds.depth,trackEdgeX,B2+.09,bounds.z,frame);
  box(parent,.28,1.03,bounds.depth,trackEdgeX,B2+3.105,bounds.z,pale);
  box(parent,.48,.018,bounds.depth-.25,trackEdgeX+side*.59,B2+.029,bounds.z,tactile).castShadow=false;
  box(parent,.12,.019,bounds.depth-.25,trackEdgeX+side*.31,B2+.03,bounds.z,frame).castShadow=false;
  for(const offset of [-48,0,48]){
   const direction=number===1?'往高鐵桃園站／中壢':'往第一航廈／台北';
   sign(parent,`${number}  ${direction}`,number===1?'TAOYUAN HSR  /  ZHONGLI':'TERMINAL 1  /  TAIPEI',
    trackEdgeX+side*.155,B2+3.12,bounds.z+offset,6.5,side*Math.PI/2);
  }
  roomLight(parent,bounds,B2,top,.89,'#e8f3ff');
  platformLift(parent,platform);
  stationStairs(parent,platform.stairs);
 }
 buildEscalators(parent,layout.platforms.flatMap(p=>p.escalators));
}

export {batch as metroBatch,sign as metroSign,roomsSlab as metroSlab,roomLight as metroAreaLight,
 floorMaterials as metroFloorMaterials,fareGates as buildMetroFareLine,ticketOffice as buildMetroTicketOffice,
 stationStairs as buildMetroStairs};

export function buildTerminal2Metro(parent:THREE.Object3D,b:BuildingBounds){
 const layout=terminal2MetroLayout(b),finishes=floorMaterials();
 transferGallery(parent,layout,finishes.gallery);
 concourse(parent,layout,finishes.concourse);
 railPlatforms(parent,layout,finishes.platform);
 // Retain the basement slab around both tall terminal flights and enclose
 // their sides through the otherwise unoccupied service level.
 for(const hole of t2EscalatorOpenings(b,2)){
  const height=-B1,edges=buildingRectEdges(hole);
  for(const x of [edges.left-.09,edges.right+.09])box(parent,.16,height,hole.depth,x,B1+height/2,hole.z,pale);
  roomLight(parent,hole,B1,.18,.77,'#fff2df');
  // Both banks empty toward an end wall. Arrows face the descending traveler
  // and point toward the west-side corridor on opposite sides of their view.
  const north=hole.z<b.z,wallInset=b.depth/2-2.29;
  const capBottom=T2_FLOOR_LEVELS[1]-.34,capTop=T2_FLOOR_LEVELS[2],capHeight=capTop-capBottom;
  box(parent,hole.width+.34,capHeight,.18,hole.x,capBottom+capHeight/2,north?edges.near-.084:edges.far+.084,pale);
  sign(parent,north?'←  A13 機場捷運':'A13 機場捷運  →','AIRPORT MRT',hole.x,B1+2.85,
   b.z+(north?-wallInset:wallInset),5.9,north?0:Math.PI,transitBlue);
 }
}
