import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {terminals} from '../src/data/airport';
import {exploreSpot,isIndoorExploreSpot,moveExplorerCamera,type ExploreSpot} from '../src/render/exploration';
import {T1_FLOOR_LEVELS,T2_FLOOR_LEVELS,terminalBuildingBounds,t2ArrivalFacade,t2PublicArrivalVoids,buildingRectEdges,t2EscalatorOpenings,solidSlabPanels} from '../src/render/terminalBuildingLayout';
import {terminalEscalators} from '../src/render/terminalCirculationLayout';
import {T2_GATE_LINKS} from '../src/render/terminalGateLinks';
import {T1_A_WAITING_ROOMS,t1LoungeStairs} from '../src/render/terminalPassengerLayout';
import {SOUTH_DEPARTURE_WALK_Z} from '../src/render/terminalSouthPassageLayout';
import {T2_OBSERVATION_DECK_LAYOUT} from '../src/render/terminalInteriorLayout';
import {METRO_CONCOURSE_FLOOR,METRO_PLATFORM_FLOOR,terminal2MetroLayout} from '../src/render/terminalMetroLayout';
import {T1_METRO_CONCOURSE_FLOOR,T1_METRO_PLATFORM_FLOOR,T1_METRO_PARKING_FLOOR,terminal1MetroLayout} from '../src/render/terminal1MetroLayout';
import {REGIONAL_DATUM,regionalDatumGeometry} from '../src/render/terrain';
import {WALK_EYE_HEIGHT as EYE,type WalkPosition,type WalkSlope} from '../src/render/terminalWalk';
import {advanceDeparture,departureRoutes} from '../src/render/passengerDeparture';
import {checkpointPoint,departureCheckpointLayout,SECURITY_PORTAL} from '../src/render/terminalCheckpointLayout';

const t1=terminals.find(t=>t.id==='T1')!,t2=terminalBuildingBounds(terminals.find(t=>t.id==='T2')!,'T2');

function walk(spot:ExploreSpot,from:WalkPosition,waypoints:readonly (readonly [number,number])[]){
 let p=from;
 for(const [x,z] of waypoints){
  const start=p,count=Math.ceil(Math.hypot(x-start.x,z-start.z)/.22);
  for(let i=1;i<=count;i++){
   const target={x:start.x+(x-start.x)*i/count,z:start.z+(z-start.z)*i/count};
   const next=moveExplorerCamera(spot,p,target);
   assert.ok(Math.hypot(next.x-target.x,next.z-target.z)<1e-5,`blocked walking to ${target.x.toFixed(2)}, ${target.z.toFixed(2)} at eye level ${p.y.toFixed(2)}`);
   assert.ok(Math.abs(next.y-p.y)<.16,'floor changes must be continuous');
   p=next;
  }
 }
 return p;
}

function walkFlight(spot:ExploreSpot,flight:WalkSlope,ascending:boolean){
 const {center,width,axis,lowerEnd,upperEnd,lowerFloor,upperFloor}=flight;
 const sign=Math.sign(upperEnd-lowerEnd),start=ascending?lowerEnd-sign*1.5:upperEnd+sign*1.5,
  goal=ascending?upperEnd+sign*1.5:lowerEnd-sign*1.5;
 const point=(along:number,y:number):WalkPosition=>axis==='z'?{x:center,y,z:along}:{x:along,y,z:center};
 const mid=point((lowerEnd+upperEnd)/2,0),end=point(goal,0),origin=point(start,(ascending?lowerFloor:upperFloor)+EYE);
 const midway=walk(spot,origin,[[mid.x,mid.z]]);
 assert.ok(Math.abs(midway.y-((lowerFloor+upperFloor)/2+EYE))<1e-6);
 const towardRail=axis==='z'?{x:midway.x+width,z:midway.z}:{x:midway.x,z:midway.z+width};
 const beside=moveExplorerCamera(spot,midway,towardRail);
 assert.ok(Math.hypot(beside.x-midway.x,beside.z-midway.z)<width/2,'handrail blocks the side of a flight');
 const finish=walk(spot,midway,[[end.x,end.z]]);
 assert.ok(Math.abs(finish.y-((ascending?upperFloor:lowerFloor)+EYE))<1e-6);
 return finish;
}

test('all main-terminal escalator lanes reach solid landings in both directions',()=>{
 for(const [terminal,b,id] of [['T1',t1,'t1-checkin'],['T2',t2,'t2-arrivals']] as const){
  const spot=exploreSpot(id);
  for(const slope of terminalEscalators(b,terminal))for(const up of [true,false])walkFlight(spot,slope,up);
 }
});

