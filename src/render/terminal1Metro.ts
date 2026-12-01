import * as THREE from 'three';
import {box,canvasTexture,instances,material,seeded} from './primitives';
import {buildingRectEdges,solidSlabPanels,T1_FLOOR_LEVELS,type BuildingBounds,type BuildingRect} from './terminalBuildingLayout';
import {
 T1_METRO_CONCOURSE_FLOOR as HALL,T1_METRO_PLATFORM_FLOOR as PLATFORM,T1_METRO_PARKING_FLOOR as GRADE,
 terminal1MetroLayout,type MetroDoor,
} from './terminal1MetroLayout';
import {buildEscalators} from './terminalEscalators';
import {
 buildMetroFareLine,buildMetroStairs,buildMetroTicketOffice,metroAreaLight,metroBatch,metroFloorMaterials,metroSign,metroSlab,
} from './terminalMetro';
import {addCeilingLightReflections,addFloorContactShadows} from './terminalFloorLighting';
import {t1CheckInTimber} from './terminalPublicHalls';
import type {WalkSlope} from './terminalWalk';

type Layout=ReturnType<typeof terminal1MetroLayout>;
type Part=Parameters<typeof metroBatch>[2][number];
const violet='#573482',navy='#172630',cream=material('#dedcd2',.53,.08);
const pearl=material('#e6e8e2',.76,.03),trim=material('#373d40',.53,.32);
const teal=material('#719694',.44,.19),steel=material('#babec0',.35,.64);
const lighting=new THREE.MeshBasicMaterial({color:'#fff6e8',toneMapped:false});
const glass=new THREE.MeshPhysicalMaterial({color:'#9fbfbd',roughness:.26,transparent:true,opacity:.27,depthWrite:false,forceSinglePass:true});

function walls(parent:THREE.Object3D,room:BuildingRect,top:number,doors:readonly MetroDoor[],finish:THREE.Material,lined=false){
 const {left,right,near,far}=buildingRectEdges(room),height=top-HALL;
 for(const edge of [{axis:'x',at:left,start:near,end:far},{axis:'x',at:right,start:near,end:far},
  {axis:'z',at:near,start:left,end:right},{axis:'z',at:far,start:left,end:right}] as const){
  const panel=(start:number,end:number)=>{
   if(end-start<.025)return;
   const along=(start+end)/2,isX=edge.axis==='x',x=isX?edge.at:along,z=isX?along:edge.at;
   box(parent,isX?.20:end-start,height,isX?end-start:.20,x,HALL+height*.5,z,finish);
   if(lined)box(parent,isX?.227:end-start,.20,isX?end-start:.227,x,HALL+.104,z,trim);
  };
  let start=edge.start;
  for(const door of doors.filter(d=>d.axis===edge.axis&&Math.abs(d.at-edge.at)<.01).sort((a,b)=>a.start-b.start)){
   if(door.end<=start||door.start>=edge.end)continue;
   panel(start,Math.min(edge.end,door.start));
   start=Math.max(start,door.end);
  }
  panel(start,edge.end);
 }
}

function ceiling(parent:THREE.Object3D,room:BuildingRect,top:number,holes:readonly BuildingRect[]=[]){
 for(const panel of solidSlabPanels(room,holes))
  box(parent,panel.width,.16,panel.depth,panel.x,top+.08,panel.z,pearl);
}

/** Draw guard glass along a top opening, leaving its landing fully open. */
function guard(parent:THREE.Object3D,opening:BuildingRect,slope:WalkSlope){
 const {left,right,near,far}=buildingRectEdges(opening),y=slope.upperFloor;
 const rail=(x:number,z:number,w:number,d:number)=>{
  box(parent,w,.92,d,x,y+.46,z,glass).castShadow=false;
  box(parent,Math.max(.12,w),.074,Math.max(.12,d),x,y+.93,z,steel).castShadow=false;
 };
 if(slope.axis==='x'){
  for(const z of [near,far])rail(opening.x,z,opening.width,.050);
  rail(slope.upperEnd>slope.lowerEnd?left:right,opening.z,.05,opening.depth);
 }else{
  for(const x of [left,right])rail(x,opening.z,.05,opening.depth);
  rail(opening.x,slope.upperEnd>slope.lowerEnd?near:far,opening.width,.05);
 }
}

