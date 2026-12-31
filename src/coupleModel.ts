// The worker and the client use the same original conversations and the same
// bounded set of cards. Personal study records are not part of a pair.
import talks from '../content/couple-talk.json';
import rooms from '../content/rooms.json';
import films from '../content/cinema.json';
import type {AvatarId,PetPose} from './avatars';
import type {Photograph,RoomId} from './nestProgress';

export type Seat=0|1;
export const other=(seat:Seat):Seat=>seat===0?1:0;
export const dialogueSeat=(step:number):Seat=>((Math.floor(step/6)+step)%2) as Seat;
export const mission=(day:string)=>talks[Math.floor(Date.parse(day+'T00:00:00Z')/86400000)%talks.length];
export const journeyStops=rooms.map(({id,title,en,place},i)=>({id:id as RoomId,title,en,place,need:[0,1,2,3,5,7,10][i]}));
export const stickers=['You’ve got this!','I’m proud of you.','One step at a time.','Let’s try again together.','See you in Alaska!','Great teamwork today.'];
export const parcels=['plant','tea','shelf','player','lantern'] as const;
export const sharedRugs=['leaf','rose','lake','sun'] as const;
export const partnerPoses:PetPose[]=['hello','read','listen','mic','hug','hike','chef','server','sleep','parka','win'];
export type WordOption={word:string;meaning:string;scene:string;cue:number;code:string;room:boolean};
export const pairWords:WordOption[]=[
  ...rooms.flatMap(({id,items})=>items.map(({word,meaning},i)=>({word,meaning,scene:id,cue:i,code:id+'-'+i,room:true}))),
  ...films.flatMap(({id,terms,cues,phrase})=>[
    ...Object.entries(terms).map(([word,meaning])=>({
      word,meaning:meaning!,scene:id,cue:cues.findIndex(c=>(c.line.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g)??[] as string[]).includes(word)),code:id+'-'+word,room:false,
    })),
    {word:phrase.text,meaning:phrase.meaning,scene:id,cue:phrase.cue,code:id+'-phrase',room:false},
  ]),
];
export const wordOption=(code:string)=>pairWords.find(x=>x.code===code);
export function optionsFor(word:WordOption,cardId:string){
  const start=pairWords.indexOf(word);
  const alternatives=pairWords.filter(x=>x.word!==word.word&&x.meaning!==word.meaning);
  const seed=[...cardId].reduce((sum,c)=>sum+c.charCodeAt(0),0);
  const a=alternatives[(start+seed)%alternatives.length];
  const choices=[a,alternatives[(start+seed+17)%alternatives.length]];
  choices.splice((seed+start)%3,0,word);
  return choices;
}
export const audioLine=(id:string,line:number)=>'pair/'+id+'-'+line+'.webm';
export const pairDay=(now=Date.now())=>new Date(now+7*3600000).toISOString().slice(0,10);
export function daysToTrip(today:string,date:string){
  if(!date)return null;
  return Math.round((Date.parse(date)-Date.parse(today))/86400000);
}
export function thisWeek(day:string,days:string[]){
  const end=Date.parse(day);
  const from=end-((new Date(end).getUTCDay()+6)%7)*86400000;
  return days.filter(d=>Date.parse(d)>=from&&Date.parse(d)<=end).length;
}
export type Profile={nickname:string;avatar:AvatarId};
export type PairCard={id:string;from:Seat;day:string;type:'word'|'cheer'|'gift'|'note';value:string;solved?:boolean};
export type VoicePost={id:string;from:Seat;day:string;turn:number;until:number};
export type Aim={goal:number;trip:string};
export type PairData=Aim&{
  proposal?:(Aim&{by:Seat});count:number;days:string[];today:string;turn:number;
  answers:[number[],number[]];cards:PairCard[];voices:VoicePost[];
  room:RoomId;item:Photograph['item'];rug:Photograph['rug'];poses:[PetPose,PetPose];
  owned:string[];sent:[number,number];given:[boolean,boolean];
};
export type SharedPair={
  id:string;me:Seat;rev:number;expires:number;people:Profile[];code?:string;pin?:string;active:boolean;data?:PairData;
};
export type PairResponse={day:string;now:number;pair?:SharedPair;error?:string;audio?:string};
export const VOICE_HZ=16000;
export const VOICE_SECONDS=12;
export const CLIP_MAX=VOICE_HZ*2*VOICE_SECONDS;
export function freshPair(day:string):PairData{
  return {count:0,goal:3,trip:'',today:day,days:[],turn:0,answers:[[],[]],cards:[],voices:[],
    room:'bedroom',item:'plant',rug:'leaf',poses:['hello','hello'],owned:['plant'],sent:[0,0],given:[false,false]};
}
export const finished=(data:PairData)=>data.turn===12&&data.answers.every(a=>a.length===2);
export const quizScore=(day:string,picks:number[])=>mission(day).questions.reduce((n,q,i)=>n+Number(picks[i]===q.key),0);