test('Terminal 1 departures connect to both gate wings and every A waiting room joins the upper passage',()=>{
 const hall=exploreSpot('t1-departures'),a7=exploreSpot('t1-a-stairs');
 const route=[[492,-55],[492,-98.8],[476.5,-98.8],[476.5,-129.75],[471.5,-129.75],
  [463.05,-159.65],[440,-171.4],[440,-192.4],[a7.position.x,a7.position.z]] as const;
 const landing=walk(hall,hall.position,route);
 assert.equal(landing.y,a7.position.y);
 for(const room of T1_A_WAITING_ROOMS)for(const stair of t1LoungeStairs(room)){
  const slope={axis:'z' as const,center:stair.x,width:stair.width,lowerEnd:stair.bottomZ,upperEnd:stair.topZ,lowerFloor:stair.bottomY,upperFloor:stair.topY};
  for(const up of [true,false])walkFlight(hall,slope,up);
 }
 const b=exploreSpot('t1-b-link');
 const toC=walk(b,b.position,[[440,SOUTH_DEPARTURE_WALK_Z],[112,SOUTH_DEPARTURE_WALK_Z]]);
 assert.equal(toC.y,b.position.y);
 assert.equal(walk(b,toC,[[440,SOUTH_DEPARTURE_WALK_Z],[b.position.x,b.position.z]]).y,b.position.y);
});

test('Terminal 2 arrivals walk from passport control to the belts, through customs and out to the pickup curb',()=>{
 const start=exploreSpot('t2-arrival-immigration'),[northDoor]=t2ArrivalFacade(t2).doors;
 const bank=terminalEscalators(t2,'T2').find(s=>s.lowerFloor===T2_FLOOR_LEVELS[2]&&s.center>t2.x&&s.center<t2.x+9&&s.upperEnd<t2.z)!;
 const approach=walk(start,start.position,[[-249.45,-83.25],[-255.95,-84.55],[-257.9,-86.5],[-257.9,-87.8],[-260.5,-90.4],[-262.45,-90.4],[bank.center,bank.upperEnd+1.5]]);
 const reclaim=walk(start,approach,[[bank.center,bank.lowerEnd-1.5]]);
 assert.equal(reclaim.y,T2_FLOOR_LEVELS[2]+EYE);
 const curb=walk(start,reclaim,[[-283.87,-103.5],[-285.17,-102.2],[-293,-54],[-321,-54],[-321,-91],[-357,-91],[-357,northDoor.z],[northDoor.x-3.2,northDoor.z]]);
 assert.ok(!isIndoorExploreSpot(start,curb));
});

test('both Terminal 2 gate connectors are accessible from the departure checkpoints in free roam',()=>{
 const start=exploreSpot('t2-security'),route=departureRoutes.find(route=>route.gate==='D6')!;
 const lane=route.steps.filter(step=>step.lane!==undefined).map(({location})=>[location.x,location.z] as const);
 const airside=walk(start,start.position,[...lane,[-237,-66]]);
 for(const [wing,id] of [['C','t2-c-link'],['D','t2-d-link']] as const){
  const spot=exploreSpot(id),{slope}=T2_GATE_LINKS[wing];
  const gate=walk(start,airside,[[spot.position.x,spot.position.z],[slope.center,slope.lowerEnd+3*T2_GATE_LINKS[wing].side]]);
  assert.equal(gate.y,slope.lowerFloor+EYE);
  assert.equal(walk(start,gate,[[spot.position.x,spot.position.z]]).y,airside.y);
 }
 const outsideCheckpoint={x:t2.x-4,z:t2.z-65,y:airside.y};
 const blocked=moveExplorerCamera(start,outsideCheckpoint,{x:t2.x+15,z:outsideCheckpoint.z});
 assert.ok(blocked.x<t2.x,'the glass divider closes the side of the security checkpoint');
});

for(const route of departureRoutes)test(`passengers can walk from staffed check-in to gate ${route.gate}`,()=>{
 const journey={route,step:0},spot=exploreSpot(route.startSpot);
 let p=route.viewpoint.position;
 assert.deepEqual(route.steps.flatMap(step=>step.action?[step.action]:[]),['check-in','tray-load','tray-pickup','passport','gate']);
 assert.ok(!advanceDeparture(journey,route.steps.at(-1)!.location,'gate'));
 for(const [index,step] of route.steps.entries()){
  const {location,action}=step;
  p=walk(spot,p,[[location.x,location.z]]);
  assert.equal(p.y,location.y,`${step.instruction} is on the wrong floor`);
  assert.ok(!advanceDeparture(journey,{...p,y:p.y-5},action));
  if(action)assert.ok(!advanceDeparture(journey,p),`${action} needs player input`);
  assert.ok(advanceDeparture(journey,p,action),`${step.instruction} could not advance at position ${index}`);
 }
 assert.equal(journey.step,route.steps.length);
 assert.ok(!advanceDeparture(journey,p,'gate'));
});

