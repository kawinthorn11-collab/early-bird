import {useSyncExternalStore} from 'react';

interface InstallEvent extends Event {
  prompt():Promise<unknown>;
  userChoice:Promise<{outcome:'accepted'|'dismissed'}>;
}
export type InstallState='manual'|'available'|'prompting'|'accepted'|'installed';

// The event can arrive long before the learner opens the installation card.
// Keep a single-use prompt in memory, never store it or request it on load.
export function installation(){
  let state:InstallState='manual',offer:InstallEvent|undefined;
  const listeners=new Set<()=>void>();
  const set=(value:InstallState)=>{
    state=value;
    for(const next of listeners)next();
  };
  const ready=(e:Event)=>{
    const event=e as InstallEvent;
    if(typeof event.prompt!=='function'||state==='prompting'||state==='installed')return;
    event.preventDefault();
    offer=event;set('available');
  };
  const installed=()=>{offer=undefined;set('installed')};
  const prompt=async()=>{
    const event=offer;
    if(!event)return;
    offer=undefined;set('prompting');
    try{
      await event.prompt();
      const choice=await event.userChoice;
      if(!stateIsInstalled())set(choice?.outcome==='accepted'?'accepted':'manual');
    }catch{if(!stateIsInstalled())set('manual')}
  };
  const stateIsInstalled=()=>state==='installed';
  return {ready,installed,prompt,snapshot:()=>state,subscribe:(f:()=>void)=>{listeners.add(f);return ()=>listeners.delete(f)}};
}
const controller=installation();
export function registerInstall(){
  const display=matchMedia('(display-mode: standalone)');
  const launched=()=>{if(display.matches||(navigator as Navigator&{standalone?:boolean}).standalone)controller.installed()};
  launched();
  display.addEventListener('change',launched);
  window.addEventListener('beforeinstallprompt',controller.ready);
  window.addEventListener('appinstalled',controller.installed);
}
export function useInstall(){
  const state=useSyncExternalStore(controller.subscribe,controller.snapshot,controller.snapshot);
  return {state,prompt:controller.prompt};
}
