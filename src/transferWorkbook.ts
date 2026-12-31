import workbook from '../content/shift-workbook.json';

export const sheetFile='sheets/denali-replies.pdf';
export const replySheets=workbook.flatMap(section=>
  section.sets.map(group=>({topic:section.topic,ids:Object.keys(group.scenes)}))
);
export const sheetPages=replySheets.length*2;

export function sheetLocation(topic:string,scene?:string){
  let number=0;
  for(const [i,set] of replySheets.entries()){
    const position=scene?set.ids.indexOf(scene):-1;
    if(position!==-1)return {page:i*2+1,number:number+position+1};
    if(!scene&&set.topic===topic)return {page:i*2+1};
    number+=set.ids.length;
  }
  return {page:1};
}