function shaftLining(parent:THREE.Object3D,opening:BuildingRect,ceiling:number,slope:WalkSlope){
 const {left,right,near,far}=buildingRectEdges(opening),height=slope.upperFloor-ceiling,y=ceiling+height/2;
 const lowerAtStart=slope.lowerEnd<slope.upperEnd;
 // Close the end above the lower ceiling so the walker never sees the site
 // subgrade. Keep the full passage below that ceiling clear.
 if(slope.axis==='x'){
  for(const z of [near-.083,far+.083])box(parent,opening.width,height,.16,opening.x,y,z,pearl);
  box(parent,.175,height,opening.depth+.33,lowerAtStart?left-.082:right+.082,y,opening.z,pearl);
 }else{
  for(const x of [left-.083,right+.083])box(parent,.16,height,opening.depth,x,y,opening.z,pearl);
  box(parent,opening.width+.33,height,.175,opening.x,y,lowerAtStart?near-.082:far+.082,pearl);
 }
}

function buildTransfers(parent:THREE.Object3D,layout:Layout,finish:THREE.Material){
 const {terminalBank,basementBank,parkingBank,elbow,connector,junction,parkingPassage,doors}=layout;
 const [upper]=terminalBank.escalators,[lower]=basementBank.escalators,[parking]=parkingBank.escalators;
 const fixtures:Part[]=[];
 for(const room of [elbow,connector,junction,parkingPassage]){
  const top=HALL+(room===connector?3.18:3.88);
  const holes=room===elbow?[basementBank.opening]:room===parkingPassage?[parkingBank.opening]:[];
  metroSlab(parent,room,HALL,finish);walls(parent,room,top,doors,cream,true);ceiling(parent,room,top,holes);
  metroAreaLight(parent,room,HALL,top,.97,'#fff3dc');
  if(room===connector){
   for(const side of [-1,1]){
    fixtures.push({x:room.x,y:top-.056,z:room.z+side*(room.depth/2-.30),sx:room.width-.37,sy:.045,sz:.11});
    const panels:Part[]=[];
    for(let x=room.x-room.width/2+1.1;x<room.x+room.width/2-.79;x+=2.24)
     panels.push({x,y:HALL+1.66,z:room.z+side*(room.depth/2-.117),sx:2.16,sy:2.55,sz:.042});
    metroBatch(parent,pearl,panels);
   }
  }else{
   for(let z=room.z-room.depth/2+1.8;z<room.z+room.depth/2-1;z+=3.35)
    if(!holes.some(h=>Math.abs(z-h.z)<h.depth/2))fixtures.push({x:room.x,y:top-.043,z,sx:2.35,sy:.047,sz:.18});
  }
 }
 metroBatch(parent,lighting,fixtures);
 for(const bank of [terminalBank,basementBank,parkingBank])guard(parent,bank.opening,bank.escalators[0]);
 shaftLining(parent,basementBank.opening,HALL+3.86,lower);
 shaftLining(parent,parkingBank.opening,HALL+3.86,parking);
 buildEscalators(parent,[...terminalBank.escalators,...basementBank.escalators,...parkingBank.escalators]);

 metroSign(parent,'↓  B1 美食廣場・A12 機捷','FOOD COURT  /  AIRPORT MRT',upper.upperEnd-.90,upper.upperFloor+2.89,terminalBank.opening.z,5.5,Math.PI/2,violet);
 metroSign(parent,'←  B2 連通道・機場捷運','A12 AIRPORT MRT',upper.lowerEnd-4.35,upper.lowerFloor+2.64,terminalBank.opening.z,5.9,Math.PI/2,navy);
 metroSign(parent,'↓  B2 機場捷運','AIRPORT MRT',basementBank.opening.x,lower.upperFloor+2.9,lower.upperEnd-.55,6.0,Math.PI,violet);
 metroSign(parent,'←  A12 機場第一航廈站','AIRPORT TERMINAL 1 STATION',elbow.x,HALL+2.70,elbow.z+elbow.depth/2-.128,6.2,Math.PI,violet);
 metroSign(parent,'↑  A12 機場第一航廈站','AIRPORT TERMINAL 1 STATION',connector.x+8.6,HALL+2.72,connector.z,6.7,-Math.PI/2,violet);
 metroSign(parent,'↑  第一航廈・美食廣場','TERMINAL 1  /  FOOD COURT',connector.x-8.6,HALL+2.72,connector.z,6.35,Math.PI/2,navy);
 metroSign(parent,'←  A12 驗票大廳','TICKET CONCOURSE',junction.x+junction.width/2-.128,HALL+2.70,connector.z,6.1,-Math.PI/2,violet);
 metroSign(parent,'←  1 號停車場','EXIT 1  /  PARKING LOT 1',junction.x,HALL+3.15,junction.z,5.7,-Math.PI/2,navy);
 metroSign(parent,'第一航廈  →','TERMINAL 1',parkingPassage.x,HALL+2.72,junction.z-10,4.9,Math.PI,navy);
}

