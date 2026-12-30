// Original animated shorts. Drawn directly on canvas at 12 drawings a second, mastered at 24 fps.
// All distances use the 960 × 540 design grid. Actors have separate joints, gaze and expressions.
import {createCanvas,Path2D} from '@napi-rs/canvas';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {writeFileSync} from 'node:fs';
const W=960,H=540,ink='#482d30',hair='#5e352b',white='#fff9e7',mint='#7fc8b6',night='#203751',gold='#f8bc48',red='#db553b';
let g,time,beat,phase;
const {sin,cos,PI}=Math;
const grad=(a,b,c,d,...cols)=>{
  const fill=g.createLinearGradient(a,b,c,d);
  cols.forEach((v,i)=>fill.addColorStop(i/(cols.length-1),v));
  return fill;
};
const ramp=(a,b,...colors)=>grad(0,a,0,b,...colors);
const hash=x=>Math.abs(sin(37+x*8.1337)*4563.877)%1;
const sat=x=>Math.min(1,Math.max(0,x));
const ease=x=>sat(x)**2*(3-2*sat(x));
const part=(x,y,zoom,angle,render,flip=1)=>{
  g.save();g.translate(x,y);g.rotate(angle);g.scale(zoom*flip,zoom);render();g.restore();
};
function draw(p,fill,stroke,size){
  if(fill){g.fillStyle=fill;g.fill(p)}
  if(stroke){g.lineWidth=size??4;g.strokeStyle=stroke;g.stroke(p)}
}
const path=(d,...a)=>draw(new Path2D(d),...a);
const line=(d,s=ink,n=4)=>path(d,null,s,n);
function ellipse(x,y,w,h,...a){
  const shape=new Path2D();
  shape.ellipse(x,y,w,h,0,0,PI*2);draw(shape,...a);
}
function box(x,y,w,h,r,...a){
  const shape=new Path2D();
  shape.roundRect(x,y,w,h,r);draw(shape,...a);
}
function haze(x,y,r,color='#ffefc8'){
  const fill=g.createRadialGradient(x,y,0,x,y,r);fill.addColorStop(0,color);fill.addColorStop(1,'transparent');
  ellipse(x,y,r,r,fill);
}
function star(x,y,r,c=white){
  part(x,y,r,0,()=>path('M0 -1 Q0 0 .65 0 Q0 0 0 1 Q0 0 -.65 0 Q0 0 0 -1',c));
}
function petal(x,y,s){
  part(x,y,s,0,()=>{
    for(let n=0;n<6;n++)part(0,0,1,n*PI/3,()=>ellipse(0,-13,8.2,13,'#fff8dd',hair,2.1));
    ellipse(0,0,9,9,gold,hair,2.4);
  });
}
function pig(x,y,z,punch=false,style={}){
  const {mood='smile',angle=0,color=punch?'#dc6946':'#377e76',point=false,look=0,arm=0,cap=false}=style;
  const blink=(time+(punch?.33:1.67))%3.82<.133;
  const bob=sin(time*2.46+(punch?1:0));
  const pink='#ffb5a9';
  part(x,y,z,0,()=>{
    ellipse(1,187,101,16,'#41202c32');
    if(punch){
      path('M-97 -26 Q-113 48 -130 79 Q-138 114 -106 112 Q-92 129 -51 126 L63 128 Q136 129 125 72 L98 -23Z',hair,ink,5);
      line('M-110 59 Q-127 111 -94 106 M92 100 Q99 113 110 91','#9c5d43',5);
    }
    for(const side of [-1,1])part(0,0,1,0,()=>{
      box(14,134,45,48,17,pink,ink,5);
      box(16,165,54,23,9,ink,ink,4);
    },side);
    path('M-45 56 Q-83 80 -79 141 Q-75 167 0 163 Q77 167 79 141 Q83 76 39 54Z',color,ink,5);
    path('M-76 132 Q-17 151 76 134 L76 151 Q4 180 -76 150Z','#43263737');
    line('M-56 135 Q0 151 56 135','#fff4cc66',4);
    for(const side of [-1,1]){
      const lift=(point&&side===1?1.42:arm)+.04*bob;
      part(side*58,82,1,-side*lift,()=>{
        part(0,0,1,0,()=>{
          path('M-17 -10 Q17 -25 37 32 Q45 59 20 62 Q6 66 -11 36',color,ink,5);
          line('M6 40 L33 27','#fff4cc88',5);
          ellipse(30,57,18,19,'#704034',ink,5);
          line('M32 73 L28 64',ink,3);
        },side);
      });
    }
    part(0,bob*2,1,angle+.015*bob,()=>{
      const fur=ramp(-99,78,'#ffe0c8','#ffb9af','#ffac9f');
      for(const side of [-1,1]){
        part(0,0,1,.008*bob,()=>{
          path('M50 -84 Q79 -126 107 -105 L142 -83 Q150 -76 122 -35 Q111 -19 95 -42 L65 -37Z',fur,ink,5);
          path('M80 -80 Q102 -103 126 -77 L106 -41Z','#e58376');
          line('M84 -88 Q101 -95 116 -76','#ffddbd',4);
        },side);
      }
      path('M-93 -46 Q-76 -101 0 -103 Q82 -104 98 -39 Q134 26 85 61 Q58 85 0 83 Q-76 87 -102 44 Q-125 13 -93 -46Z',fur,ink,5.2);
      path('M-103 6 Q-92 66 0 70 Q79 70 104 12 Q100 83 0 80 Q-98 77 -103 6Z','#e072653d');
      if(punch){
        path('M-101 -2 Q-133 -110 -19 -108 Q93 -121 101 -32 L101 2 Q78 -22 72 -61 L62 -37 L30 -38 L20 -68 L16 -36 L-19 -37 L-25 -72 L-35 -35 L-69 -36 L-74 -56Z',hair,ink,4);
        line('M-81 -61 Q-69 -87 -37 -91 M-5 -94 Q36 -96 60 -75','#a96849',6);
        petal(72,-75,1.15);
      }else{
        path('M-95 -32 Q-104 -68 -80 -81 Q-112 -76 -112 -98 Q-89 -90 -65 -109 Q-16 -139 8 -118 Q76 -131 93 -72 L92 -40 L62 -59 Q50 -76 41 -85 Q39 -63 53 -54 Q22 -58 17 -84 Q3 -52 -32 -46 Q-15 -58 -17 -80 Q-38 -45 -95 -32Z',hair,ink,5);
        line('M-65 -78 Q-39 -108 -18 -101 M2 -112 Q24 -107 29 -89 M45 -104 L56 -98','#a96849',6);
      }
      if(cap){
        path('M-96 -57 Q-109 -157 0 -146 Q99 -156 98 -63Z',night,ink,5);
        path('M-104 -82 Q0 -101 105 -82 Q103 -57 57 -56 L-95 -55Z',night,ink,4);
        star(0,-115,21,gold);
      }
      for(const side of [-1,1]){
        part(0,0,1,0,()=>{
          ellipse(74,24,25,14,'#f277759e');
          line('M65 25 l5 -7 M75 27 l5 -7 M85 26 l4 -6','#cf5e5c',2);
          if(punch)ellipse(48,-6,39,32,'#ffedd328',ink,5.5);
          else box(10,-33,81,52,10,'#ffedd328',ink,5.5);
          line('M89 -13 L104 -16 M33 -25 L60 -25','#fff9da69',2.8);
          if(blink||mood==='happy'||mood==='sleep'){
            line(mood==='sleep'?'M35 -4 Q48 9 61 -4':'M36 -3 Q48 -20 60 -3',ink,5);
          }else{
            ellipse(48+side*look,-5,10,14,ink);
            ellipse(45+side*look,-12,3.6,4,white);
          }
          if(mood==='hmm')line('M33 -47 Q39 -39 56 -39',ink,4);
        },side);
      }
      line('M-9 -15 Q0 -21 10 -15',ink,4.5);
      ellipse(0,13,33,22,'#ff9887',ink,4);
      for(const side of [-1,1])ellipse(12*side,12,4.6,8,'#9d4339');
      line('M-15 -1 Q-5 -5 2 -4','#ffd4c2',3.5);
      if(cap)path('M0 47 C-16 32 -23 55 -47 44 Q-42 73 0 58 Q42 73 47 44 C22 54 16 32 0 47Z','#a87c62',ink,3);
      else if(mood==='wow')ellipse(0,51,8,10,ink);
      else if(mood==='hmm')line('M-12 52 Q0 43 12 52',ink,4);
      else if(mood==='happy'){
        path('M-19 43 Q0 46 18 43 Q12 68 -3 65 Q-16 61 -19 43',ink);
        ellipse(1,58,9,5,'#ef7d78');
      }else line('M-13 46 Q0 61 13 46',ink,4);
    });
  },style.flip?-1:1);
}
function fir(x,y,h,color){
  part(x,y,h/100,0,()=>{
    path('M-2 1 L-2 -12 L-27 -6 L-9 -42 L-21 -33 L-8 -62 L-14 -59 L0 -98 L14 -58 L9 -63 L21 -29 L12 -34 L29 -8 L2 -15 L2 0Z',color);
  });
}
function hills(snow=false,dusk=false){
  box(0,0,W,H,0,ramp(0,340,...(dusk?['#395a89','#fb9184','#ffe0ae']:['#68b6d7','#b9dee2','#ffedc1'])));
  ellipse(738,117,55,55,dusk?'#ffd482':'#fff2c6');
  haze(728,114,148,'#ffebafad');
  for(const [x,y,z]of [[50,85,1],[814,180,.8],[400,40,.68]]){
    part(x+time*1.5,y,z,0,()=>path('M0 14 Q11 -3 36 6 Q54 -19 81 -2 Q100 -17 121 9 L158 14Z','#fff4daac'));
  }
  for(const [x,y,z] of [[185,267,1.1],[410,302,.9],[730,290,1.42],[916,299,.74]]){
    part(x,y,z,0,()=>{
      path('M-256 43 L-139 -36 L-108 -41 L-7 -140 L18 -131 L64 -79 L103 -63 L143 -27 L234 21 L240 101 L-255 101Z',dusk?'#806e9a':'#6e9aba');
      path('M-142 -34 L-111 -44 L-7 -140 L18 -131 L64 -79 L103 -63 L132 -38 L53 -70 L54 -47 L6 -104 L-18 -62 L-12 -95 L-65 -43 L-58 -68Z',dusk?'#ffe1ce':'#fff6e5');
      path('M-8 -124 L6 -107 L-16 -56 L-21 -78 L-72 -15 L-49 -51 L-131 7Z','#c8e6eb99');
    });
  }
  for(let i=-2;i<64;i++)fir(i*17,363,32+hash(i)*96,dusk?'#485472':'#477784');
  path('M0 352 Q260 300 960 361 V540H0Z',snow?'#dbecef':dusk?'#618182':'#6a9e80');
  path('M0 421 Q270 343 958 399 L968 550 H0Z',snow?'#fffaea':dusk?'#475e61':'#accb84');
  for(const [x,s]of [[18,265],[90,167],[924,243],[878,177]])fir(x,412,s,dusk?'#253d55':'#266360');
}
function windowView(x,y,w,h,snow=false,dusk=false){
  g.save();
  const r=new Path2D();r.roundRect(x,y,w,h,12);g.clip(r);
  g.translate(x,y);g.scale(w/W,h/H);hills(snow,dusk);
  g.restore();
  box(x,y,w,h,12,null,'#562f2b',12);
  for(let i=1;i<3;i++)box(x+w*i/3-4,y,9,h,0,'#7c4d39');
  box(x,y+h*.38,w,7,0,'#7c4d39');
  box(x-21,y+h-5,w+42,20,8,'#ba784c',ink,3);
}
function interior(kind='home'){
  const cafe=kind==='cafe',campus=kind==='class';
  box(0,0,W,H,0,ramp(0,520,...(campus?['#a6cab5','#7f9993']:cafe?['#93492e','#efab62']:['#e4b175','#f7dca4'])));
  for(let i=0;i<22;i++)box(i*49,0,3,532,0,'#68352a12');
  if(!campus)windowView(cafe?28:424,-34,510,370,cafe,kind==='night');
  box(0,410,960,145,0,ramp(410,535,'#704338','#ab6747'));
  for(let i=0;i<13;i++)line('M'+(i*80)+' 410 l'+(i-6)*9+' 130','#6f3a2f',2);
  box(0,382,960,28,2,'#9f583e',ink,3);
  if(!campus)part(cafe?762:205,75,1,0,()=>{
    line('M0 -90 L0 0',ink,6);
    haze(0,38,196,'#fff49fd9');
    ellipse(0,31,27,24,'#ffedad');
    path('M-76 26 Q-62 -35 0 -37 Q63 -35 76 26Z',cafe?gold:'#3a776d',ink,5);
    line('M-56 14 Q-50 -5 -31 -16','#ffffff61',5);
  });
}
function table(y=400){
  box(-10,y,980,570-y,8,ramp(y,540,'#eaa264','#bf7049'),ink,5);
  for(let i=0;i<25;i++){
    const x=hash(i)*930,h=y+hash(0.4+i)*(540-y);
    line('M'+x+' '+h+' q22 2 57 0','#6f3a2f35',2);
  }
}

