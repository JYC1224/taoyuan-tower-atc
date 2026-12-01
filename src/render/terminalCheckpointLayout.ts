import {T2_PASSENGER_SECTION,type BuildingBounds,type BuildingRect} from './terminalBuildingLayout';

const rowCenters=(count:number,spacing:number,center=0)=>Array.from({length:count},(_,i)=>center+(i-(count-1)/2)*spacing);
const footprint=(x:number,z:number,width:number,depth:number):BuildingRect=>({x,z,width,depth});

export function securityFixtures(width:number,count:number,x:number,z:number){
 const lanes=rowCenters(count,Math.min(5.5,width*.62/count),x);
 return {
  lanes,belts:lanes.map(x=>footprint(x,z+2,2.1,6.8)),scanners:lanes.map(x=>footprint(x+1.18,z+1.8,.45,1.8)),
  portals:lanes.flatMap(x=>[-1,1].map(side=>footprint(x+side*1.3,z-3.2,.15,.18))),
  queuePosts:lanes.flatMap(x=>rowCenters(4,1.5,z-9).map(z=>footprint(x,z,.11,.11))),
 };
}

export function passportFixtures(width:number,count:number,x:number,z:number){
 const desks=rowCenters(count,Math.min(5.2,width*.62/count),x);
 return {
  desks:desks.map(x=>footprint(x,z,3.5,1.35)),windows:desks.map(x=>footprint(x,z+1.05,3.3,.1)),
  posts:desks.flatMap(x=>rowCenters(3,1.4,z+4).map(z=>footprint(x,z,.11,.11))),
  gates:Array.from({length:4},(_,i)=>footprint(x+width*.26+i*2.6,z+12,1.6,2.5)),
 };
}

export function passportQueue(width:number,x:number,z:number){
 const spacing=Math.min(5.55,width*.29/4),half=Math.min(2.25,(spacing-.42)/2);
 const near=z+5.1,far=z+12.6;
 const lanes=rowCenters(8,spacing,x);
 const ends=lanes.flatMap(x=>[-1,1].flatMap(side=>[near,far].map(z=>footprint(x+side*half,z,.09,.09))));
 const rails=lanes.flatMap((x,i)=>[
  ...[-1,1].map(side=>footprint(x+side*half,(near+far)/2,.055,far-near-.23)),
  ...(i%2===1?[near,far].map(z=>footprint(x,z,spacing-.35,.055)):[]),
 ]);
 return {ends,rails};
}

export const T2_ARRIVAL_CHECKPOINT={width:64,desks:8,rows:[-40,40]} as const;

export type DepartureTerminal='T1'|'T2';
export const SECURITY_PORTAL=-3.2;
export const SECURITY_TRAY_LOAD=-5.15;
export const SECURITY_TRAY_PICKUP=4.8;
export const PASSPORT_DESK=-.55;
export const PASSPORT_EXIT=3.35;

// Local +Z is the outbound direction in both terminals. The trays and
// X-ray equipment run parallel to the pedestrian lane through the portal.
function departureSecurityLanes(centers:number[]){
 return centers.map((x,index)=>({
  x,number:index+1,
  belt:footprint(x+1.76,.15,1.38,9.35),
  scanner:footprint(x+1.76,.5,1.78,2.55),
  portal:[-.94,.94].map(offset=>footprint(x+offset,SECURITY_PORTAL,.16,.25)),
  queue:footprint(x-1.24,-8.35,.09,3.55),
 }));
}

function departurePassportLanes(centers:number[]){
 return centers.map((x,index)=>({
  x,number:index+1,
  booth:footprint(x+1.55,0,1.58,2.32),
  gate:footprint(x-1.04,1.17,.18,1.58),
  queue:footprint(x-1.25,-5.45,.09,4.1),
 }));
}

export const checkpointPoint=(origin:{x:number;z:number},across:number,along:number)=>({
 x:origin.x+along,z:origin.z-across,
});

export function departureCheckpointLayout(b:BuildingBounds,terminal:DepartureTerminal){
 const first=terminal==='T1',z=b.z+(first?-34:0);
 // T1's raked pier and its service band run through the third lane position.
 // Keep that bay glazed and give every numbered lane a continuous aisle.
 const laneCenters=(count:number,spacing:number)=>rowCenters(first?4:count,spacing).filter((_,i)=>!first||i!==2);
 const security={x:b.x+(first?24:T2_PASSENGER_SECTION.departureSecurityX),z,
  lanes:departureSecurityLanes(laneCenters(10,5.5)),passengerLane:first?1:9};
 const passport={x:b.x+(first?41:T2_PASSENGER_SECTION.departureImmigrationX),z,
  lanes:departurePassportLanes(laneCenters(12,5.2)),passengerLane:first?1:10};
 const partitions=first?[
  ...[-1,1].flatMap(side=>[
   footprint(security.x-2.05,z+side*11.6,16.2,.2),
   footprint(passport.x-1.9,z+side*11.6,13.7,.2),
  ]),
  footprint(security.x+SECURITY_PORTAL,z-2.75,.2,3.7),
  footprint(passport.x-.55,z-2.6,.2,3.7),
 ]:t2DeparturePartitions(b);
 const placed=(origin:{x:number;z:number},parts:BuildingRect[])=>parts.map(part=>({
  ...checkpointPoint(origin,part.x,part.z),width:part.depth,depth:part.width,
 }));
 return {security,passport,partitions,obstacles:[
  ...placed(security,security.lanes.flatMap(lane=>[lane.belt,lane.scanner,...lane.portal,lane.queue])),
  ...placed(passport,passport.lanes.flatMap(lane=>[lane.booth,lane.gate,lane.queue])),
  ...partitions,
 ]};
}

export function t2DeparturePartitions(b:BuildingBounds){
 // Outside the checkpoint frontage the fixed glazing closes the landside
 // and airside shortcut. Its opening is centred on the inspection lanes.
 const {departureProcessingSpan,departureSecurityX,departureImmigrationX}=T2_PASSENGER_SECTION;
 const depth=(b.depth-2.4-departureProcessingSpan)/2;
 return [departureSecurityX-3.2,departureImmigrationX].flatMap(x=>[-1,1].map(side=>
  footprint(b.x+x,b.z+side*(departureProcessingSpan+depth)/2,.22,depth)));
}

export function t2ArrivalCheckpointFixtures(b:BuildingBounds){
 const a=T2_ARRIVAL_CHECKPOINT,arrival=passportFixtures(a.width,a.desks,0,0),queue=passportQueue(a.width,0,0);
 return a.rows.flatMap(z=>[...Object.values(arrival).flat(),...Object.values(queue).flat()].map(part=>
  footprint(b.x+T2_PASSENGER_SECTION.arrivalImmigration.x+part.z,b.z+z-part.x,part.depth,part.width)));
}
