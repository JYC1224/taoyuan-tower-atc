import {terminals} from '../data/airport';
import {T1_FLOOR_LEVELS,T2_FLOOR_LEVELS,terminalBuildingBounds} from './terminalBuildingLayout';
import {checkpointPoint,departureCheckpointLayout,PASSPORT_DESK,PASSPORT_EXIT,SECURITY_PORTAL,SECURITY_TRAY_LOAD,SECURITY_TRAY_PICKUP,type DepartureTerminal} from './terminalCheckpointLayout';
import {terminalEscalators} from './terminalCirculationLayout';
import {CONCOURSE_LEVEL,GATE_CONCOURSES} from './terminalConcourseLayout';
import type {ExploreSpotId} from './exploration';
import {t2CheckInPoint,t2ThirdFloorCheckInBanks} from './terminalInteriorLayout';
import {T2_GATE_LINKS} from './terminalGateLinks';
import {t1LoungeBoardingCounter,t1LoungeStairs,waitingRoom} from './terminalPassengerLayout';
import {t1CheckInBanks,t1CheckInDesk} from './terminalPublicHallLayout';
import {southLowerGateFurniture,southStairMeasures,SOUTH_DEPARTURE_WALK_Z} from './terminalSouthPassageLayout';
import {WALK_EYE_HEIGHT,type WalkPosition} from './terminalWalk';

const t1=terminals.find(terminal=>terminal.id==='T1')!;
const t2=terminalBuildingBounds(terminals.find(terminal=>terminal.id==='T2')!,'T2');
const t1Ground=T1_FLOOR_LEVELS[1],t1Gallery=T1_FLOOR_LEVELS[2],t1Departure=T1_FLOOR_LEVELS[3],t2Departure=T2_FLOOR_LEVELS[4];

export type DepartureGate='A7'|'B9'|'C1'|'D6';
export type JourneyAction='check-in'|'tray-load'|'tray-pickup'|'passport'|'gate';
type JourneyWalk='queue'|'upstairs'|'to-security'|'screening'|'to-passport'|'airside'|'concourse'|'stairs-down'|'ramp-down';
export type JourneyPhase='check-in'|'security'|'passport'|'gate';
export interface DepartureStep {
 phase:JourneyPhase;
 location:WalkPosition;
 radius:number;
 instruction:JourneyWalk|JourneyAction;
 lane?:number;
 action?:JourneyAction;
}
export interface DepartureRoute {
 gate:DepartureGate;
 terminal:DepartureTerminal;
 counter:number;
 startSpot:ExploreSpotId;
 viewpoint:{position:WalkPosition;target:WalkPosition};
 steps:readonly DepartureStep[];
}
export interface PassengerDeparture {route:DepartureRoute;step:number}

const eye=(x:number,z:number,floor:number):WalkPosition=>({x,y:floor+WALK_EYE_HEIGHT,z});
const walk=(phase:JourneyPhase,instruction:JourneyWalk,x:number,z:number,floor:number,radius=1.4):DepartureStep=>({
 phase,instruction,location:eye(x,z,floor),radius,
});
const interact=(phase:JourneyPhase,action:JourneyAction,x:number,z:number,floor:number,radius=1.2):DepartureStep=>({
 phase,action,instruction:action,location:eye(x,z,floor),radius,
});

function checkpointSteps(terminal:DepartureTerminal){
 const [b,floor]=terminal==='T1'?[t1,t1Departure]:[t2,t2Departure];
 const {security,passport}=departureCheckpointLayout(b,terminal);
 const checkpoint=(phase:'security'|'passport',instruction:JourneyWalk|JourneyAction,along:number,radius:number,action?:JourneyAction):DepartureStep=>{
  const zone=phase==='security'?security:passport,lane=zone.lanes[zone.passengerLane],point=checkpointPoint(zone,lane.x,along);
  return {phase,instruction,location:{...point,y:floor+WALK_EYE_HEIGHT},radius,action,lane:lane.number};
 };
 return [
  checkpoint('security','to-security',-11.85,.75),
  checkpoint('security','tray-load',SECURITY_TRAY_LOAD,.85,'tray-load'),
  checkpoint('security','screening',SECURITY_PORTAL+.55,.55),
  checkpoint('security','tray-pickup',SECURITY_TRAY_PICKUP,.95,'tray-pickup'),
  checkpoint('passport','to-passport',-8.15,.75),
  checkpoint('passport','passport',PASSPORT_DESK,.7,'passport'),
  checkpoint('passport','airside',PASSPORT_EXIT,.58),
 ];
}