function train(x,y,z,flip=1){
  part(x,y,z,0,()=>{
    for(let n=0;n<4;n++)part(-408*n,0,1,0,()=>{
      for(const i of [-310,-251,-112,-50]){
        ellipse(i,0,25,25,ink);
        ellipse(i,0,14,14,'#796165');
      }
      box(-390,-134,384,127,12,gold,ink,4);
      box(-389,-131,383,21,6,night);
      box(-388,-54,383,28,2,night);
      const nWindows=n===0?4:6;
      for(let i=0;i<nWindows;i++)box(-365+58*i,-98,47,39,7,ramp(-92,-60,'#19364e','#527993'),ink,3);
      if(n===0){
        path('M-119 -61 V-155 H-22 L15 -96 Q58 -87 46 -15 H-111Z',gold,ink,4);
        path('M-98 -139 H-69 V-92 H-98Z M-53 -139 H-29 L-11 -92 H-53Z',night);
        box(-127,-168,113,17,5,night,ink,4);
        box(-114,-54,162,19,2,night);
        ellipse(40,-79,11,11,white,ink,2);
        haze(54,-79,40,'#ffebaaa8');
        box(-87,-19,143,19,5,'#a33b2f',ink,3);
      }
      line('M-383 -112 H-123','#fff4bd',5);
    });
  },flip);
}
function travel(){
  hills(false,beat===3);
  const loc=[[-120+phase*1900,339,1.28],[928,331,1.25],[714,328,1.09],[1250-phase*710,320,.88,-1]][beat];
  box(0,316,960,42,0,'#65515b');
  box(0,344,960,8,0,'#c2ae92');
  train(...loc);
  for(const x of [56,912]){
    box(x-11,-8,24,440,0,'#735241',ink,3);
    line('M'+x+' 130 l'+(x>200?-97:97)+' -98','#735241',12);
  }
  box(-15,-6,990,49,4,'#743d34',ink,5);
  box(-15,35,990,10,1,'#d99057');
  table(366);box(-1,374,962,10,0,'#ffe68b');
  if(beat===0){
    const x=82+619*phase;
    pig(x,339-12*Math.abs(sin(time*9)),.91,false,{point:true,mood:'wow',look:3,angle:.1});
    part(x-94,406,.85,-.23,()=>{
      box(41,-41,26,61,8,null,ink,7);
      box(-36,-2,120,86,13,'#c74938',ink,5);
      box(-7,0,11,78,2,'#f89c50');box(50,0,11,78,2,'#f89c50');
      ellipse(-13,88,10,9,ink);ellipse(57,88,10,9,ink);
    });
  }else if(beat===1){
    pig(279,277,1.5,false,{look:5,mood:'hmm'});
    pig(681,242,1.42,true,{flip:true,point:true,look:5});
  }else if(beat===2){
    pig(239,276,1.26,false,{look:4,mood:'wow',angle:-.07});
    pig(629,264,1.31,false,{color:night,cap:true,point:true,look:4});
  }else{
    pig(149,343,.96,false,{point:true,mood:'happy'});
    pig(395,368,.82,true,{angle:-.08,look:5});
  }
}
function phone(x,y,z,off=false){
  part(x,y,z,0,()=>{
    ellipse(0,51,120,16,'#3f27374f');
    path('M-104 28 L-73 -43 Q0 -68 73 -43 L104 28 Q114 54 88 54 H-86 Q-114 53 -104 28Z',red,ink,6);
    ellipse(0,0,51,37,'#f6d698',ink,4);
    for(let i=0;i<10;i++)ellipse(cos(i*.58)*38,sin(i*.58)*25,6,5,ink);
    ellipse(0,0,13,10,white,ink,3);
    if(!off||beat<2){
      const ring=beat===0?sin(time*26)*.07:0;
      part(0,-57,1,ring,()=>{
        path('M-115 1 Q-90 -65 81 -36 Q112 -32 119 -5 L118 16 L67 16 L62 -3 Q0 -15 -62 -3 L-68 16 H-117Z','#ba4036',ink,6);
        line('M-66 -24 Q-18 -41 54 -28','#ff9771',6);
      });
      if(beat===0&&sin(time*11)>0)line('M117 -91 l21 -22 M136 -72 l33 -9 M-122 -84 l-34 -21 M-147 -56 l-25 -7','#ffed9c',10);
    }
  });
}
function note(x,y,z,angle=0){
  part(x,y,z,angle,()=>{
    box(-91,-84,182,182,7,'#76432d29');box(-97,-99,183,180,6,'#ffed9d',ink,4);
    if(beat===0){for(let i=0;i<6;i++)box(-77,-68+i*23,85+hash(i)*42,7,3,'#746260')}
    else{
      line('M-40 -41 C-36 -88 36 -87 37 -39 Q37 -19 13 -7 Q0 -1 0 16',night,13);
      ellipse(0,48,9,10,night);
    }
  });
}
function pause(){
  interior('home');
  if(beat===1)pig(685,226,1.31,true,{angle:.08,flip:true,look:5});
  else pig(666,225,1.41,false,{angle:beat===0?-.06:.08,mood:['hmm','smile','wow','happy'][beat]});
  table(377);
  if(beat>1){
    line('M151 414 Q63 539 376 484 Q558 454 523 345 Q523 275 501 260',ink,6);
    part(505,237,1,1.35,()=>{
      path('M-112 12 Q-93 -56 78 -41 Q115 -35 112 14 H63 L56 -3 Q-8 -15 -51 -3 L-61 12Z',red,ink,6);
    });
    ellipse(529,258,28,29,'#754631',ink,6);
  }
  phone(223,373,beat===0?1.43:1.12,true);
  note(beat===1?416:749,beat===1?291:456,beat===1?1.62:.72,beat===1?-.14:.08);
  if(beat===3){
    const t=ease(phase*3-1.5);
    part(604,334+t*152,1,1.24-.89*t,()=>{
      box(-89,-8,184,15,6,gold,ink,3);
      path('M-90 -8 L-108 0 L-90 7Z',white,ink,3);
      box(72,-8,23,16,5,red,ink,2);
    });
  }
}
function coin(x,y,s){
  part(x,y,s,0,()=>{
    ellipse(0,0,16,14,'#f7bb3b','#9a5730',2.8);ellipse(0,0,11,10,null,'#ffe38b',2);
    star(0,0,8,'#c37125');
  });
}
function jar(x,n,amount,pile){
  const t=beat===3&&n===2?ease(phase*4):1;
  const label=['#c9da99','#92c9d2','#f7af87'][n];
  part(x,409+295*(1-t),1.02,0,()=>{
    ellipse(0,66,105,25,'#49202b38');
    box(-91,-112,182,175,30,'#f6fcdd95',ink,5);
    for(let i=0;i<amount;i++){
      const dest=40-Math.floor(i/4)*29;
      const h=pile?ease((phase-.05*i-.2*n)*5):1;
      if(h>0)coin((i%4-1.5)*33,dest-(1-h)*368,1.02);
    }
    line('M-66 -85 Q-75 -84 -75 -61 V-33 M70 -62 V-20',white,6);
    box(-77,-132,154,31,11,label,ink,5);
    for(let k=-63;k<=63;k+=12)line('M'+k+' -124 v15',ink+'40',3);
    box(-51,-91,102,81,10,'#fff6da',ink,3);
    if(n===0){
      ellipse(-7,-52,17,20,red,ink,2);ellipse(8,-52,17,20,red,ink,2);
      line('M0 -65 Q-3 -80 5 -81',ink,3);
      path('M-1 -74 Q-17 -90 -21 -76 Q-20 -66 -1 -74','#538450',ink,1.5);
    }else if(n===1){
      path('M-41 -30 L-16 -72 L0 -50 L14 -79 L43 -30Z','#4595ac',ink,3);
      path('M5 -63 L14 -76 L21 -62 L14 -65 L8 -61',white);
    }else{
      box(-24,-83,48,65,5,'#96bdca',ink,2);
      ellipse(0,-43,17,17,white,ink,3);ellipse(0,-43,13,10,'#86cddd');
      line('M-16 -74 H-4 M11 -74 H15',ink,4);
    }
  });
}
function jars(){
  interior(beat===0?'night':'home');
  pig(239,160,1.1,false,{mood:beat===1?'hmm':beat===3?'happy':'smile',look:3});
  pig(672,181,1.04,true,{mood:beat===2?'wow':'smile',look:-4,angle:-.09});
  table(300);
  jar(267,0,6,beat===0);jar(502,1,beat===0?4:3,beat===0);
  if(beat===3)jar(740,2,phase>.57?1:0,false);
  if(beat===2){
    coin(630+73*ease(phase*3),331+16*sin(phase*7),2.1);
    for(let n=0;n<4;n++)star(704+57*cos(n*1.57+time),342+54*sin(n*1.57+time),7);
  }
}