function terminalCeilingArt(){
 const map=canvasTexture(1024,256,ctx=>{
  ctx.fillStyle='#c3c9c6';ctx.fillRect(0,0,1024,256);
  for(let y=0;y<256;y+=6){
   ctx.fillStyle=y%30===0?'#a7aead':'#aeb6b1';ctx.fillRect(0,y,1024,1.35);
  }
  const names=['TOKYO','HOUSTON','PARIS','TAOYUAN'];
  ctx.font='bold 152px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<names.length;i++){
   ctx.fillStyle='#8d9894';ctx.fillText(names[i],i*256+129,133,231);
   ctx.fillStyle='#e1e4de';ctx.fillText(names[i],i*256+127,128,231);
  }
 });
 return new THREE.MeshStandardMaterial({color:'#fff',map,roughness:.81,metalness:.06,emissive:'#9daaa4',emissiveIntensity:.24});
}

function buildFoodCourt(parent:THREE.Object3D,{foodCourt:room,dining,planters}:Layout,baseFinish:THREE.MeshPhysicalMaterial){
 const floor=T1_FLOOR_LEVELS[0],top=floor+3.66,edge=buildingRectEdges(room),oak=t1CheckInTimber();
 const floorFinish=baseFinish.clone();
 floorFinish.color.set('#85877e');floorFinish.emissive.set('#61635b');floorFinish.userData.worldUV=1/1.15;
 const surface=new THREE.Mesh(new THREE.PlaneGeometry(room.width,room.depth),floorFinish);
 surface.rotation.x=-Math.PI/2;surface.position.set(room.x,floor+.020,room.z);surface.receiveShadow=true;parent.add(surface);
 box(parent,room.width,.102,room.depth,room.x,top+.05,room.z,trim);
 const ribs:Part[]=[],fixtures:Part[]=[],lightFaces:Part[]=[],disks:Part[]=[];
 const first=edge.near+3.3,last=edge.far-2.7,pitch=6.55,rows=[room.x-14,room.x,room.x+14] as const;
 for(let z=edge.near+.28;z<edge.far-.22;z+=.39)ribs.push({x:room.x,y:top-.105,z,sx:room.width-.18,sy:.176,sz:.081});
 for(let z=first;z<=last;z+=pitch)for(const x of rows){
  fixtures.push({x,y:top-.203,z,sx:.62,sy:.068,sz:.29});
  for(const dx of [-.158,.158])lightFaces.push({x:x+dx,y:top-.247,z,sx:.194,sy:.029,sz:.164});
 }
 for(let z=first+2.0;z<last;z+=pitch*2)for(const [x,width] of [[room.x-8,2.48],[room.x-2,1.82],[room.x+6,2.83]])
  disks.push({x,y:top-.267,z,sx:width,sy:.115,sz:width});
 metroBatch(parent,oak,ribs);metroBatch(parent,trim,fixtures);metroBatch(parent,lighting,lightFaces);
 const discBatch=instances(parent,new THREE.CylinderGeometry(.5,.5,1,30),pearl,disks);
 discBatch.userData.staticFurnitureBatch=true;discBatch.receiveShadow=false;
 box(parent,room.width,.45,.43,room.x,top-.28,edge.far-.16,oak);
 metroSign(parent,'美食廣場','FOOD COURT',room.x,top-.29,edge.far+.073,4.25,0,'#62473b');
 metroAreaLight(parent,room,floor,top,1.26,'#ffdfb5');
 addCeilingLightReflections(floorFinish,{axis:'z',first,last,pitch,height:top-.24,rows},.19,.92,room);

 const wood:Part[]=[],benches:Part[]=[],tables:Part[]=[],legs:Part[]=[],leaves:Part[]=[];
 for(const {x,z,depth} of dining){
  tables.push({x,y:floor+.795,z,sx:1.22,sy:.091,sz:depth-.19});
  for(const dx of [-.49,.49])for(const dz of [-.88,.88])legs.push({x:x+dx,y:floor+.378,z:z+dz,sx:.069,sy:.72,sz:.069});
  for(const side of [-1,1]){
   wood.push({x:x+side*1.69,y:floor+.213,z,sx:.74,sy:.404,sz:depth});
   benches.push({x:x+side*1.61,y:floor+.462,z,sx:.83,sy:.144,sz:depth-.04},
    {x:x+side*1.98,y:floor+.765,z,sx:.21,sy:.49,sz:depth-.04});
  }
 }
 const rnd=seeded(122026);
 for(const p of planters){
  wood.push({x:p.x,y:floor+.415,z:p.z,sx:p.width,sy:.83,sz:p.depth});
  box(parent,p.width,.37,p.depth,p.x,floor+1.005,p.z,glass).castShadow=false;
  box(parent,p.width+.05,.065,p.depth+.054,p.x,floor+1.215,p.z,steel);
  for(let z=p.z-p.depth/2+.19;z<p.z+p.depth/2-.14;z+=.31)
   for(const dx of [-.21,.21])leaves.push({x:p.x+dx,y:floor+.98+rnd()*.08,z,sx:.24+rnd()*.16,sy:.19+rnd()*.15,sz:.31,
    ry:rnd()*Math.PI,color:rnd()<.66?'#4c654a':'#697754'});
 }
 metroBatch(parent,oak,wood);metroBatch(parent,material('#c7b9a6',.74,.015),benches);metroBatch(parent,pearl,tables);metroBatch(parent,steel,legs);
 const plants=instances(parent,new THREE.IcosahedronGeometry(.5,1),material('#f5f3e5',.86),leaves);
 plants.userData.staticFurnitureBatch=true;plants.receiveShadow=false;
 addFloorContactShadows(parent,floor+.030,[...planters,...dining],.29);
}