const t1Bank=t1CheckInBanks(t1.x,t1.z,t1.width,t1.depth).find(bank=>bank.first===5)!;
const t1Desk=t1CheckInDesk(t1Bank,-1,1);
const t1Flights=terminalEscalators(t1,'T1');
const t1FirstFlight=t1Flights.find(slope=>slope.lowerFloor===t1Ground&&slope.upperEnd<slope.lowerEnd)!;
const t1SecondFlight=t1Flights.find(slope=>slope.lowerFloor===t1Gallery&&slope.center===t1FirstFlight.center&&slope.upperEnd<slope.lowerEnd)!;
const t1Start=eye(t1Bank.x-27,t1Bank.z-12.6,t1Ground);
const t1CheckIn=[
 walk('check-in','queue',t1Bank.x-21,t1Desk.z-2.15,t1Ground,.7),
 interact('check-in','check-in',t1Desk.x,t1Desk.z-2,t1Ground),
 walk('security','upstairs',t1Bank.x-22,t1Desk.z-2.05,t1Ground,.75),
 walk('security','upstairs',t1FirstFlight.center,t1FirstFlight.lowerEnd+1.35,t1Ground,.3),
 walk('security','upstairs',t1FirstFlight.center,t1FirstFlight.upperEnd-1.55,t1Gallery,.36),
 walk('security','upstairs',t1SecondFlight.center,t1SecondFlight.lowerEnd+1.35,t1Gallery,.3),
 walk('security','upstairs',t1SecondFlight.center,t1SecondFlight.upperEnd-1.55,t1Departure,.4),
 walk('security','to-security',450,-107.11,t1Departure,.55),
 walk('security','to-security',451,-92,t1Departure),
];

const t2Bank=t2ThirdFloorCheckInBanks(t2.x,t2.z,t2.depth).find(bank=>bank.faces.some(face=>face.number===12&&face.service==='staffed'))!;
const t2Station=(t2Bank.stations-1)/2*(t2Bank.rowWidth/t2Bank.stations);
const t2Desk=t2CheckInPoint(t2Bank,t2Station-.51,-1.97);
const t2Start=eye(t2Desk.x,t2Desk.z-5.1,t2Departure);
const t2CheckIn=[
 interact('check-in','check-in',t2Desk.x,t2Desk.z-1.82,t2Departure),
 walk('security','to-security',-296,-72.75,t2Departure),
];

function gateWalk(x:number,z:number,floor:number,radius?:number){
 return walk('gate','concourse',x,z,floor,radius);
}

const a7=waitingRoom('A7'),aStair=t1LoungeStairs(a7)[1],aDesk=t1LoungeBoardingCounter(a7);
const t1ToA=[
 gateWalk(492,-76.4,t1Departure),gateWalk(492,-98.8,t1Departure),
 gateWalk(476.5,-98.8,t1Departure),gateWalk(476.5,-129.75,t1Departure),gateWalk(471.5,-129.75,t1Departure),
 gateWalk(463.05,-159.65,t1Departure),
 gateWalk(t1.x,-171.4,t1Departure),gateWalk(t1.x,-192.4,t1Departure),
 gateWalk(aStair.x,aStair.topZ+2.5,t1Departure,.75),
 walk('gate','stairs-down',aStair.x,aStair.bottomZ-1.75,aStair.bottomY,.65),
 gateWalk(aStair.x,aStair.bottomZ-2.7,aStair.bottomY,.45),
 gateWalk(aDesk.x,aStair.bottomZ-2.7,aStair.bottomY,.45),
 interact('gate','gate',aDesk.x,aDesk.z-1.9,aStair.bottomY),
];

function concourseDesk(gate:'B9'|'C1'|'D6'){
 const row=GATE_CONCOURSES.find(concourse=>concourse.wing===gate[0])!,bay=row.gates.find(candidate=>candidate.gate.id===gate)!;
 const desk=southLowerGateFurniture(row,bay).desk;
 return {desk,doorX:bay.bridge.x,side:row.side};
}

