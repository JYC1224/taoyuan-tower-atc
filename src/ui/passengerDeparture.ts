import {atDepartureStep,departureRoutes,type DepartureGate,type DepartureStep,type JourneyPhase,type PassengerDeparture} from '../render/passengerDeparture';
import type {DepartureTerminal} from '../render/terminalCheckpointLayout';
import type {WalkPosition} from '../render/terminalWalk';
import type {Language} from './i18n';

const phases:JourneyPhase[]=['check-in','security','passport','gate'];
const phaseLabels:Record<JourneyPhase,[string,string]>={
 'check-in':['Check-in','報到'],
 security:['Security','安檢'],
 passport:['Passport control','證照查驗'],
 gate:['Boarding gate','登機門'],
};
const select=(lang:Language,en:string,zh:string)=>lang==='en'?en:zh;
const terminalName=(lang:Language,terminal:DepartureTerminal)=>terminal==='T1'?select(lang,'Terminal 1','第一航廈'):select(lang,'Terminal 2','第二航廈');

export function departureSelect(lang:Language,selected:DepartureGate|''){
 const options=departureRoutes.map(({gate,terminal})=>`<option value="${gate}" ${selected===gate?'selected':''}>${terminalName(lang,terminal)} · ${gate}</option>`).join('');
 return `<label class="field full">${select(lang,'Passenger departure','旅客出境體驗')}<select name="departure"><option value="">${select(lang,'Free roam','自由漫遊')}</option>${options}</select></label>`;
}

export function departurePanelHTML(lang:Language,{route}:PassengerDeparture){
 return `<section class="explore-panel passenger-panel" id="passenger-panel" aria-label="${select(lang,'Passenger departure','旅客出境體驗')}">
  <div class="passenger-top"><span>${terminalName(lang,route.terminal)}</span><strong>${route.gate}</strong></div>
  <ol class="passenger-steps">${phases.map(phase=>`<li data-phase="${phase}">${phaseLabels[phase][lang==='en'?0:1]}</li>`).join('')}</ol>
  <p class="passenger-status" data-passenger-status aria-live="polite" hidden></p>
  <div class="passenger-route" data-passenger-direction>
   <span class="passenger-arrow" aria-hidden="true">↑</span>
   <div><p data-passenger-prompt aria-live="polite"></p><small data-passenger-distance></small></div>
  </div>
  <button data-passenger-action hidden></button>
  <button data-passenger-finish hidden>${select(lang,'Continue free roam','繼續自由漫遊')}</button>
 </section>`;
}

function instruction(lang:Language,{route}:PassengerDeparture,step:DepartureStep){
 const {counter,gate,terminal}=route,{lane}=step;
 const labels:Record<DepartureStep['instruction'],[string,string]>={
  queue:[`Walk around the queue to counter ${counter}`,`沿排隊區入口前往 ${counter} 號櫃台`],
  'check-in':[`Approach counter ${counter} for check-in`,`前往 ${counter} 號櫃台辦理報到`],
  upstairs:['Take the escalators to 3F Departures','搭電扶梯前往 3F 出境大廳'],
  'to-security':[lane?`Continue to security lane ${lane}`:'Follow the signs to departure security',lane?`前往第 ${lane} 道安檢通道`:'沿出境指標前往安檢'],
  'tray-load':['Set your carry-on beside the X-ray belt','在輸送帶前將隨身物品放入托盤'],
  screening:['Walk through the screening portal','走過金屬探測門'],
  'tray-pickup':['Collect your carry-on after screening','到輸送帶末端取回隨身物品'],
  'to-passport':[`Join passport control lane ${lane}`,`前往第 ${lane} 道人工證照查驗`],
  passport:['Approach the passport control booth','走到人工查驗亭前出示護照'],
  airside:['Walk past the booth into departures','通過查驗亭，進入管制區'],
  concourse:[`Follow the concourse toward gate ${gate}`,`步行前往 ${gate} 登機門`],
  'stairs-down':[`Use the stairs to continue toward ${gate}`,`走樓梯下樓，前往 ${gate} 登機門`],
  'ramp-down':[`Follow the ramp toward gate ${gate}`,`沿斜坡下行，前往 ${gate} 登機門`],
  gate:[`Show your boarding pass at gate ${gate}`,`在 ${gate} 登機門出示登機證`],
 };
 const label=labels[step.instruction];
 const location=step.action==='check-in'?(terminal==='T1'?' · 1F':' · 3F'):'';
 return select(lang,...label)+location;
}

const actionLabels:Record<NonNullable<DepartureStep['action']>,[string,string]>={
 'check-in':['Check in and drop bag','報到並託運行李'],
 'tray-load':['Place carry-on in tray','將隨身物品放入托盤'],
 'tray-pickup':['Collect carry-on','取回隨身物品'],
 passport:['Show passport','出示護照'],
 gate:['Show boarding pass','出示登機證'],
};

export function updateDeparturePanel(panel:HTMLElement,journey:PassengerDeparture,view:{position:WalkPosition;yaw:number},lang:Language){
 const step=journey.route.steps[journey.step],complete=!step;
 const action=panel.querySelector<HTMLButtonElement>('[data-passenger-action]')!;
 const direction=panel.querySelector<HTMLElement>('[data-passenger-direction]')!;
 const status=panel.querySelector<HTMLElement>('[data-passenger-status]')!;
 const finish=panel.querySelector<HTMLButtonElement>('[data-passenger-finish]')!;
 if(panel.dataset.step!==String(journey.step)){
  panel.dataset.step=String(journey.step);
  const current=step?phases.indexOf(step.phase):phases.length;
  panel.querySelectorAll<HTMLElement>('[data-phase]').forEach((item,i)=>{
   item.classList.toggle('done',i<current);
   item.classList.toggle('current',i===current);
   if(i===current)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');
  });
  status.hidden=current===0;
  status.textContent=complete?select(lang,`Arrived at gate ${journey.route.gate} · Boarding pass accepted`,`已抵達 ${journey.route.gate} 登機門・登機證查驗完成`)
   :select(lang,'Boarding pass issued · Bag checked','已領取登機證・行李已託運');
  direction.hidden=complete;
  finish.hidden=!complete;
  if(step){
   direction.querySelector<HTMLElement>('[data-passenger-prompt]')!.textContent=instruction(lang,journey,step);
   action.textContent=step.action?`E · ${select(lang,...actionLabels[step.action])}`:'';
  }
 }
 const ready=!!step?.action&&atDepartureStep(step,view.position);
 action.hidden=!ready;
 if(step){
  const x=step.location.x-view.position.x,z=step.location.z-view.position.z;
  const arrow=direction.querySelector<HTMLElement>('.passenger-arrow')!;
  arrow.style.transform=`rotate(${view.yaw-Math.atan2(-x,-z)}rad)`;
  direction.querySelector<HTMLElement>('[data-passenger-distance]')!.textContent=ready
   ?select(lang,'Ready at this station','已到達辦理位置'):`${Math.max(1,Math.round(Math.hypot(x,step.location.y-view.position.y,z)))} m`;
 }
}