function liftDoors(parent:THREE.Object3D,lift:BuildingRect,y:number){
 box(parent,lift.width,3.25,lift.depth,lift.x,y+1.625,lift.z,teal);
 const front=lift.z-lift.depth/2-.062;
 for(const dx of [-.87,.87]){
  box(parent,1.49,2.39,.072,lift.x+dx,y+1.23,front,trim);
  for(const leaf of [-.335,.335])box(parent,.651,2.22,.046,lift.x+dx+leaf,y+1.165,front-.047,steel);
 }
 metroSign(parent,'月台電梯','LIFTS',lift.x,y+2.79,front-.05,2.62,Math.PI,navy);
}

function ticketHall(parent:THREE.Object3D,layout:Layout,finish:THREE.MeshPhysicalMaterial){
 const {concourse:room,banks,doors,gates,hallColumns,lift}=layout,edge=buildingRectEdges(room),top=HALL+4.25;
 metroSlab(parent,room,HALL,finish,banks.map(b=>b.opening));walls(parent,room,top,doors,trim);ceiling(parent,room,top);
 const panels:Part[]=[],posts:Part[]=[],beams:Part[]=[],lamps:Part[]=[],ledges:Part[]=[];
 for(const z of [edge.near+.124,edge.far-.124]){
  for(let x=edge.left+.95;x<edge.right-1;x+=1.75)
   for(const y of [HALL+.64,HALL+1.97,HALL+3.37])panels.push({x,y,z,sx:1.69,sy:1.28,sz:.034});
  ledges.push({x:room.x,y:HALL+.08,z,sx:room.width,sy:.157,sz:.076});
 }
 for(const column of hallColumns)posts.push({x:column.x,y:HALL+(top-HALL)/2,z:column.z,sx:column.width,sy:top-HALL,sz:column.depth});
 const first=edge.left+2,last=edge.right-1.80,pitch=2.75,rows=[room.z-11.4,room.z,room.z+11.4] as const;
 for(let x=first;x<=last;x+=pitch){
  beams.push({x,y:top-.081,z:room.z,sx:.36,sy:.13,sz:room.depth-.32});
  for(const z of rows)lamps.push({x:x+1.0,y:top-.035,z,sx:.25,sy:.047,sz:.25});
 }
 const canopy=terminalCeilingArt();
 for(const offset of [9.2,17.45,25.70,33.95]){
  const strip=new THREE.Mesh(new THREE.PlaneGeometry(10.8,1.38),canopy);
  strip.rotation.x=Math.PI/2;strip.rotation.z=Math.PI/2;strip.position.set(edge.left+offset,top-.013,room.z);
  parent.add(strip);
 }
 metroBatch(parent,teal,panels);metroBatch(parent,pearl,posts);metroBatch(parent,cream,beams);
 metroBatch(parent,lighting,lamps);metroBatch(parent,steel,ledges);
 metroAreaLight(parent,room,HALL,top,1.35,'#f6f9ff');
 addCeilingLightReflections(finish,{axis:'x',first:first+1,last,pitch,height:top-.06,rows},.18,1.32,room);
 buildMetroFareLine(parent,layout,HALL);buildMetroTicketOffice(parent,layout,HALL,-1);
 for(const bank of banks)guard(parent,bank.opening,bank.escalators[0]);
 liftDoors(parent,lift,HALL);
 metroSign(parent,'A12 機場第一航廈站','AIRPORT TERMINAL 1 STATION',edge.left+2.2,HALL+3.37,room.z+5.25,7.8,-Math.PI/2,violet);
 metroSign(parent,'↑  1・2 月台','PLATFORMS 1 & 2',gates[0].x-2.8,HALL+3.41,room.z,6.7,-Math.PI/2,navy);
 metroSign(parent,'↑  航廈連通道・P1','TERMINAL 1  /  PARKING LOT 1',gates[0].x+2.4,HALL+3.42,room.z,7.6,Math.PI/2,navy);
}