const canvas=createCanvas(W,H);
const actors={platform:travel,pause,jars,draft:lecture,tracks:footprints,house,midnight:cabin,postcard};
const paper=createCanvas(W,H),pg=paper.getContext('2d');
const grain=pg.createImageData(W,H);
for(let i=0;i<W*H;i++){
  const tone=hash(i)>.5?255:0;
  grain.data.set([tone,tone,tone,Math.floor(hash(i+.6)*13)],4*i);
}
pg.putImageData(grain,0,0);
function frame(drawScene,scene,t,sec){
  time=sec;beat=scene;phase=t;
  g=canvas.getContext('2d');
  g.save();g.lineCap='round';g.lineJoin='round';
  drawScene();
  const shade=g.createRadialGradient(480,266,260,480,270,578);
  shade.addColorStop(0,'#43254a00');shade.addColorStop(1,'#3216303f');
  box(0,0,960,540,0,shade);
  g.drawImage(paper,0,0);
  g.restore();return canvas;
}
export function contact(out,ids=Object.keys(actors)){
  const c=createCanvas(4*384,ids.length*216),ctx=c.getContext('2d');
  ctx.imageSmoothingQuality='high';
  for(const [row,id] of ids.entries())for(let i=0;i<4;i++){
    ctx.drawImage(frame(actors[id],i,.64,i*7+.46),i*384,row*216,384,216);
  }
  writeFileSync(out,c.toBuffer('image/jpeg',92));
}
export async function animate(id,dest,breaks,poster,sound){
  const render=actors[id];
  if(!render)throw Error('Missing scene '+id);
  const ff=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-video_size',W+'x'+H,
    '-r','24','-i','pipe:0','-f','s16le','-ar','24000','-ac','1','-i',sound,
    '-map','0:v','-map','1:a','-c:v','libx264','-threads','3','-crf','21','-preset','fast','-g','72',
    '-force_key_frames',breaks.slice(0,4).map(n=>n/24).join(','),'-pix_fmt','yuv420p','-c:a','aac',
    '-ar','48000','-b:a','96k','-movflags','+faststart',dest+'.mp4'],{stdio:['pipe','ignore','inherit']});
  const result=once(ff,'close');
  for(let i=0;i<4;i++){
    if(i===poster)writeFileSync(dest+'.webp',frame(render,i,.68,breaks[i]/24+.51).toBuffer('image/webp',90));
    for(let k=breaks[i];k<breaks[i+1];k+=2){
      const image=frame(render,i,(k-breaks[i])/(breaks[i+1]-breaks[i]),k/24);
      const data=Buffer.from(image.data());
      if(!ff.stdin.write(data))await once(ff.stdin,'drain');
      if(k+1<breaks[i+1]&&!ff.stdin.write(data))await once(ff.stdin,'drain');
    }
  }
  ff.stdin.end();
  if((await result)[0])throw Error('Encoding failed '+id);
}