test('departure screening portals have a clear walkway beside solid conveyor and booth fixtures',()=>{
 for(const [terminal,b,spotId] of [['T1',t1,'t1-departure-security'],['T2',t2,'t2-security']] as const){
  const spot=exploreSpot(spotId),{security,passport}=departureCheckpointLayout(b,terminal),y=spot.position.y;
  const beltLane=security.lanes[security.passengerLane],boothLane=passport.lanes[passport.passengerLane];
  for(const [zone,entrance,exit] of [[security,SECURITY_PORTAL-6.8,5.1],[passport,-7.6,3.4]] as const){
   for(const lane of zone.lanes){
    const before=checkpointPoint(zone,lane.x,entrance),beyond=checkpointPoint(zone,lane.x,exit);
    assert.deepEqual(walk(spot,{...before,y},[[beyond.x,beyond.z]]),{...beyond,y});
   }
  }
  for(const [zone,fixture] of [[security,beltLane.belt],[passport,boothLane.booth]] as const){
   const target=checkpointPoint(zone,fixture.x,fixture.z),start=checkpointPoint(zone,zone.lanes[zone.passengerLane].x,fixture.z);
   const stopped=moveExplorerCamera(spot,{...start,y},target);
   assert.ok(Math.abs(stopped.z-target.z)>.3,'walkers should stop before the physical equipment');
  }
 }
});

test('a fast step can cross a narrow passenger waypoint between frames on the same level',()=>{
 const route=departureRoutes[0],index=route.steps.findIndex(step=>step.instruction==='upstairs'&&step.radius===.3);
 const target=route.steps[index].location,journey={route,step:index};
 const after={...target,z:target.z+.4},before={...target,z:target.z-.4};
 assert.ok(!advanceDeparture(journey,after));
 assert.ok(!advanceDeparture(journey,{...after,y:after.y+5},undefined,{...before,y:before.y+5}));
 assert.ok(advanceDeparture(journey,after,undefined,before));
});

test('balustrades and landside partitions still block off-route movement, including long frames',()=>{
 const gallery=exploreSpot('t2-arrival-gallery'),voidEdge=buildingRectEdges(t2PublicArrivalVoids(t2)[0]).left;
 const acrossVoid=moveExplorerCamera(gallery,gallery.position,{x:voidEdge+40,z:gallery.position.z});
 assert.ok(acrossVoid.x<voidEdge);
 assert.equal(acrossVoid.y,gallery.position.y);
 const p={x:t2.x-23,z:t2.z-137,y:gallery.position.y};
 const acrossPartition=moveExplorerCamera(gallery,p,{x:t2.x+3,z:p.z});
 assert.ok(acrossPartition.x<t2.x-18);
 const a=exploreSpot('t1-a-link'),off={x:450,z:-189,y:a.position.y};
 const besideBridge=moveExplorerCamera(a,off,{x:off.x,z:-181});
 assert.ok(besideBridge.z<=-187,'the offset beside the raised bridge has no floor');
});

test('the 5F doors connect both observation decks and keep the flanking facade closed',()=>{
 const spot=exploreSpot('t2-north-deck'),x=t2.x+T2_OBSERVATION_DECK_LAYOUT.accessXOffset,y=spot.position.y;
 for(const side of [-1,1]){
  const facade=t2.z+side*t2.depth/2,inside={x,y,z:facade-side*4},outside={x,y,z:facade+side*4};
  assert.deepEqual(walk(spot,inside,[[x,outside.z]]),outside);
  assert.deepEqual(walk(spot,outside,[[x,inside.z]]),inside);
  assert.ok(!isIndoorExploreSpot(spot,outside)&&isIndoorExploreSpot(spot,inside));
  const offAxis={...inside,x:x+4},blocked=moveExplorerCamera(spot,offAxis,{x:offAxis.x,z:outside.z});
  assert.ok((blocked.z-facade)*side<0);
 }
});