function trackPlatform(parent:THREE.Object3D,layout:Layout,finish:THREE.Material){
 const {platform,banks,tracks,lift}=layout,edge=buildingRectEdges(platform),top=PLATFORM+3.72;
 metroSlab(parent,platform,PLATFORM,finish);ceiling(parent,platform,top,banks.map(b=>b.opening));
 const glazing=new THREE.MeshPhysicalMaterial({color:'#263640',roughness:.21,metalness:.20,transparent:true,opacity:.69,depthWrite:false,forceSinglePass:true});
 const caution=material('#cfab58',.79,.04),paint=material('#834b51',.78,.03),trackBed=material('#363b3d',.92,.12);
 const panels:Part[]=[],mullions:Part[]=[],stripes:Part[]=[],slats:Part[]=[],sleepers:Part[]=[],bars:Part[]=[];
 for(const side of [-1,1]){
  const track=tracks[side<0?0:1],z=side<0?edge.near:edge.far;
  box(parent,track.width,.32,track.depth,track.x,PLATFORM-1.02,track.z,trackBed);
  box(parent,track.width,.2,track.depth,track.x,top+.015,track.z,trim);
  box(parent,track.width,4.70,.22,track.x,PLATFORM+1.45,track.z+side*track.depth/2,trim);
  for(const dz of [-.77,.77])box(parent,track.width,.14,.082,track.x,PLATFORM-.61,track.z+dz,steel);
  for(let x=edge.left+.34;x<edge.right-.31;x+=.64)sleepers.push({x,y:PLATFORM-.71,z:track.z,sx:.174,sy:.125,sz:2.24});
  const pitch=platform.width/43;
  for(let i=0;i<43;i++){
   const x=edge.left+pitch*(i+.5);
   for(const dx of [-pitch*.245,pitch*.245])panels.push({x:x+dx,y:PLATFORM+1.37,z,sx:pitch*.47,sy:2.43,sz:.048});
   for(const dx of [-pitch/2,0])mullions.push({x:x+dx,y:PLATFORM+1.38,z,sx:.075,sy:2.70,sz:.128});
   stripes.push({x,y:PLATFORM+.94,z:z-side*.032,sx:pitch-.10,sy:.059,sz:.018});
  }
  box(parent,platform.width,.98,.25,platform.x,PLATFORM+3.15,z,steel);
  box(parent,platform.width,.15,.22,platform.x,PLATFORM+.08,z,trim);
  box(parent,platform.width-.18,.021,.40,platform.x,PLATFORM+.024,z-side*.55,caution).castShadow=false;
  bars.push({x:platform.x,y:top-.10,z:z-side*.96,sx:platform.width-.35,sy:.052,sz:.145});
  const number=side<0?'1':'2',direction=side<0?'往第二航廈／中壢':'往台北';
  for(const offset of [-53,0,53])
   metroSign(parent,number+' 月台・'+direction,side<0?'TERMINAL 2  /  ZHONGLI':'TAIPEI',
    platform.x+offset,PLATFORM+3.12,z-side*.14,6.45,side<0?0:Math.PI,violet);
 }
 for(let x=edge.left+.7;x<edge.right-.7;x+=.88){
  if(banks.some(({opening})=>Math.abs(x-opening.x)<opening.width*.5+.3))continue;
  slats.push({x,y:top-.072,z:platform.z,sx:.044,sy:.095,sz:platform.depth-.31});
 }
 metroBatch(parent,trim,mullions);metroBatch(parent,glazing,panels);metroBatch(parent,paint,stripes);
 metroBatch(parent,trim,sleepers);metroBatch(parent,cream,slats);metroBatch(parent,lighting,bars);
 for(const [x,heading] of [[edge.left,Math.PI/2],[edge.right,-Math.PI/2]]){
  box(parent,.23,3.9,platform.depth,x,PLATFORM+1.95,platform.z,steel);
  for(const dz of [-1.05,1.05])box(parent,.27,2.21,2.02,x,PLATFORM+1.10,platform.z+dz,teal);
  metroSign(parent,'緊急出口','EMERGENCY EXIT',x+Math.sign(heading)*.143,PLATFORM+2.69,platform.z,3.38,heading,'#176554');
 }
 metroAreaLight(parent,platform,PLATFORM,top,1.18,'#e9f2ff');
 liftDoors(parent,lift,PLATFORM);
 addFloorContactShadows(parent,PLATFORM+.021,[lift],.3);
 for(const bank of banks){
  shaftLining(parent,bank.opening,top,bank.stairs);
  buildMetroStairs(parent,bank.stairs);
 }
 buildEscalators(parent,banks.flatMap(bank=>bank.escalators));
 const stair=banks[0].escalators[0],m=(stair.upperEnd+stair.lowerEnd)/2;
 metroSign(parent,'←  2 台北         1 中壢  →','TAIPEI                        ZHONGLI',m-7.7,PLATFORM+2.85,platform.z,6.5,Math.PI/2,navy);
 metroSign(parent,'←  1 中壢         2 台北  →','ZHONGLI                        TAIPEI',m-7.77,PLATFORM+2.85,platform.z,6.5,-Math.PI/2,navy);
}

