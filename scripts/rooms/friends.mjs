// Additional hand-drawn reactions for the same three companions.
import {init,finish,g,at,dot,oval,p,pen,seg,rect,polygon,star,bloom,fade,dye,mask,soft,rnd,ink,honey,ivory,pine,berry} from './paint.mjs';
import {pathToFileURL} from 'node:url';
const styles={
  pig:{fur:'#ffb69c',shade:'#c35f53',soft:'#ffe3c6',foot:'#83504a',rim:'#6f352c',coat:'#488c78'},
  shiba:{fur:'#ffa952',shade:'#cb5921',soft:'#fffbde',foot:'#ffe7b7',rim:'#713516',coat:'#c94f44'},
  husky:{fur:'#6e829d',shade:'#34435b',soft:'#fffce9',foot:'#ffefd8',rim:'#302d3b',coat:'#2788a8'},
};
const bark='#43272a',pink='#ed7164',furWhite='#fff5d8',twilight='#405174',glint='#fffbeb';
let style,animal,action;
const either=fn=>{fn(1);g.save();g.scale(-1,1);fn(-1);g.restore()};
const outlined=(shape,fill,c=style.rim,w=5)=>p(shape,fill,c,w);
function ear(){
  const {fur,shade,rim}=style;
  if(animal==='pig'){
    outlined('M66-92C95-148 139-94 160-72Q185-42 149-20Q115 2 102-46Q91-93 66-92',fade(91,-84,132,-31,'#ffd8af',fur,'#e17d6b'));
    p('M94-99Q121-96 157-62Q130-63 124-29Q113-42 116-66Q117-84 94-99','#e7816b');
    pen('M132-30Q142-22 155-42','#ffddbb80',5);
    return;
  }
  outlined('M50-66Q65-118 104-144Q126-155 140-98Q151-49 123-11Z',fade(79,-119,114,-33,fur,shade));
  outlined('M79-77Q93-117 112-124Q126-108 123-43Z',fade(82,-90,130,-91,'#ffe4bf','#eb8870'),rim,3);
  p('M87-88Q93-81 95-71L99-85L111-53L81-54Z',furWhite);
}
function eye(){
  const husky=animal==='husky';
  if(action==='sleep'){
    pen('M-21-7Q0 16 20-8M15-3L23-4',bark,7);
    return;
  }
  if(action==='hug'){
    pen('M-20 5Q-7-22 13-7L21 3',bark,8);
    return;
  }
  oval(0,0,21,26,dye(-28,31,'#1f141b',husky?'#194474':bark,husky?'#74dce4':'#b5622b'),bark,3);
  oval(-2,-6,15,17,'#21151d');
  oval(-7,-11,8.4,9.7,'#fffdf8');dot(8,5,4.3,glint);
  pen('M-6 18Q1 22 8 18',husky?'#9cf7ed':'#ffd882',3.5);
}
function blush(){
  dot(94,34,32,bloom(94,34,32,'#ef5249a8','#f4715e86','#ffa78d00'));
  pen('M80 39L84 32M91 41L96 32M102 38L107 31','#ffb0a4',3.5);
}
function mouth(){
  if(action==='mic'){
    outlined('M-29 38Q0 48 29 38C24 92-26 91-29 38','#783036',bark,4);
    p('M-18 63Q-4 48 18 61Q0 86-18 63','#ff9485');
  }else if(action==='sleep'){
    pen('M-15 43 Q-1 58 15 43',bark,5);
  }else pen('M-22 37Q-11 53 1 38Q15 54 26 35',bark,5);
}
function face(){
  const {fur,soft,shade,rim}=style;
  const pig=animal==='pig',husky=animal==='husky';
  if(!pig)either(ear);
  const head=outlined(pig?
    'M0-119C79-119 130-76 138-17C170 82 98 107 0 108C-97 110-166 76-140-10C-130-79-79-119 0-119Z':
    'M0-112C88-111 130-78 138-21L152-1L144 10L157 33L149 33Q144 86 59 101Q10 114-56 102C-124 89-147 66-148 38L-158 43L-147 14L-155-1L-139-15C-131-84-76-111 0-112Z',
    bloom(-35,-71,194,pig?'#ffcfb7':husky?'#abbcd0':'#ffc778',fur,shade));
  mask(head,()=>{
    if(!pig)either(()=>{
      if(husky)p('M-2-83Q21-83 38-42Q84-45 98-8Q122 26 153 3L157 86L57 126L-2 127Z',soft);
      else p('M-2 9Q17-8 40 15C72 40 108-5 147 13Q168 62 124 95L31 123L-2 122Z',soft);
      p('M103 43Q128 56 139 35Q136 57 118 59L130 60Q101 88 82 78','#efaf7842');
      oval(65,-47,14,7,soft);
    });
    for(let i=0;i<160;i++){
      const x=288*rnd(i)-144,y=230*rnd(i+308)-117;
      if(y<-62||y>77||Math.abs(x)>118)seg(x,y,x+x*.022,y+6,'#fff2dd26',2);
    }
    pen('M-84 83Q-16 109 83 82','#ffeadc48',6);
  });
  if(pig)either(ear);
  either(sign=>{
    at(63,-3,1,0,eye);
    pen('M45-46Q58-56 74-47',pig?rim:husky?'#fffdf4':soft,pig?4:8);
    blush();
  });
  if(pig&&action!=='mic')at(0,17,1,0,mouth);else mouth();
  if(pig){
    oval(1,19,39,28,dye(-7,55,'#ffae92','#e77969'),rim,4);
    either(()=>oval(14,21,6.5,11,'#a14f43'));oval(-14,2,11,4,'#ffe3cd');
  }else{
    outlined('M-16 20C-23 5 22 5 17 20C14 34-7 40-16 20',bark,bark,2);
    oval(-4,15,7,3.2,'#a6806e');
  }
}
function beanie(){
  const fleece=action==='parka';
  if(fleece){
    outlined('M-114-58Q-105-169-9-158C76-170 112-125 117-46Z',dye(-168,-42,'#f89b65','#c83a36'));
    for(let i=-3;i<=3;i++)pen('M'+i*24+'-70q'+(-i*13)+'-58 '+(-i*16)+'-77','#842e354f',5);
    dot(-30,-162,30,ivory,style.rim,5);
    for(let i=0;i<10;i++)dot(-30+22*Math.cos(i*.63),-162+21*Math.sin(i*.63),9,ivory);
    outlined('M-122-79Q-8-120 124-73Q132-42 110-32Q0-70-118-40Q-131-49-122-79',dye(-91,-43,'#ffd295','#ed6847'));
    for(let i=-5;i<=5;i++)seg(i*20,-83+Math.abs(i)*2,i*20-3,-65+i*i*.7,'#bd4137',3);
    star(10,-75,19,glint);
  }else{
    at(-6,-45,.96,-.08,()=>{
      outlined('M-120-18C-90-155 129-144 170 20Q123-12 105 20Z',dye(-125,6,'#8fabe1',twilight));
      dot(168,23,23,ivory,style.rim,4);
      outlined('M-123-34Q-10-74 122-21Q136 10 112 19Q-7-21-119 0Q-132-9-123-34Z',dye(-56,-5,'#fff9e9','#f8d194'));
      for(const [x,y]of [[-51,-71],[8,-80],[65,-56],[116,-33]])star(x,y,10,'#ffd575');
      p('M-19-40Q-21-16 5-26Q-13-9-27-24Q-29-40-19-40Z',twilight);
    });
  }
}
function body(){
  const {fur,soft:light,foot,shade,rim,coat}=style;
  const pig=animal==='pig',sleep=action==='sleep',coatOn=action==='parka';
  const top=sleep?'#728fca':coatOn?'#ed6b42':fur;
  if(!pig)at(81,-49,.92,-.35,()=>{
    outlined('M2 3C94 37 100-42 72-64Q74-31 31-44C-6-64-22-26 2 3',fur);
    p('M46-4Q80-4 74-54Q72-41 56-39Q64-20 46-4',light);
  });
  else{
    pen('M-69-36C-133-41-112-106-86-72C-70-58-117-51-117-91',rim,16);
    pen('M-69-36C-133-41-112-106-86-72C-70-58-117-51-117-91',fur,8);
  }
  outlined('M-82-35Q-119-57-88-145Q-67-183-12-185Q66-192 88-138C128-51 72-11 0-8Q-48-8-82-35Z',dye(-153,-8,top,sleep?'#5666a2':coatOn?'#b34532':shade));
  if(sleep||coatOn){
    if(sleep){
      for(let i=0;i<10;i++)star(-64+28*(i%5),-90+Math.floor(i/5)*40,6,glint);
    }else{
      for(let i=0;i<3;i++)pen('M-84 '+(-120+i*32)+'q83 30 171-7','#8c3b30',4);
      pen('M1-156L0-16','#ffca7c',9);
    }
  }else oval(0,-72,65,60,bloom(-19,-98,95,light,pig?'#ffb596':light));
  either(()=>{
    at(67,-37,1,.39,()=>{
      oval(0,0,40,49,sleep?'#6a80bb':coatOn?coat:fur,rim,5);
      oval(3,12,31,36,sleep?'#fbceb4':foot,rim,4);
      if(pig)pen('M-11 44Q-6 35-6 25',rim,4);
      else{
        for(let j=-1;j<=1;j++)oval(2+j*14,-2+6*Math.abs(j),5,7,'#cf7b68');
        oval(2,21,14,11,'#d98783');
      }
    });
  });
  if(!sleep){
    outlined('M-86-158Q-62-108 4-89Q79-118 86-165Z',coatOn?'#3e8878':coat,rim,4);
    star(2,-117,13,'#ffdc77');
  }
}
function microphone(){
  at(-65,-89,1,-.59,()=>{
    rect(-19,-58,38,139,16,fade(-19,0,19,0,'#274652','#72b8b2','#27404a'),bark,4);
    dot(0,-57,40,dye(-92,-22,'#f9f4d7','#b6c7cc','#547789'),bark,5);
    mask(dot(0,-57,37),()=>{
      for(let i=0;i<11;i++){
        seg(-60,-151+i*11,64,-40+i*11,'#3244568c',2);
        seg(61,-151+i*11,-60,-40+i*11,'#20304870',2);
      }
    });
    rect(-28,-24,56,15,4,honey,bark,3);
    oval(-15,-77,9,5,'#fffdf2ab');
    dot(0,4,8,'#75efbf',bark,2);
  });
}
function paws(){
  const sleep=action==='sleep',cold=action==='parka',hug=action==='hug';
  if(hug){
    at(0,-76,1,-.07,()=>{
      outlined('M0 65C-160-11-50-116 0-43C57-118 157-13 0 65Z',dye(-74,65,'#ffbeb0',pink,'#c63543'));
      pen('M-54-36Q-47-55-31-48',ivory,8);
    });
  }
  if(sleep){
    at(0,-78,1,-.05,()=>{
      outlined('M-65-33Q-54-58-34-40Q-2-33 52-50Q75-56 65-23Q58 0 64 24Q83 53 54 46Q0 38-53 52Q-74 58-64 21Q-56 3-65-33Z',dye(-51,50,'#fff3c5','#ffcf76'));
      star(2,-2,24,'#f1a33c');star(1,-3,15,glint);
    });
  }
  if(action==='mic')microphone();
  either(sign=>{
    const wave=action==='mic'&&sign===1;
    const end=wave?[-.08,-148]:[sleep?.57:hug?.57:cold?.2:.71,-82];
    at(wave?116:77,end[1],1,end[0],()=>{
      const c=cold?'#417e72':sleep?'#7a97cf':style.fur;
      outlined('M-29 21Q-20 50 10 48C37 46 43-24 26-42Q-19-57-29 0Z',dye(-32,39,style.fur,c),style.rim,4);
      oval(5,wave?-37:9,29,31,cold?'#365967':style.foot,style.rim,4);
      if(!cold)pen('M-12 '+(wave?-56:-9)+'q7-6 12-4','#ffe0b985',5);
      if(cold)star(5,9,15,glint);
    });
  });
}
export function render(id,file,_night,res=1.14){
  init(500,500,res);
  [animal,action]=id.split('-');
  style=styles[animal];
  at(249,455,1,0,()=>{
    body();
    at(0,-233,1.1,action==='mic'?-.081:action==='hug'?.102:action==='sleep'?.128:-.02,()=>{
      face();
      if(action==='parka'||action==='sleep')beanie();
    });
    paws();
    if(action==='mic'){
      pen('M-170-127L-186-141M-176-108L-194-114M-172-94L-190-92','#ef922f',7);
      pen('M178-271L191-281M188-251L207-252','#f6b538',7);
    }else if(action==='hug'){
      for(const [x,y,k]of [[-144,-328,.56],[166,-125,.39],[-149,-113,.3]]){
        at(x,y,k,-.16,()=>outlined('M0 31C-68-12-30-56 0-24C30-54 66-9 0 31',pink,'#a64935',5));
      }
    }else if(action==='sleep'){
      pen('M135-304H164L139-281H165M167-346H204L172-315H203',twilight,7);
    }else for(const [x,y]of [[-175,-120],[164,-334],[169,-105]])star(x,y,16,honey);
  });
  finish(file,17);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const animal of Object.keys(styles))for(const action of ['mic','hug','sleep','parka']){
    const id=animal+'-'+action;
    render(id,'public/camp/'+id+'.webp');
  }
}