test('both public arrivals escalators descend directly to B2 and the A13 concourse',()=>{
 const spot=exploreSpot('t2-arrivals'),metro=terminal2MetroLayout(t2);
 const flights=terminalEscalators(t2,'T2').filter(s=>s.lowerFloor===METRO_CONCOURSE_FLOOR);
 assert.equal(flights.length,4);
 const hallway=metro.gallery.z+8.6,fareLine=metro.gates[0].x;
 for(const [flight,aisleX] of [[flights[0],t2.x-46],[flights[2],t2.x-38.5]] as const){
  const direction=Math.sign(flight.upperEnd-flight.lowerEnd);
  const top=flight.upperEnd+direction*2.0,bottom=flight.lowerEnd-direction*2.25;
  assert.equal(flight.upperFloor,T2_FLOOR_LEVELS[2]);
  const approach=[[flight.center,spot.position.z],[flight.center,top]] as const;
  const connected=[[flight.center,bottom],[aisleX,bottom],[aisleX,hallway],
   [fareLine+13,hallway],[fareLine+13,metro.concourse.z],[fareLine-7,metro.concourse.z]] as const;
  const hall=walk(spot,spot.position,[...approach,...connected]);
  assert.equal(hall.y,METRO_CONCOURSE_FLOOR+EYE);
  const returnRoute=[...connected.slice(0,-1)].reverse();
  assert.equal(walk(spot,hall,[...returnRoute,[flight.center,top]]).y,T2_FLOOR_LEVELS[2]+EYE);
 }
 // A visual floor layer across either aperture can conceal the descending
 // stairs even if the locomotion solver uses the correct slope.
 const openings=t2EscalatorOpenings(t2,2),serviceSlab=t2EscalatorOpenings(t2,1);
 assert.equal(serviceSlab.length,openings.length);
 assert.ok(serviceSlab.every(hole=>hole.guard===false&&!hole.landing));
 const solid=solidSlabPanels(t2,openings).map(panel=>buildingRectEdges(panel));
 for(const {x,z} of openings)assert.ok(!solid.some(p=>x>p.left&&x<p.right&&z>p.near&&z<p.far));
});

test('the regional ground stays open at the airport MRT stairwells',()=>{
 const a12=terminal1MetroLayout(t1),extent=320_000;
 const openings=[...t2EscalatorOpenings(t2,2),a12.terminalBank.opening,a12.parkingBank.opening];
 const ground=new Mesh(regionalDatumGeometry(extent,openings),new MeshBasicMaterial());
 const down=new Vector3(0,-1,0);
 for(const opening of openings){
  const {left,right,near,far}=buildingRectEdges(opening);
  for(const x of [left+.12,opening.x,right-.12])for(const z of [near+.12,opening.z,far-.12]){
   assert.equal(new Raycaster(new Vector3(x,3,z),down).intersectObject(ground).length,0);
  }
  const x=right+.20,z=opening.z,hit=new Raycaster(new Vector3(x,3,z),down).intersectObject(ground)[0];
  assert.ok(Math.abs(hit.point.y-REGIONAL_DATUM)<1e-6);
  assert.ok(Math.abs(hit.uv!.x-(x/extent+.5))<1e-6&&Math.abs(hit.uv!.y-(.5-z/extent))<1e-6);
 }
});

test('Terminal 1 arrivals and departures use separate basement landings before reaching A12',()=>{
 const a12=terminal1MetroLayout(t1),arrivals=exploreSpot('t1-arrivals');
 const [first]=a12.terminalBank.escalators,[second]=a12.basementBank.escalators;
 const upper=[first.upperEnd+3.4,first.center] as const;
 const arrivalsRoute=[[361.325,arrivals.position.z],[361.325,68.75],[363,68.75],[363,81],[513.2,81],[513.2,first.center],upper] as const;
 const top=walk(arrivals,arrivals.position,arrivalsRoute);
 const foodRoute=[[first.lowerEnd-2,first.center],[second.center,first.center],[second.center,second.upperEnd-2.1]] as const;
 const food=walk(arrivals,top,foodRoute);
 assert.equal(food.y,T1_FLOOR_LEVELS[0]+EYE);
 const transferRoute=[[second.center,a12.connector.z],[a12.junction.x,a12.connector.z],[a12.junction.x,19],[a12.concourse.x-20,19]] as const;
 const hall=walk(arrivals,food,transferRoute);
 assert.equal(hall.y,T1_METRO_CONCOURSE_FLOOR+EYE);
 const home=walk(arrivals,hall,[...transferRoute.slice(0,-1).reverse(),...foodRoute.slice().reverse(),...arrivalsRoute.slice().reverse(),[arrivals.position.x,arrivals.position.z]]);
 assert.deepEqual(home,arrivals.position);
 const departures=exploreSpot('t1-checkin');
 const approach=walk(departures,departures.position,[[513.2,departures.position.z],[513.2,first.center],upper]);
 assert.deepEqual(approach,top);
});

