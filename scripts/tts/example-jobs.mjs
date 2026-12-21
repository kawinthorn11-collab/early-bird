// One recording for every authored post-answer sentence. Only generate missing clips unless IDs are given.
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';

const ids=new Set(process.argv.slice(2));
const dir='public/denali/examples';
const source='content/b2/episodes';
mkdirSync(dir,{recursive:true});
const jobs=[];
const speakers=['will','liam','brian','george'];
// Hints affect only the local speech model. Preserve the written sentence for readers.
const readings={
  "G07-1": ["Hua Hin","[Hua](/hˈwɑː/) [Hin](/hˈɪn/)","liam"],
  "G10-11": ["I am","I [am](/ˈæm/)"],
  "C12-7": ["Hmm,","[Hmm](/hˈʌm/),","brian"],
  "G13-12": ["If he","If [he](/hˈi/)","will"],
  "G14-7": ["by a","by [a](/ˈA/)"],
  "G19-2": ["match was","match [was](/wəz/)"],
  "G19-3": ["went to","[went](/wˈɛnt/) [to](/tə/)","george"],
  "G28-2": ["asked a","asked [a](/ˈA/)"],
  "G29-1": ["rained","[rained](/ɹˈAnd/)","george"],
  "G30-8": ["baht","[baht](/bˈɑːt/)","george"],
  "G36-4": ["Krabi","[Krabi](/kɹəˈbi/)"],
  "G43-6": ["has","[has](/hˈæz/)"],
  "G52-7": ["at all","at all","liam"],
  "G56-10": ["End-weight","[End-weight](/ˈɛndwˌAt/)","will"],
  "G58-11": ["needn't have","[needn't](/nˈidənt/) [have](/hæv/)","brian"],
  "I18-11": ["18–30","eighteen to thirty"],
  "T03-7": ["pad thai","[Pad](/pˈɑt/) Thai","brian"],
  "T06-6": ["Lee","[Lee](/lˈi/)","liam"],
  "T07-7": ["a peak","[a](/ə/) peak","will"],
  "V02-3": ["was","[was](/wˈʌz/)","brian"],
  "V05-10": ["Ayutthaya","[Ayutthaya](/ɑjˈʊt ʰə jˌɑ/)","liam"],
  "V06-10": ["Group","[Group](/ɡɹˈup/)","liam"],
  "V10-8": ["signed the","[signed](/sˈaɪnd/) [the](/ðə/)","will"],
  "V11-7": ["emerged","[emerged](/ɪmˈɜːdʒd/)","george"],
  "V23-7": ["hindered","[hindered](/hˈɪndɚd/)","liam"],
  "X02-2": ["cleaned","[cleaned](/klˈind/)","will"],
  "X13-8": ["Reyes","[Reyes](/ɹˈAjɛs/)","brian"],
  "C01-3": ["Pete","[Pete](/pˈit/)","liam"],
  "P10-1": ["eight","[eight](/ˈAt/)","liam"],
  "I24-1": ["edged","[edged](/ˈɛdʒd/)","george"],
  "V01-1": ["decision","decision"],
  "C08-2": ["bailed","[bailed](/bˈAld/)","will"],
  "V25-12": ["assumed","[assumed](/əsˈumd/)","liam"],
  "C21-2": ["on","[on](/ˈɑn/)","liam"],
  "P07-4": ["walked","[walked](/wˈɔkt/)","brian"],
};
const spoken = text=>text.replace(/\bBU\b/g,'B U').replace(/\bID\b/g,'I D')
  .replace(/\bIsan\b/g,'Ee-sahn').replace(/\bChiang Mai\b/g,'Chiang My')
  .replace(/\bChiang Rai\b/g,'Chiang Rye');
for(const file of readdirSync(source).filter(f=>f.endsWith('.json')).sort()){
  const {id,quiz}=JSON.parse(readFileSync(source+'/'+file,'utf8'));
  quiz.forEach(({hear},i)=>{
    if(!hear) return;
    const key=id+'-'+(i+1);
    if(ids.size && !ids.has(id) && !ids.has(key)) return;
    const out=dir+'/'+key+'.webm';
    if(!ids.size && existsSync(out))return;
    const voice=id.startsWith('P')?'will':speakers[(Number(id.slice(1))+i)%speakers.length];
    const [match,sound,readBy=voice]=readings[key]??[];
    const text=spoken(match ? hear.replace(match,sound) : hear);
    const tone = /^(P01-[2346]|P14-1|P21-1)$/.test(key) ? key : undefined;
    jobs.push({voice:readBy,text,out,bitrate:24,tone});
  });
}
console.log(JSON.stringify(jobs));