function lecture(){
  interior('class');
  box(72,8,816,372,6,'#513b36');
  box(87,14,786,336,8,white);
  box(56,-3,847,30,5,night,ink,6);
  if(beat<2){
    const ox=beat===0?330:482;
    for(let i=0;i<12;i++){
      const x=ox-30,y=i*21+63;
      ellipse(x-18,y,5,5,red);
      box(x,y-3,191+hash(i)*146,6,3,'#5e7987');
    }
    if(beat===1){
      pig(247,301,1.58,true,{angle:.12,mood:'hmm',look:5});
      note(738,329,.73,.12);
    }else{
      pig(198,337,1.02,false,{point:true,mood:'smile',angle:-.02});
      pig(827,420,1.36,true,{angle:-.14,mood:'hmm',look:-4});
    }
  }else{
    windowView(286,57,443,250,true,true);
    pig(164,290,1.21,false,{mood:beat===2?'wow':'happy',point:true,angle:.06});
    if(beat===2){
      table(397);
      part(544,469,1,-.11,()=>{
        box(-200,-76,390,160,10,'#47639b',ink,5);
        for(const r of [-1,1]){
          box(r<0?-184:0,-88,180,167,12,white,ink,3);
          for(let i=0;i<8;i++)box((r<0?-167:16),-62+i*15,79+hash(i+1)*54,5,2,'#7d8d92');
        }
        line('M43 -47 L177 19',red,13);
      });
    }else pig(815,335,.99,true,{look:-5,angle:-.1});
  }
}
function bird(x,y,z){
  part(x,y,z,0,()=>{
    line('M-12 -20 V0 l-11 5 M14 -20 V0 l12 4',ink,4);
    path('M-39 -24 L-92 -69 L-74 -36 L-81 -32 L-28 -22Z','#44657e',ink,4);
    ellipse(0,-44,49,37,'#e19558',ink,4);
    ellipse(26,-75,29,28,'#416883',ink,4);
    path('M52 -80 L71 -72 L52 -67Z',gold,ink,3);
    ellipse(30,-81,5,6,ink);
    part(-10,-54,1,.12*sin(time*4),()=>{
      path('M22 -3 Q-8 -34 -57 0 Q-9 31 22 -3Z','#618ca2',ink,4);
      line('M-31 -5 H4 M-37 2 l24 5',white,2);
    });
  });
}
function footprints(){
  hills(true);
  if(beat===1){
    pig(268,237,1.3,false,{look:5,mood:'smile',point:true});
    pig(680,245,1.29,true,{mood:'hmm',angle:.08,look:-3});
  }
  let hops=beat===3?Math.floor(phase*6):0;
  const bx=beat===3?225+hops*115:225,by=beat===2?120+338*ease(phase*3-1.14):457-55*Math.abs(sin(phase*6*PI));
  if(beat===0){
    pig(181,274,1.2,false,{angle:.11,look:6,mood:'wow'});
    pig(784,277,1.1,true,{flip:true,point:true,look:5});
  }
  path('M-24 447 Q115 386 245 431 Q421 452 556 412 Q762 363 992 425 L992 545 H-24Z',white);
  const count=beat===0?Math.floor(phase*10)+1:beat===3?hops+2:5;
  for(let i=0;i<Math.min(count,7);i++){
    const x=81+i*115;
    for(const s of [-1,1]){
      part(x,465+13*s-8*cos(i),.7,-.2+.1*s,()=>{
        line('M-13 0 H4 L17 0 M4 0 L13 -12 M4 0 L11 12','#8aa5ae',5);
      });
    }
  }
  if(beat===2){
    part(658,239,2.85,-.35,()=>{
      ellipse(0,0,66,66,'#f2f3eb',ink,3);
      line('M37 53 L82 121',ink,16);line('M37 53 L82 121',red,10);
      line('M0 33 V-7 L0 -42 M0 -7 L-29 -32 M0 -7 L30 -32','#83a1af',8);
    });
    bird(192,by,1.3);
  }else if(beat===3){
    pig(734,206,1.24,true,{angle:-.1,mood:'happy'});
    bird(bx,by,1.32);
  }
  for(let i=0;i<49;i++)ellipse(hash(i+.36)*960+sin(i+time)*11,(hash(i)*528+time*(25+hash(i)*13))%530,2.4,2.6,'#ffffffce');
}
function pie(x,y,scale){
  part(x,y,scale,0,()=>{
    ellipse(0,43,135,22,'#60382459');
    ellipse(0,22,132,39,white,ink,4);ellipse(0,21,105,27,null,'#5495ab',4);
    path('M-81 -31 L66 -39 L69 12 L-74 28 Z','#ad562c',ink,5);
    path('M-77 -19 L69 -24 L69 4 L-75 20Z','#793045',ink,3);
    for(let i=0;i<6;i++)ellipse(i*23-61,-1-2*i,10,10,'#b33b49',ink,2.2);
    path('M-83 -36 L33 -69 Q65 -74 81 -29 L-78 -15Z','#f9bb58',ink,5);
    ellipse(18,-56,33,12,white,ink,3);
    ellipse(20,-69,24,11,white,ink,3);
    ellipse(21,-84,12,12,'#ef4b44',ink,3);
    line('M21 -95 Q18 -110 33 -115',ink,3);
  });
}
function house(){
  interior('cafe');
  if(beat===1||beat===2)part(245,249,1.2,0,()=>{
    box(-87,-44,174,97,3,'#5594b8',night,4);
    box(-18,-21,34,74,2,'#fcecbe',ink,3);
    path('M-111 -41 L0 -117 L108 -41Z','#325879',night,4);
    for(const s of [-1,1])box(s*53-14,-23,28,37,2,'#ffe4a3',night,3);
  });
  if(beat===1){
    pig(698,225,1.47,false,{angle:-.08,mood:'hmm',look:-4,point:true,flip:true});
  }else{
    pig(beat===2?712:250,239,1.2,false,{look:4,angle:.085,mood:beat===3?'happy':'wow'});
    if(beat!==2)pig(712,225,1.22,true,{mood:beat===3?'happy':'smile',look:-4});
    if(beat===2)pig(420,231,1.12,true,{mood:'happy'});
  }
  table(370);
  for(let i=0;i<2;i++)pie(253+436*i,438+(beat===0?193*(1-ease(phase*4-i)):0),1.06);
  if(beat===2){
    const drop=ease(phase*6-2.7);
    part(277,345+127*drop,1,2.3*drop,()=>{
      line('M0 48 V-38 M-13 -65 V-40 Q-6 -27 12 -40 V-65 M0 -39 V-64',night,6);
    });
  }
  if(beat===3)for(let i=0;i<3;i++)coin(480+16*i,425+15*cos(i),.88);
}