test('A12 has a single platform with two usable vertical banks and an unpaid exit to P1',()=>{
 const a12=terminal1MetroLayout(t1),station=exploreSpot('t1-mrt-hall'),fareX=a12.gates[0].x,z=a12.concourse.z;
 const crossing=walk(station,station.position,[[station.position.x,z],[fareX+2,z]]);
 for(const bank of a12.banks){
  for(const slope of [...bank.escalators,bank.stairs])for(const ascending of [true,false])walkFlight(station,slope,ascending);
  const stair=bank.stairs,side=Math.sign(stair.upperEnd-stair.lowerEnd);
  const walkTo=[[crossing.x,z-4],[stair.upperEnd+side*1.75,z-4],[stair.upperEnd+side*1.75,stair.center]] as const;
  const platform=walk(station,crossing,[...walkTo,[stair.lowerEnd-side*1.9,stair.center]]);
  assert.equal(platform.y,T1_METRO_PLATFORM_FLOOR+EYE);
  assert.deepEqual(walk(station,platform,[...walkTo.slice().reverse(),[crossing.x,z]]),crossing);
 }
 const island=exploreSpot('t1-mrt-platform'),platformEdges=buildingRectEdges(a12.platform);
 const origin={x:a12.platform.x+26,y:island.position.y,z:a12.platform.z};
 for(const limit of [platformEdges.near-7,platformEdges.far+7]){
  const edge=moveExplorerCamera(island,origin,{x:origin.x,z:limit});
  assert.ok(edge.z>platformEdges.near&&edge.z<platformEdges.far);
 }
 const [parking]=a12.parkingBank.escalators;
 const parkingPath=[[station.position.x,19],[a12.junction.x,19],[parking.center,19]] as const;
 const outside=walk(station,station.position,[...parkingPath,[parking.center,parking.upperEnd-5.6]]);
 assert.equal(outside.y,T1_METRO_PARKING_FLOOR+EYE);
 assert.ok(!isIndoorExploreSpot(station,outside));
 assert.deepEqual(walk(station,outside,[...parkingPath.slice().reverse(),[station.position.x,station.position.z]]),station.position);
});

test('B1 food court furniture leaves a continuous public aisle to the A12 access',()=>{
 const a12=terminal1MetroLayout(t1),food=exploreSpot('t1-b1-east-food'),[descent]=a12.basementBank.escalators;
 const passage=walk(food,food.position,[[food.position.x,18],[descent.center,18],[descent.center,descent.lowerEnd+2]]);
 assert.equal(passage.y,T1_METRO_CONCOURSE_FLOOR+EYE);
 const table=a12.dining[8],right=buildingRectEdges(table).right;
 const across=moveExplorerCamera(food,{x:food.position.x,z:table.z,y:food.position.y},{x:table.x-5,z:table.z});
 assert.ok(across.x>right,'the walking camera stops before entering the booth');
});

test('the fare gates lead to both side platforms and the screen doors protect the tracks',()=>{
 const metro=terminal2MetroLayout(t2),spot=exploreSpot('t2-mrt-hall'),gateX=metro.gates[0].x,z=metro.concourse.z;
 for(const platform of metro.platforms){
  for(const flight of [platform.escalators[0],platform.stairs]){
   const direction=Math.sign(flight.upperEnd-flight.lowerEnd);
   const walkUpTo=[[gateX-3,z],[flight.center,z],[flight.center,flight.upperEnd+direction*1.8]] as const;
   const platformLanding=walk(spot,spot.position,[...walkUpTo,[flight.center,flight.lowerEnd-direction*2.3]]);
   assert.ok(Math.abs(platformLanding.y-(METRO_PLATFORM_FLOOR+EYE))<1e-8);
   const backAtHall=walk(spot,platformLanding,[...walkUpTo].reverse());
   assert.equal(backAtHall.y,METRO_CONCOURSE_FLOOR+EYE);
  }
  const origin={x:platform.trackEdgeX+platform.side*2,z:z-29,y:METRO_PLATFORM_FLOOR+EYE};
  const crossing=moveExplorerCamera(spot,origin,{x:metro.track.x-platform.side*8,z:origin.z});
  assert.ok((crossing.x-platform.trackEdgeX)*platform.side>=.36,'walkers must stay behind the screen doors');
 }
 const outsideGates={x:gateX+2,z:z+12,y:METRO_CONCOURSE_FLOOR+EYE};
 assert.ok(moveExplorerCamera(spot,outsideGates,{x:gateX-2,z:outsideGates.z}).x>gateX);
});
