// Outside the windows. The Bangkok skyline and Alaska valley share a 960 by 640 grid.
import {at,dot,oval,p,pen,seg,rect,polygon,star,bloom,fade,dye,mask,soft,rnd} from './paint.mjs';
const white='#fffbe6';
export function fir(x,y,size,dark,light,winter){
  at(x,y,size/100,0,()=>{
    seg(0,3,0,-72,dark,6);
    for(let n=0;n<4;n++){
      const w=34-n*6,z=-10-n*18;
      polygon([[-w,z],[0,z-43],[w,z],[10,z-4],[3,z],[0,z-3],[-12,z]],dark);
      polygon([[-w,z],[0,z-43],[-3,z-6],[-13,z]],light);
      if(winter)polygon([[-w*.69,z-12],[0,z-43],[w*.62,z-16],[2,z-21],[-4,z-12],[-6,z-17]],'#eaf6ffd1');
    }
  });
}
function building(x,y,w,t,tint,lights){
  rect(x,y,w,405-y,1,tint);
  rect(x+w*.67,y,w*.33,405-y,0,'#15344730');
  if(t%3===0)rect(x+4,y-8,w*.53,9,1,tint);
  if(t%5===0)seg(x+8,y,x+8,y-24,tint,2);
  for(let i=0;i<(w-10)/8;i++)for(let j=0;j<(390-y)/14;j++)
    if(rnd(i+j*6+17*t)>.34)rect(x+5+8*i,y+7+14*j,4,6,0,lights);
}
function city(night){
  for(let n=0;n<2;n++){
    for(let i=0;i<25;i++){
      const x=40*i+rnd(i*n)*15,y=225-96*rnd(i*21+n)*.86+60*n;
      building(x,y,23+40*rnd(i+46),i,
        night?['#456482','#26475d'][n]:['#93b7c5','#5e8fa4'][n],night?'#ffd8909c':'#fff1ca83');
    }
  }
  // Distinct stepped silhouette of Bangkok's towers.
  at(601,300,1,0,()=>{
    p('M-37 19V-99H-30V-139H-12V-187H8V-200H23V-132H35V19Z',night?'#324760':'#628696');
    p('M-37 19V-99H-30V-81H-14V-62H7V-32H29V19ZM-11-183H8V-143H-11Z',night?'#467187':'#9ecbd0');
    for(let i=0;i<19;i++)seg(-7,-164+i*9,19,-164+i*9,night?'#f6cd795c':'#fff6d494',2);
  });
  const base=night?'#173d42':'#377968';
  for(let i=0;i<90;i++){
    const x=13*i-23,y=335-rnd(43+i)*40;
    dot(x,y,29+rnd(i)*24,i%3?base:night?'#34635f':'#78a166');
    dot(x-14,y-19,12,night?'#adc5a71f':'#d2c57060');
  }
  at(395,275,.88,0,()=>{
    rect(-56,-13,112,54,0,night?'#ce8868':'#fce9ad');
    for(let i=0;i<3;i++){
      const y=-12-i*20,w=76-16*i;
      polygon([[-w,y-14],[-w+7,y-7],[0,y-32],[w-6,y-6],[w,y-13],[w-3,y+4],[-w+3,y+4]],'#b44932','#ecb759',3);
    }
    p('M-6-76L0-127L7-76Z','#efb949');
    for(let i=-2;i<3;i++)rect(i*22-4,-4,9,29,4,'#8c503d');
  });
  seg(0,361,960,361,night?'#152d3d':'#477173',18);
}
function mountain(x,y,size,tone,shade,ice,blue){
  at(x,y,size,0,()=>{
    p('M-330 211L-255 142L-207 136L-164 78L-133 85L-93 48L-74 59L-49 33L-34 35L-9 6L0 0L19 10L37 35L50 30L77 64L110 78L129 69L151 76L202 129L251 151L330 220Z',tone);
    p('M-330 211L-164 78L-146 106L-173 179L-87 117L-14 34L0 0L15 97L83 181L46 121L68 116L97 141L129 69L175 129L228 150L267 200Z',shade);
    p('M-222 145L-164 78L-133 85L-93 48L-74 59L-49 33L-34 35L-9 6L0 0L19 10L37 35L50 30L77 64L110 78L129 69L151 76L202 129L147 98L136 103L130 89L120 100L110 94L137 141L52 85L46 69L23 55L25 77L12 72L14 104L-6 76L-13 41L-25 74L-38 74L-87 128L-73 88L-82 75L-118 101L-111 82L-137 101L-150 91L-152 100L-175 94Z',ice);
    p('M0 0L19 10L37 35L50 30L77 64L110 78L136 89L107 88L75 78L74 89L50 52L34 49L6 18L25 60L1 44L14 104L-5 76L-2 44L-10 32Z M-117 87L-93 48L-74 59L-87 61L-140 99Z',blue);
  });
}
function valley(night,polar){
  const snow=night?'#cae6f3':'#fffbee',ice=night?'#6f9bbc':'#a1c8df';
  mountain(257,167,1.09,night?'#445977':'#739aaa',night?'#36516e':'#83a8bd',snow,ice);
  mountain(777,202,.8,night?'#31546c':'#7197a2',night?'#36516e':'#547f94',snow,ice);
  mountain(513,106,1.15,night?'#466b8b':'#4d7c97',night?'#315373':'#729eb6',snow,ice);
  p('M0 241Q163 217 415 303Q526 288 716 267Q844 236 960 255V435H0Z',night?'#193d54':'#52807a');
  p('M0 264Q203 297 472 309Q752 304 960 270V450H0Z',night?'#386382':'#66aebb');
  for(let n=0;n<2;n++){
    for(let i=0;i<43;i++){
      const x=25*i-30,y=312+n*36-42*Math.cos(x/160);
      fir(x,y,25+36*rnd(i+n*60)-12*n,night?'#173e4a':'#245d5c',night?'#2d5665':'#327773',polar&&n>0);
    }
  }
  for(let i=0;i<32;i++){
    const x=378+rnd(i)*230,y=320+rnd(86+i)*24;
    seg(x,y,x+7+rnd(i)*20,y,night?'#7ba7c5':'#d4eeeb',2);
  }
  for(const [x,s] of [[24,201],[117,143],[196,240],[265,129],[370,72],[744,190],[820,256],[950,170]])
    fir(x,388,s,night?'#143547':'#244b48',night?'#1a5360':'#306256',true);
}
export function lights(){
  for(let n=0;n<2;n++){
    for(let i=-3;i<325;i++){
      const x=i*3,h=95+135*rnd(n+24)+30*Math.sin(i/33),y=61+n*36+47*Math.sin(i/34+1.55*n)+14*Math.cos(i/21)+7*Math.sin(i/12);
      const base=n?'#66ffbd':'#d8a4ff';
      pen('M'+x+' '+y+'q-26 -60 -43 -'+h,dye(y-h*.89,y,base+'00',base+'36',base+(i%5?'a2':'b8'),base+'29'),3.6);
    }
  }
}
export function outside(cityView,night,polar=false,runway=false){
  rect(-2,-1,965,500,0,night?dye(-10,314,'#13254a','#235584','#7286a6'):dye(0,289,'#67bacc','#c7e8e2','#ffe0a3'));
  if(night){
    for(let i=0;i<156;i++){
      const x=930*rnd(i+77),y=290*rnd(i+5);
      if(i%12===0)star(x,y,2+rnd(i)*5,'#fff4ae');
      else dot(x,y,.3+rnd(i+93)*1.4,'#ffefd8e6');
    }
    if(polar)lights();
    else{
      dot(397,93,77,bloom(397,93,77,'#fffbd276','#fffbd200'));
      p('M393 67A28 28 0 1 0 419 107Q386 112 393 67',white);
    }
  }else{
    dot(368,98,104,bloom(368,98,104,'#fffacae0','#fffaca00'));dot(368,98,30,'#fffce2');
    for(let i=0;i<7;i++){
      const x=50+150*i,y=55+127*rnd(i);
      at(x,y,.55+rnd(74-i)*.34,0,()=>p('M-81 0Q-76-15-57-14Q-55-39-28-33Q-12-70 22-37Q57-44 63-19Q93-17 98 1Z','#fff7e5ca'));
    }
  }
  if(cityView)city(night);else valley(night,polar);
  if(runway){
    rect(0,293,960,89,0,night?'#30485e':'#92a6a8');
    rect(0,307,960,17,0,night?'#132e47':'#657e83');
    for(let i=0;i<25;i++){
      dot(i*39,307,2.6,'#fff196');seg(38*i,317,38*i+17,317,'#fff1db',2);
    }
    for(let n=0;n<6;n++)rect(n*186-41,356,112,4,1,'#edd997');
  }
}
