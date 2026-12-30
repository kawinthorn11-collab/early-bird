import {init,finish,g,at,dot,oval,p,pen,seg,rect,polygon,star,bloom,fade,dye,mask,soft,rnd,wood,withStyle,screw,ink,honey,ivory,pine,berry,sky} from './paint.mjs';
import {outside} from './views.mjs';
import {pot,books,bench,shade,coffee,bunting,bed,frame,wallFrame} from './furniture.mjs';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const venues=JSON.parse(readFileSync('content/rooms.json','utf8'));
let night;
function floor(tile=false){
  rect(-1,387,962,255,0,tile?dye(387,640,'#657e85','#b7c7c7','#b8cccc'):dye(386,666,'#814835','#b96f49','#e7aa6e','#c88253'));
  for(let i=0;i<7;i++){
    const y=388+15*i+4.7*i**2;
    seg(-5,y,970,y,tile?'#36596669':'#753b2e86',2);
    seg(-5,y+3,970,y+3,'#ffe7ad70',2);
    if(!tile)for(let k=0;k<43;k++){
      const x=rnd(i*72+7*k)*1010-62,v=y+4+(16+i*6)*rnd(i*228+21*k);
      seg(x,v,x+15+53*rnd(k+i),v,k%3?'#6e382922':'#fff4c631',rnd(x)*2+.75);
    }
  }
  for(let i=-9;i<10;i++){
    const x=480+72*i,b=480+152*i;seg(x,389,b,647,tile?'#44677063':'#7e3b2a73',2);
    seg(x+3,389,b+3,647,'#ffedad45',1.5);
  }
}
function envelope(base,slat=false,tile=false){
  rect(0,0,960,640,0,dye(0,430,...base));
  if(slat)for(let i=0;i<9;i++){
    const v=i*48;
    seg(0,v,960,v,'#5326267d',3);seg(0,v+4,960,v+4,'#fff4bf42',2.4);
    for(let n=0;n<32;n++){
      const x=960*rnd(i*56+n),y=v+6+rnd(i*12+n+300)*37;
      pen('M'+x+' '+y+'q13 -3 20 0t16 0','#511f2231',2);
    }
  }else if(!tile){
    for(let i=0;i<29;i++){
      rect(34*i,-6,5,337,0,'#fff9c830');
      for(let j=0;j<7;j++)star(34*i+20,52*j+(i%2?26:0),4,'#fff7de59');
    }
    rect(0,310,960,91,0,'#53333531');
    wood(-8,306,976,14,4);
    for(let i=0;i<17;i++)seg(i*60,321,i*60,389,'#6b39232b',5);
  }
  floor(tile);
  if(!tile)wood(-10,374,980,25,4);
}
function windowView(x,y,w,h,city,parts=3,polar=false,airport=false){
  rect(x-7,y-9,w+24,h+33,12,'#261c2f47');
  if(!airport)wood(x-11,y-15,w+22,h+26,8);
  const pane=rect(x,y,w,h,6,'#e9bea2',ink,4);
  mask(pane,()=>{
    outside(city,night,polar,airport);
    if(airport)plane();
    for(const a of [x+w*.28,x+w*.78]){
      polygon([[a-110,y+h],[a-53,y+h],[a+94,y],[a+37,y]],'#f2ffff24');
      polygon([[a-126,y+h],[a-117,y+h],[a+30,y],[a+21,y]],'#f2ffff34');
    }
    for(let i=1;i<parts;i++){
      const u=x+i*w/parts;
      if(airport)rect(u-9,y,18,h,0,fade(u-9,y,u+9,y,'#6090a4','#c3d6d1','#688790'));
      else wood(u-6,y-5,12,h+11,1,polar?['#64454b','#9b604d']:undefined);
    }
  });
  if(!airport){
    wood(x-22,y+h,w+44,22,5);
    if(!night&&!polar)polygon([[x+30,402],[x+w-46,402],[x+w+209,594],[x+171,579]],dye(409,590,'#fffaac43','#fffae422'));
  }
}
function curtains(x,y,flip,c){
  g.save();g.translate(x,y);g.scale(flip,1);
  p('M-12 -6 L101 -3 Q97 95 37 204 L56 325 Q31 339 -18 329 L-24 209Z',dye(-3,331,...c),ink,3);
  pen('M13 0Q22 91-8 206L-6 316M68 3Q58 110 14 212L25 318','#652b2b30',11);
  pen('M87 0Q75 86 27 201L43 323','#ffedb776',5);
  rect(-25,196,67,20,7,'#ecb15b',ink,3);star(10,206,8,ivory);
  g.restore();
}
function bedroom(){
  envelope(['#b9d9ca','#f5dca7','#efb680']);
  windowView(270,22,420,303,true,2);
  curtains(251,12,1,['#ffb993','#db7261','#bf5847']);curtains(709,12,-1,['#ffb993','#db7261','#bf5847']);
  pot(357,324,.62,true);
  bed(638,468,338,false);
  wallFrame(837,190,1.15);
  at(122,145,1,0,()=>{
    dot(2,7,69,'#46272342');dot(0,0,66,'#ac5336',ink,4);dot(0,0,59,'#ffd584');
    dot(0,0,52,ivory,ink,2);
    for(let i=0;i<12;i++)at(0,0,1,i*Math.PI/6,()=>seg(0,-43,0,-39,ink,4));
    pen('M-23-6L0 0L20-25',ink,5);dot(0,0,6,'#d1513c',ink,1);
  });
  bench(-6,454,256,135);books(20,318,105,.78);shade(179,320,.57,night);
  bunting(0,-20,278,7);bunting(-4,720,290,8);
}
function study(){
  envelope(['#f7c894','#f3bf85','#dd8a68']);
  windowView(264,34,402,264,true,2);
  curtains(240,20,1,['#9dbb96','#5b9884','#367165']);
  pot(593,297,.8);
  bench(-44,440,351,130);shade(149,314,.79,night);coffee(40,313,.56);
  wallFrame(121,65,.83);
  frame(806,144,155,150,'#fff4c8',()=>{
    rect(-85,-78,170,46,1,berry);
    for(let i=0;i<6;i++)for(let j=0;j<4;j++)rect(i*20-55,j*19-21,10,9,2,i%5?'#55716b':'#d34e37');
    dot(30,20,13,null,berry,4);
  });
  for(let i=0;i<4;i++)seg(759+31*i,66,759+31*i,91,ink,6);
  at(172,450,.83,-.02,()=>{
    for(let i=0;i<3;i++){rect(-82,-34-i*31,168,28,5,[berry,sky,honey][i],ink,3);rect(-71,-29-i*31,151,18,2,ivory)}
  });
  bench(677,472,313,108);books(829,363,155,.9);
  at(754,366,.85,0,()=>{
    for(let i=0;i<3;i++)at(-17+i*17,0,1,i*.23-.21,()=>{
      rect(-8,-139,16,110,2,[honey,'#ffb645',berry][i],ink,2);
      polygon([[-8,-139],[0,-168],[8,-139]],ivory,ink,2);
      dot(0,-165,3,ink);
    });
    p('M-46-72H46L33-1H-33Z',dye(-72,-2,'#84cbbb','#3b7a76'),ink,4);
    star(0,-36,16,ivory);
  });
}
export function render(id,path,late=false,resolution=1.4){
  night=late||id==='aurora';
  init(960,640,resolution);
  ({bedroom,study,library,terminal,cabin,diner,aurora})[id]();
  if(night)rect(-2,-2,970,650,0,fade(300,5,323,441,'#19154d40','#26194821','#2a1a402e'));
  soft(474,535,175,55,'#542a265e');
  rect(-10,-10,980,660,0,bloom(486,254,613,'#ffeac600','#67372300','#50194135'));
  finish(path,13);
}
function library(){
  envelope(['#b5754f','#876044','#5c4433'],true);
  windowView(244,4,472,342,true,3);
  for(const x of [-6,695]){
    rect(x,0,267,391,0,dye(2,380,'#6d4031','#6c4032','#9e6039'),ink,3);
    wood(x,8,21,375);wood(x+244,4,21,375);
    for(let j=1;j<=4;j++){
      const y=91*j;
      books(x+23,y,223,.98);wood(x+3,y,260,16,4);
    }
    wood(x-5,376,280,33,4);
  }
  bench(0,459,262,100);pot(98,360,.85,true);books(140,360,120,.8);
  bench(633,459,336,127);
  at(710,327,.96,0,()=>{
    soft(0,0,68,16);
    oval(0,-7,49,10,'#693829',ink,2);seg(0,-7,0,-61,'#704331',14);
    at(0,-90,1,.37,()=>{
      pen('M0-75A77 77 0 0 0 0 75','#623329',12);
      pen('M0-75A77 77 0 0 0 0 75','#ffcf65',6);
      seg(0,-80,0,81,'#6e4230',5);
      const land=dot(0,0,60,bloom(-31,-37,88,'#bddad7','#7bb2cd','#477497'),ink,4);
      mask(land,()=>{
        oval(0,0,28,66,null,'#faf4d6a3',1.5);seg(-60,0,60,0,'#faf4d6a3',1.5);
        p('M-65-7Q-19-40-35-63L-53-45L-14-71L10-57L7-39L-23-27L-7-17L-27 12L-36 3Z M3-14L8-24L25-28L21-57L46-61L71 7L31 3L28 24L14 52L3 18L-13 1Z','#98ae55','#636d3c',2);
        star(-21,-22,9,ivory);
      });
    });
  });
  at(827,428,1,.14,()=>{
    for(const x of [-43,43])wood(x,-386,18,392,7,['#ffc985','#d79a59']);
    for(let j=0;j<8;j++)wood(-37,-342+j*46,88,13,5,['#ffdca0','#de9052']);
  });
  bunting(-18,252,454,9);coffee(193,356,.69);
}
function plane(){
  at(604,201,.89,-.11,()=>{
    p('M-35-31L-129-93L-94-93L40-32 M-152-24L-204-95L-180-90L-102-26Z',night?'#a8c0d0':'#e5f0f5','#365369',3);
    p('M-197-17L-193 2Q-151 28-70 29L164 29Q246 27 211-3Q191-30 154-30L-199-30Z',dye(-32,31,'#fffff0','#fffde4',night?'#7f8db1':'#9ebeca'),'#365369',3);
    p('M-192-9L-236-90L-196-90L-128-26L-66 6L-119 10Z',berry,'#963f38',3);
    star(-190,-58,12,ivory);
    p('M147-23L177-23L200-8H165Z','#264762');
    for(let i=-9;i<10;i++)rect(i*13,-17,7,10,3,'#3d536a');
    rect(-101,1,315,5,2,'#dda343');
    p('M-16 6L-109 91L-63 91L52 4Z',dye(0,90,'#eaf0ee','#8eacbd'),'#426079',3);
    rect(-8,22,75,39,13,berry,ink,3);oval(57,41,11,20,'#667587',ink,2);
    dot(201,5,6,'#ffeda2');
  });
}
function terminal(){
  envelope(['#afd9dd','#9bbbc1','#94adbc'],false,true);
  windowView(0,0,960,377,true,2,false,true);
  // Gate sign, with vector lettering so its shape is independent of the machine font.
  for(const x of [84,253])seg(x,0,x,90,'#315061',9);
  rect(35,49,295,96,12,'#163e55','#5a7885',6);
  rect(53,67,56,57,8,honey);
  at(82,95,.7,-.66,()=>p('M-4-33Q0-41 4-33L6-7L31 8L32 16L6 8L4 23L14 31H-14L-4 23L-6 8L-32 16L-31 8L-6-7Z','#173846'));
  pen('M136 75V118H152C182 118 182 75 152 75ZM193 84L209 75V118M240 85C245 60 286 77 268 96L242 118H276',honey,10);
  for(let i=0;i<6;i++){
    const x=i*169-29;
    seg(x+27,367,x+4,423,'#344957',12);seg(x+83,367,x+110,423,'#344957',12);
    rect(x-11,266,135,86,19,dye(276,346,'#4e879b','#2c566d'),'#243f55',4);
    rect(x-17,346,147,29,11,'#325b6e','#20394d',3);
    rect(x-15,347,143,7,3,'#77a5af');
    seg(x+119,354,x+130,328,'#b3cace',10);seg(x+117,327,x+143,327,'#2a444f',11);
  }
  pot(862,469,1.28);
  at(143,517,1,0,()=>{
    soft(0,-3,126,23);
    dot(49,-12,15,ink);dot(-48,-12,15,ink);
    rect(-26,-237,52,113,7,null,'#294858',9);seg(-24,-236,24,-236,'#213c49',19);
    rect(-75,-182,149,159,16,fade(-75,0,80,0,'#ad3f33','#ee7550','#d54e2f'),ink,5);
    for(let n=0;n<4;n++)rect(-59+n*33,-166,17,120,8,'#651e3028');
    rect(-46,-189,27,168,4,honey,ink,3);rect(21,-189,27,168,4,honey,ink,3);
    at(6,-87,1,.15,()=>frame(0,0,89,47,'#fff6c6',()=>{
      polygon([[-22,14],[-1,-12],[12,4],[18,-1],[33,14]],pine);dot(18,-10,6,berry);
    }));
  });
}
function hearth(){
  at(160,452,1,0,()=>{
    soft(0,0,195,34);
    p('M-96-243L-80-470H80L97-243Z',dye(-451,-200,'#8e4c3e','#ac634e'),ink,3);
    rect(-130,-238,260,224,7,'#a35a41',ink,3);
    for(let j=0;j<7;j++){
      const v=-231+31*j;
      seg(-128,v,128,v,'#e79262',4);
      for(let i=-1;i<2;i++)seg(69*i+29*(j%2),v,69*i+29*(j%2),v+27,'#e79262',3);
    }
    p('M-96-30L-96-124C-96-225 96-225 96-124V-30Z',bloom(1,-50,150,'#ffbd53','#77322a','#382632'),ink,6);
    wood(-149,-256,298,25);
    wood(-144,-36,288,36);
    seg(-67,-56,68,-68,ink,22);seg(-67,-78,66,-48,'#583431',18);
    p('M-58-82Q-72-112-43-141Q-43-103-20-113Q16-132-5-176Q44-153 28-111Q51-103 56-130C105-34-42-17-58-82Z',dye(-160,-45,'#e45129','#ff9447','#fec443'));
    p('M-34-77Q-44-92-24-106Q-28-84-8-87Q3-105 12-132C64-44-19-26-34-77Z','#ffe880');
    dot(0,-112,202,bloom(0,-112,201,'#ffd27860','#ffc35a00'));
    for(let i=0;i<11;i++)dot(100*rnd(i)-54,-150-45*rnd(i+4),rnd(i)*3.6,'#ffcd53');
    pot(-78,-256,.53);
  });
}
function cabin(){
  envelope(['#b06c48','#d6965a','#a15b3c'],true);
  windowView(308,25,419,296,false,3);
  hearth();
  wallFrame(846,142,1.3);
  bunting(-23,246,763,15);
  bench(744,439,248,112);books(777,324,130,.8);
  for(let i=0;i<2;i++){
    at(824+i*53,448+i*17,.89,.01,()=>{
      soft(-10,-1,88,14);
      p('M-31-116L32-121L37-15Q34-1 25-1H-63C-89-1-88-47-38-44L-26-59Z',fade(-46,0,51,0,'#8a4435','#b96639','#85452e'),ink,4);
      rect(-38,-135,76,32,12,ivory,ink,3);rect(-81,-11,120,18,8,'#472f33',ink,3);
      pen('M-28-96L3-70L-27-53M-28-72L2-94M-24-68L1-52','#ffd17c',5);
    });
  }
}
function diner(){
  envelope(['#663832','#9a563d','#803d2f'],true);
  windowView(285,27,383,291,false,3);
  frame(134,170,206,226,'#244737',()=>{
    pen('M-66-45V-80L-54-55L-42-80V-45M-10-80H-29V-45H-10M-28-64H-12M4-45V-80L26-45V-80M42-80V-53Q54-34 66-53V-80','#eeeed3',5);
    pen('M-32 36Q-30-6 10 3Q36 5 37 36M-52 36H51M-37 46H38 M0 2V-10M-5-11H5M-70-29H70M-42 73H43','#e2f1dd',4);
    for(let n=-1;n<2;n++)star(n*32,78,7,honey);
  });
  rect(-18,318,311,97,12,'#ae483b',ink,4);
  for(let j=0;j<6;j++)rect(46*j,325,42,83,12,'#e2684d',ink,2);
  rect(-18,393,334,46,15,'#aa4339',ink,3);
  wood(-12,423,327,52);wood(-14,327,290,22);
  pot(80,323,.54,true);
  for(let j=0;j<2;j++){
    at(374+j*201,-5,1,0,()=>{
      seg(0,0,0,91,ink,6);dot(0,93,22,'#fff7bd');
      p('M-50 94Q-2-6 50 94Z',pine,ink,3);seg(-54,95,54,95,honey,6);
      dot(0,109,116,bloom(0,114,110,'#ffed9130','#ffed9600'));
    });
  }
  rect(691,26,300,102,4,'#5d342e',ink,3);
  for(let i=0;i<9;i++){
    const h=41+22*rnd(i);
    rect(703+i*31,116-h,25,h,7,[pine,'#ee9c59',berry][i%3],ink,2);
    rect(705+i*31,130-h,21,h-25,1,ivory);rect(709+i*31,99-h,13,18,4,'#474735');
  }
  wood(675,118,333,17);wood(632,286,366,189,17);
  for(let i=0;i<6;i++)wood(651+53*i,303,47,155,4,['#b86942','#8d5038']);
  wood(594,271,390,30);coffee(767,270,1.2);
  pot(920,270,.82);star(838,383,35,honey);
}
function aurora(){
  envelope(['#684867','#6e4b4f','#513644'],true);
  windowView(39,-54,879,400,false,3,true);
  curtains(22,-17,1,['#a39abc','#72568d','#614485']);curtains(933,-17,-1,['#a39abc','#72568d','#614485']);
  bed(-63,493,376,true);
  at(785,254,1,0,()=>{
    soft(0,214,210,20);
    for(let i=-1;i<2;i++){
      const x=i*112,y=i?223:198;
      seg(0,0,x,y,ink,15);seg(0,0,x,y,'#d48c48',9);seg(x*.92,y*.92,x,y,ink,16);
    }
    dot(0,3,25,honey,ink,4);
    at(1,-29,1,.39,()=>{
      rect(-134,-29,227,58,12,dye(-29,29,'#eecba4','#ffeed5','#cd9462'),ink,4);
      rect(-144,-37,30,74,6,pine,ink,3);
      rect(-134,-33,12,66,3,'#5aa3a4');
      rect(-26,-34,41,69,8,'#365d69',ink,3);
      rect(92,-18,63,36,6,'#355369',ink,3);rect(146,-23,17,46,6,honey,ink,2);
    });
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const {id} of venues){
    for(const late of id==='aurora'?[false]:[false,true])render(id,'public/camp/rooms/'+id+(late?'-night':'')+'.webp',late);
  }
}
