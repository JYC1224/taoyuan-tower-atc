import {T2_FLOOR_LEVELS,buildingRectEdges,escalatorOpening,escalatorRun,type BuildingBounds,type BuildingRect} from './terminalBuildingLayout';
import {escalatorLanes} from './terminalCirculationLayout';
import type {WalkSlope} from './terminalWalk';

export const METRO_CONCOURSE_FLOOR=T2_FLOOR_LEVELS[0];
export const METRO_PLATFORM_FLOOR=METRO_CONCOURSE_FLOOR-6.35;

/** Taoyuan Metro calls the station levels B1 and B2. The station concourse
 * meets the terminal B2 dining passage. Dimensions fit the existing scene. */
export function terminal2MetroLayout(terminal:BuildingBounds){
 const terminalWest=terminal.x-(terminal.width-3)/2,z=terminal.z-5;
 const gallery:BuildingRect={x:terminalWest-13.6,z,width:27.2,depth:27.6};
 const concourse:BuildingRect={x:terminalWest-56.2,z,width:58,depth:54};
 const mural:BuildingRect={x:terminalWest+3.8,z,width:.48,depth:12.6};
 const track:BuildingRect={x:terminalWest-66.9,z,width:10.5,depth:156};
 const fareX=concourse.x+4.7,fareOffsets=[-7.45,-5.85,-4.25,-2.65,-1.05,1.05,2.65,4.25,5.85,7.45];
 const gates=fareOffsets.map(offset=>({x:fareX,z:z+offset,width:1.74,depth:.5}));
 const dividers=[-1,1].map(side=>{
  const outer=concourse.depth/2,inner=7.45,depth=outer-inner;
  return {x:fareX,z:z+side*(outer+inner)/2,width:.22,depth};
 });
 const service={x:fareX+7.3,z:z-13.4,width:4.4,depth:5.6};
 const vending=[0,1,2].map(i=>({x:concourse.x+10.8+i*1.63,z:z+concourse.depth/2-.7,width:1.11,depth:1}));
 const platforms=[1,2].map(number=>{
  const side=number===1?-1:1,width=9.8;
  const bounds:BuildingRect={x:track.x+side*(track.width+width)/2,z,width,depth:track.depth};
  const core={x:bounds.x-side*.55,z:z+side*13,direction:number===1?1 as const:-1 as const};
  const run=escalatorRun(METRO_CONCOURSE_FLOOR-METRO_PLATFORM_FLOOR);
  const pairOpening=escalatorOpening(core,run);
  const opening={...pairOpening,x:core.x+side*1.02,width:5.55};
  const escalators=escalatorLanes(core,METRO_PLATFORM_FLOOR,METRO_CONCOURSE_FLOOR);
  const stairs:WalkSlope={...escalators[0],center:core.x+side*2.67,width:2.05};
  // The lift beside each vertical bank has its own glazed shaft and landing.
  const lift:BuildingRect={x:bounds.x+side*2.75,z:core.z+core.direction*(run/2+10.9),width:2.45,depth:2.69};
  const edge=buildingRectEdges(bounds);
  return {number,side,bounds,opening,stairs,escalators,lift,trackEdgeX:side<0?edge.right:edge.left};
 });
 const west=buildingRectEdges(concourse).left;
 const hallColumns=[-19,19].flatMap(offset=>[
  {x:west+12,z:z+offset,width:1.2,depth:1.2},
  {x:fareX+13.6,z:z+offset,width:1.2,depth:1.2},
 ]);
 return {gallery,concourse,terminalWest,mural,track,gates,dividers,service,vending,platforms,hallColumns};
}