const bStair=southStairMeasures('B'),bGate=concourseDesk('B9');
const t1ToB=[
 gateWalk(492,-76.4,t1Departure),gateWalk(492,-56,t1Departure),gateWalk(478,-16,t1Departure),
 gateWalk(462.5,23,t1Departure,.7),gateWalk(456,44,t1Departure),gateWalk(t1.x,81,t1Departure),
 gateWalk(t1.x,SOUTH_DEPARTURE_WALK_Z,t1Departure),
 gateWalk(bStair.topX+3,SOUTH_DEPARTURE_WALK_Z,t1Departure),
 gateWalk(bStair.topX+3,bStair.z,t1Departure,.64),
 walk('gate','stairs-down',bStair.bottomX-1.65,bStair.z,CONCOURSE_LEVEL,.67),
 gateWalk(bStair.bottomX-1.65,107.35,CONCOURSE_LEVEL,.6),
 gateWalk(bGate.doorX,107.35,CONCOURSE_LEVEL),
 gateWalk(bGate.doorX,bGate.desk.z-1.8,CONCOURSE_LEVEL),
 interact('gate','gate',bGate.desk.x,bGate.desk.z-1.8,CONCOURSE_LEVEL),
];

const cLink=T2_GATE_LINKS.C.slope,cStair=southStairMeasures('C'),cGate=concourseDesk('C1');
const t2ToC=[
 gateWalk(cLink.center,-66,t2Departure),gateWalk(cLink.center,cLink.upperEnd-3,t2Departure),
 walk('gate','ramp-down',cLink.center,cLink.lowerEnd+1.75,cLink.lowerFloor),
 gateWalk(cStair.topX+3,cLink.lowerEnd+1.75,cLink.lowerFloor),
 gateWalk(cStair.topX+3,cStair.z,cLink.lowerFloor,.64),
 walk('gate','stairs-down',cStair.bottomX-1.65,cStair.z,CONCOURSE_LEVEL,.67),
 gateWalk(cStair.bottomX-1.65,120.25,CONCOURSE_LEVEL,.65),
 gateWalk(cGate.doorX,120.25,CONCOURSE_LEVEL),
 gateWalk(cGate.doorX,cGate.desk.z-1.8,CONCOURSE_LEVEL),
 interact('gate','gate',cGate.desk.x,cGate.desk.z-1.8,CONCOURSE_LEVEL),
];

const dLink=T2_GATE_LINKS.D.slope,dGate=concourseDesk('D6');
const t2ToD=[
 gateWalk(dLink.center,-66,t2Departure),gateWalk(dLink.center,dLink.upperEnd+3,t2Departure),
 walk('gate','stairs-down',dLink.center,dLink.lowerEnd-2.7,CONCOURSE_LEVEL),
 gateWalk(dGate.doorX,dLink.lowerEnd-2.7,CONCOURSE_LEVEL),
 gateWalk(dGate.doorX,dGate.desk.z+1.8,CONCOURSE_LEVEL),
 interact('gate','gate',dGate.desk.x,dGate.desk.z+1.8,CONCOURSE_LEVEL),
];

function departure(gate:DepartureGate,terminal:DepartureTerminal,gateSteps:DepartureStep[]):DepartureRoute{
 const first=terminal==='T1';
 return {
  gate,terminal,counter:first?t1Bank.first:12,
  startSpot:first?'t1-checkin':'t2-departures',
  viewpoint:first?{position:t1Start,target:eye(t1Desk.x,t1Desk.z,t1Ground)}:{position:t2Start,target:eye(t2Desk.x,t2Desk.z,t2Departure)},
  steps:[...(first?t1CheckIn:t2CheckIn),...checkpointSteps(terminal),...gateSteps],
 };
}

export const departureRoutes=[
 departure('A7','T1',t1ToA),departure('B9','T1',t1ToB),
 departure('C1','T2',t2ToC),departure('D6','T2',t2ToD),
];

export function atDepartureStep(step:DepartureStep,position:WalkPosition){
 const dx=position.x-step.location.x,dz=position.z-step.location.z;
 return Math.abs(position.y-step.location.y)<.44&&dx*dx+dz*dz<=step.radius**2;
}

export function advanceDeparture(journey:PassengerDeparture,position:WalkPosition,action?:JourneyAction,previous?:WalkPosition){
 const step=journey.route.steps[journey.step];
 if(!step||step.action!==action)return false;
 if(!atDepartureStep(step,position)){
  if(action||!previous)return false;
  // A fast walk can cross a narrow escalator mouth between frames.
  const dx=position.x-previous.x,dz=position.z-previous.z,length=dx*dx+dz*dz;
  if(!length)return false;
  const t=Math.max(0,Math.min(1,((step.location.x-previous.x)*dx+(step.location.z-previous.z)*dz)/length));
  if(!atDepartureStep(step,{x:previous.x+t*dx,y:previous.y+t*(position.y-previous.y),z:previous.z+t*dz}))return false;
 }
 journey.step++;
 return true;
}