function parkingExit(parent:THREE.Object3D,layout:Layout,finish:THREE.Material){
 const {parkingDeck,pavilion,parkingBank}=layout,edge=buildingRectEdges(pavilion),top=GRADE+3.23;
 metroSlab(parent,parkingDeck,GRADE,finish,[parkingBank.opening]);
 box(parent,pavilion.width+.53,.37,pavilion.depth+.60,pavilion.x,top+.16,pavilion.z,pearl);
 const frames:Part[]=[],panes:Part[]=[],base=material('#d8d9cf',.84,.06);
 for(const x of [edge.left,edge.right]){
  box(parent,.25,.59,pavilion.depth,x,GRADE+.30,pavilion.z,base);
  for(let z=edge.near+.42;z<edge.far;z+=1.52){
   panes.push({x,y:GRADE+1.80,z,sx:.076,sy:2.27,sz:1.46});
   frames.push({x,y:GRADE+1.81,z:z-.74,sx:.144,sy:2.42,sz:.082});
   for(const dy of [.85,1.92,2.85])frames.push({x,y:GRADE+dy,z,sx:.16,sy:.075,sz:1.52});
  }
 }
 metroBatch(parent,glass,panes);metroBatch(parent,steel,frames);
 box(parent,pavilion.width,2.7,.23,pavilion.x,GRADE+1.35,edge.far,base);
 box(parent,pavilion.width,.61,.24,pavilion.x,GRADE+2.93,edge.near,pearl);
 box(parent,.20,.050,pavilion.depth-.95,pavilion.x,top-.12,pavilion.z,lighting).castShadow=false;
 metroSign(parent,'A12 機場第一航廈站','AIRPORT TERMINAL 1 STATION',pavilion.x,GRADE+2.85,edge.near-.135,6.55,Math.PI,violet);
 metroSign(parent,'↑  出口 1　P1 停車場','EXIT 1  /  PARKING LOT 1',pavilion.x,GRADE+2.75,edge.near+.16,5.4,0,navy);
}

