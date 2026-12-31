/** Both the conversation drills and the order counter are restaurant scenes. */
export const shiftAudio = (id:string, part:'line'|'answer'|'meaning') =>
  'denali/shift/' + id + '-' + part + '.webm';
export const transferAudio=(id:string,part:'line'|'reply'|'another')=>
  'denali/transfer/'+id+'-'+part+'.webm';