function sandwich(x,y,z=1){
  part(x,y,z,0,()=>{
    path('M-83 2 L17 -42 L75 9 L74 41 L-79 40Z','#c76536',ink,4);
    line('M-77 17 L-54 25 L-26 18 L9 25 L33 18 L78 24','#577f4f',11);
    line('M-77 11 L71 12','#ec6a4a',9);
    path('M-87 0 L17 -49 L81 3Z','#ffdb8a',ink,4);
    for(let i=0;i<6;i++)ellipse(i*12-33,-9,3,1.8,white);
  });
}
function cabin(){
  interior('home');
  if(beat===0){
    pig(324,229,1.26,false,{mood:'happy',look:4});
    table(377);sandwich(579,407,1.24);sandwich(298,431);
    part(806,406,1,0,()=>{
      line('M-84 -20 Q-83 -197 0 -165 Q83 -197 84 -20','#995431',14);
      box(-90,-63,180,133,21,'#c98139',ink,3);
      for(let i=-70;i<81;i+=19)box(i,-57,3,118,0,'#ffe79c');
      box(-95,-64,190,42,7,red,ink,3);
      for(let i=-83;i<85;i+=40)box(i,-60,20,34,0,'#ffdfba');
    });
  }else if(beat===1){
    pig(249,256,1.43,false,{angle:.09,look:5,mood:'hmm'});
    pig(690,271,1.31,true,{look:-5});
    part(480,382-32*ease(phase*3),1.06,.14,()=>{
      path('M-124 -69 Q-71 -96 89 -61 Q146 -79 104 -14 Q105 12 126 65 Q90 79 50 56 Q-29 76 -119 55 Q-96 2 -124 -69Z','#fcf9e7',ink,5);
      line('M-108 -50 Q-87 -14 -102 44 M76 -48 Q106 4 85 51','#77adc3',5);
      star(-20,0,35,'#e5aa36');star(26,-20,19,'#e5aa36');
    });
  }else if(beat===2){
    ellipse(200,245,163,163,red,ink,8);
    ellipse(200,245,143,143,white,ink,5);
    for(let i=0;i<12;i++)part(200,245,1,i*PI/6,()=>line('M0 -126 v16',night,6));
    line('M200 245 L190 150 M200 245 L169 123',night,9);
    line('M200 245 L'+(200+106*sin(time))+' '+(245-106*cos(time)),red,3);
    ellipse(200,245,11,11,red);
    pig(639,232,1.3,true,{flip:true,point:true});
    table(425);sandwich(594,446,1.14);
  }else{
    const draw=ease(phase*3),size=49+224*draw;
    for(let i=0;i<2;i++){
      const x=i?950-size:410;
      box(x,0,size,353,6,'#316d81',night,4);
      for(let j=0;j<5;j++)box(x+size*(j+.17)/5,-5,size*.087,354,7,'#5595a6');
    }
    pig(265,265,1.3,false,{mood:'sleep',angle:.14,color:'#7486b1'});
    pig(680,266,1.19,true,{mood:'sleep',angle:-.16,color:'#ce7370'});
    path('M0 399 Q156 341 406 389 Q701 433 963 356 L963 544 H-6Z',ramp(400,540,'#82aca9','#477384'),ink,5);
    for(let j=0;j<12;j++)star(21+j*87,433+66*hash(j),16,'#b9e1d0');
    box(0,0,W,H,0,'rgba(32,38,82,'+(draw*.54)+')');
  }
}
function post(x,y,z,a=0,back=false){
  part(x,y,z,a,()=>{
    box(-162,-101,332,218,6,'#5634313d');
    box(-166,-111,332,219,5,'#fff4d2',ink,4);
    if(back){
      line('M11 -75 V82','#c89d72',3);
      for(let i=0;i<3;i++)line('M30 '+(24+i*24)+' H142','#c89d72',3);
      box(93,-93,51,60,3,'#c76651','#aa563b',3);
      star(119,-65,23,white);
      for(let i=0;i<8;i++){
        const h=-74+20*i;
        const w=beat===3?1:ease(phase*9-i*.68);
        if(w>0)line('M-143 '+h+' h'+(w*(106+hash(i)*31)),'#77605d',5);
      }
    }else{
      part(-148,-96,.308,0,()=>{g.beginPath();g.rect(0,0,W,H);g.clip();hills(true,true)});
      line('M-110 84 H105','#cd9463',4);
    }
  });
}
function postcard(){
  if(beat===0){
    box(0,0,960,540,0,ramp(0,490,'#77c2d4','#ffdea3','#ed8250'));
    ellipse(710,155,79,79,'#ffdc83');
    for(let i=-1;i<25;i++){
      const y=190+hash(i)*125;
      box(i*46,y,47,320,0,'#776a80');
      for(let n=0;n<5;n++)box(i*46+9,y+n*17+10,30,6,0,'#ffecbba0');
    }
    part(284,223,.92,0,()=>{
      box(-111,38,223,138,0,'#fac166');
      path('M-174 39 Q-38 37 0 -81 Q38 37 174 39Z','#b54136',ink,4);
      line('M-157 40 Q-36 41 0 -83 Q36 41 157 40',gold,10);
      path('M-111 -31 Q-20 -44 0 -157 Q19 -43 111 -31Z','#bb4634',ink,4);
      line('M-115 -31 Q-22 -43 0 -157 Q22 -42 115 -31',gold,7);
      box(-5,-189,10,56,5,gold);
    });
    pig(722,239,1.35,false,{mood:'smile',look:-5});
    table(391);post(307,302,1.28,-.14);
  }else if(beat===1){
    hills(true,true);
    part(486,343,1.17,.016*sin(time*3),()=>{
      box(-79,-193,150,68,26,null,'#87423e',22);
      box(-156,-167,306,309,62,'#bd5337',ink,7);
      box(-182,10,359,122,22,'#873d34',ink,5);
      post(0,-125*ease(phase*1.7),.88,.09);
      box(-141,14,281,127,26,'#d86938',ink,7);
      box(-99,42,198,13,7,'#663530');
      box(60,38,11,37,4,gold,ink,2);
    });
  }else if(beat===2){
    table(-18);post(474,264,2.1,-.07,true);
    part(730,393,1.35,.65,()=>{
      box(-25,-177,39,222,7,'#29435c',ink,4);
      box(-25,-105,38,10,1,gold);
      path('M-21 44 L-4 97 L14 44Z',gold,ink,4);
    });
  }else{
    hills(true,true);
    pig(309,273,1.24,false,{angle:.07,look:4,mood:phase<.39?'hmm':'happy'});
    pig(645,279,1.2,true,{angle:-.1,look:-4,mood:'smile'});
    table(406);post(461,441,.77,.08,true);
    for(let i=0;i<9;i++)star(423+hash(i)*92,172-hash(i+7)*130,7+5*sin(i+time*2),'#fff4bf');
  }
}