function terminalDirections(parent:THREE.Object3D,b:BuildingBounds,layout:Layout){
 const floor=T1_FLOOR_LEVELS[1],west=b.x-b.width/2+9,east=b.x+b.width/2-14.3,end=b.z+b.depth/2-7.1;
 const route='A12 AIRPORT MRT',surface=layout.terminalBank.opening;
 metroSign(parent,'↑  機場捷運・出境大廳','AIRPORT MRT  /  DEPARTURES',west,floor+2.95,b.z+84,7.2,Math.PI,navy);
 metroSign(parent,'←  機場捷運',route,west,floor+2.95,end,5.9,Math.PI,navy);
 metroSign(parent,'←  機場捷運',route,east+.85,floor+2.95,end-2.25,5.9,-Math.PI/2,navy);
 metroSign(parent,'←  B1 美食廣場・機場捷運','FOOD COURT  /  AIRPORT MRT',east,floor+2.91,surface.z+6.1,5.9,0,navy);
}

export function buildTerminal1Metro(parent:THREE.Object3D,b:BuildingBounds,layout:Layout){
 const finishes=metroFloorMaterials();
 terminalDirections(parent,b,layout);
 buildFoodCourt(parent,layout,finishes.platform);
 buildTransfers(parent,layout,finishes.gallery);
 ticketHall(parent,layout,finishes.concourse);
 trackPlatform(parent,layout,finishes.platform);
 parkingExit(parent,layout,finishes.gallery);
}
