import {T1_FLOOR_LEVELS,buildingRectEdges,escalatorOpening,escalatorRun,type BuildingBounds,type BuildingRect,type DeckOpening,type TerminalCore} from './terminalBuildingLayout';
import {escalatorLanes} from './terminalCirculationLayout';
import type {WalkSlope} from './terminalWalk';

export const T1_METRO_CONCOURSE_FLOOR=-10.62;
export const T1_METRO_PLATFORM_FLOOR=-17.02;
export const T1_METRO_PARKING_FLOOR=.28;

export interface MetroDoor {
 axis:'x'|'z';
 at:number;
 start:number;
 end:number;
}

type Bank={escalators:WalkSlope[];opening:DeckOpening};

function bank(core:TerminalCore,axis:WalkSlope['axis'],lower:number,upper:number):Bank{
 const run=escalatorRun(upper-lower);
 const r=escalatorOpening(axis==='z'?core:{...core,x:core.z,z:core.x},run);
 const opening=axis==='z'
  ?{x:r.x,z:r.z,width:r.width,depth:r.depth}
  :{x:r.z,z:r.x,width:r.depth,depth:r.width};
 return {escalators:escalatorLanes(core,lower,upper,axis),opening:{...opening,guard:false}};
}

const rect=(left:number,right:number,near:number,far:number):BuildingRect=>({
 x:(left+right)/2,z:(near+far)/2,width:right-left,depth:far-near,
});

/** Fit the photographed T1 B1 / B2 transfers and A12 island-platform plan to the existing terminal. */
export function terminal1MetroLayout(b:BuildingBounds){
 const hallFloor=T1_METRO_CONCOURSE_FLOOR,platformFloor=T1_METRO_PLATFORM_FLOOR;
 const terminalBank=bank({x:b.x+61,z:b.z+68,direction:1},'x',T1_FLOOR_LEVELS[0],T1_FLOOR_LEVELS[1]);
 const basementBank=bank({x:b.x+49,z:b.z+86,direction:-1},'z',hallFloor,T1_FLOOR_LEVELS[0]);
 const parkingBank=bank({x:b.x+b.width/2+14,z:b.z+2,direction:-1},'z',hallFloor,T1_METRO_PARKING_FLOOR);
 const stair=basementBank.escalators[0],parking=parkingBank.escalators[0];
 const elbowWest=basementBank.opening.x-5.5,elbowEast=basementBank.opening.x+5.5;
 const terminalEnd=b.x+b.width/2+3.5,junctionEnd=terminalEnd+22;
 const elbowEnd=stair.lowerEnd+8.2,linkStart=stair.lowerEnd-.35,junctionNorth=b.z+53;
 const elbow=rect(elbowWest,elbowEast,stair.upperEnd-3.4,elbowEnd);
 const connector=rect(elbowEast,terminalEnd,linkStart,elbowEnd);
 const junction=rect(terminalEnd,junctionEnd,junctionNorth,elbowEnd);
 const concourse=rect(junctionEnd,junctionEnd+77,b.z+42,b.z+74);
 const parkingPassage=rect(parking.center+.82-4.75,parking.center+.82+4.75,parking.upperEnd-3.4,junctionNorth);
 const {left:parkingLeft,right:parkingRight}=buildingRectEdges(parkingPassage);
 const doors:MetroDoor[]=[
  {axis:'x',at:elbowEast,start:linkStart+.35,end:elbowEnd-.35},
  {axis:'x',at:terminalEnd,start:linkStart+.22,end:elbowEnd-.22},
  {axis:'x',at:junctionEnd,start:b.z+57,end:b.z+72},
  {axis:'z',at:junctionNorth,start:parkingLeft+.20,end:parkingRight-.20},
 ];
 const parkingDeck=rect(parkingLeft,parkingRight,parking.upperEnd-11,parking.lowerEnd+1.7);
 const pavilion=rect(parkingLeft+.24,parkingRight-.24,parking.upperEnd-2.55,parking.lowerEnd+1.05);
 const fareX=junctionEnd+32;
 const offsets=[-7.45,-5.85,-4.25,-2.65,-1.05,1.05,2.65,4.25,5.85,7.45];
 const gates=offsets.map(dz=>({x:fareX,z:concourse.z+dz,width:1.74,depth:.5}));
 const edges=buildingRectEdges(concourse);
 const dividers=[
  rect(fareX-.11,fareX+.11,edges.near,gates[0].z),
  rect(fareX-.11,fareX+.11,gates.at(-1)!.z,edges.far),
 ];
 const service={x:fareX-3.1,z:concourse.z+12.8,width:5.1,depth:5.7};
 const vending=[0,1,2].map(i=>({x:fareX-13.8+i*1.65,z:edges.far-.69,width:1.13,depth:1}));
 const hallColumns=[edges.near+3.2,edges.far-3.2].flatMap(z=>[fareX-20,fareX+19].map(x=>({x,z,width:1.15,depth:1.08})));

 const platform=rect(junctionEnd-9,junctionEnd+151,concourse.z-8.45,concourse.z+8.45);
 const banks=[{x:fareX+13,direction:1 as const},{x:fareX+35,direction:-1 as const}].map(({x,direction})=>{
  const core={x,z:platform.z-.7,direction},pair=bank(core,'x',platformFloor,hallFloor);
  const stairs={...pair.escalators[0],center:core.z+2.65,width:2.06};
  return {...pair,stairs,opening:{...pair.opening,z:core.z+1.03,depth:5.85}};
 });
 const lift={x:fareX+24.7,z:platform.z+2.25,width:3.65,depth:3.75};
 const trackDepth=5.15;
 const tracks=[-1,1].map(side=>({
  x:platform.x,z:platform.z+side*(platform.depth+trackDepth)/2,width:platform.width,depth:trackDepth,
 }));
 const foodCourt=rect(b.x+8,b.x+50,b.z-57,b.z+62);
 const dining=[b.x+22,b.x+34].flatMap((x,row)=>Array.from({length:8},(_,i)=>({
  x,z:b.z-49+i*13.05+row*2.3,width:4.35,depth:2.66,
 })));
 const planters=[-38,-3,32].map(offset=>({x:b.x+13,z:b.z+offset,width:1.08,depth:11.3}));
 return {
  terminalBank,basementBank,parkingBank,elbow,connector,junction,parkingPassage,parkingDeck,pavilion,
  concourse,doors,gates,dividers,service,vending,hallColumns,platform,banks,lift,tracks,foodCourt,dining,planters,
 };
}
