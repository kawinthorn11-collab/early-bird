import {at,dot,oval,p,pen,seg,rect,polygon,star,bloom,fade,dye,mask,soft,rnd,wood,withStyle,g,screw,ink,honey,ivory,pine,berry,sky} from './paint.mjs';
export function pot(x,y,s=1,flowers=false){
  at(x,y,s,0,()=>{
    soft(0,-4,70,18);
    for(let i=0;i<11;i++){
      const X=(rnd(i+3)-.5)*135,Y=-86-rnd(i+41)*83;
      pen('M0 -37 Q'+(X*.8)+' -94 '+X+' '+Y,'#375b3e',4);
      at(X,Y,.58+rnd(i+85)*.57,X/51,()=>{
        p('M0 11Q-27-4-6-40Q16-33 18-11Q16 4 0 11',['#4d9160','#317069','#87b959','#459178'][i%4],'#274d40',2);
        pen('M0 11L-3-24m2 20 10-11','#e3eba680',2);
        if(flowers&&i%2===0){
          for(let m=0;m<5;m++)dot(14*Math.cos(1.257*m),14*Math.sin(1.257*m)-26,9,i%4?'#f49b79':ivory);
          dot(0,-26,8,honey);
        }
      });
    }
    p('M-36-59L-28-6Q-4 5 28-6L36-59Z',fade(-36,0,34,0,'#a04e35','#f79060','#d66a44'),ink,3);
    rect(-41,-66,82,16,6,'#ffa57b',ink,3);
    seg(-27,-34,28,-34,'#ffe7b6',6);
  });
}
export function books(x,y,width=170,size=1){
  at(x,y,size,0,()=>{
    let u=0;
    const tones=['#5b9d87','#e69a41','#bd5351','#5575a2','#7d638e','#cfb278','#437074','#a7b875','#e5754a'];
    for(let i=0;u<width-18;i++){
      const w=13+Math.floor(15*rnd(x+55*i)),h=53+34*rnd(y+i+x);
      if(u+w>width+3)break;
      at(u,0,1,(i===0||i===6)?.14:0,()=>{
        rect(0,-h,w,h,3,tones[Math.floor(rnd(x+i*y)*tones.length)],ink,1.9);
        seg(3,-h+3,3,-4,'#fff9db77',2);seg(4,-h+9,w-3,-h+9,'#ffd47a',2);
        if(i%2)rect(5,-h+16,w-9,15,1,'#fff3d2');else seg(4,-11,w-3,-11,'#ffe5a9',2);
      });u+=w;
    }
  });
}
export function bench(x,y,w,h){
  soft(x+w*.5,y,w*.72,30);
  for(const a of [x+16,x+w-35])wood(a,y-65,20,63,5);
  wood(x,y-h+16,w,h-47,9);
  wood(x-8,y-h,w+16,23);
  for(let i=0;i<2;i++){
    const u=x+12+(w-18)*i/2;
    wood(u,y-h+29,w/2-18,h-69,7,['#bb784d','#a96342','#874c37']);
    dot(u+w/4-9,y-h+48,7,honey,ink,2);
    dot(u+w/4-11,y-h+46,2,ivory);
  }
}
export function shade(x,y,s=1,night=false){
  at(x,y,s,0,()=>{
    const gold=night?'#fff995':'#ffc367';
    soft(0,-5,69,15);
    seg(0,-12,0,-145,ink,19);
    seg(-1,-12,-1,-145,'#d37c43',12);
    oval(0,-11,47,13,'#9e4937',ink,3);
    oval(0,-15,39,9,'#e07f46');
    dot(0,-193,12,honey,ink,3);
    dot(0,-139,135,bloom(0,-139,135,'#ffe6a369','#ffd55000'));
    p('M-70-103L-41-185Q-1-200 41-185L70-103Q0-80-70-103Z',dye(-188,-108,'#fff2b1',gold),ink,4);
    pen('M-24-188L-38-96 M23-188L40-96','#efa65480',5);
    seg(33,-98,33,-60,ink,2);dot(33,-60,5,honey);
    oval(0,-103,69,13,'#fff8cd',ink,2);
    if(night)dot(0,-114,160,bloom(0,-114,159,'#fff88955','#ffaa4300'));
  });
}
export function coffee(x,y,s=1){
  at(x,y,s,0,()=>{
    soft(0,1,84,18);
    oval(0,-7,62,11,'#fff1d4',ink,3);
    pen('M23-58C76-88 75-15 31-24',ink,18);
    pen('M23-58C76-88 75-15 31-24',ivory,11);
    p('M-44-65C-42 13 36 17 44-65Z',dye(-60,-8,'#fffceb','#ffddb2'),ink,4);
    oval(0,-65,44,12,ivory,ink,3);
    oval(0,-63,36,7,'#663a32');
    pen('M-6-86C-24-105 14-107-4-124 M18-91Q8-101 21-111','#fff5dbd9',5);
    p('M0-18C-10-26-22-37-14-45Q-5-50 0-41Q8-51 15-44Q23-35 0-18Z',berry);
  });
}
export function bunting(y=0,x=0,w=960,count=18){
  at(x,y,1,0,()=>{
    pen('M0 0 Q'+w/2+' 139 '+w+' 0',ink,2.8);
    for(let i=0;i<count;i++){
      const u=(i+.5)/count,v=u*(1-u)*278;
      seg(u*w,v,u*w,v+10,ink,3);
      dot(u*w,v+15,28,bloom(u*w,v+15,28,'#ffd6449f','#fff4d200'));
      oval(u*w,v+16,6,8,i%3?'#fffccd':'#ffd474','#b56527',1);
    }
  });
}
export function bed(x,y,w,cool){
  at(x,y,1,0,()=>{
    soft(w*.5,15,w*.73,38);
    wood(w-50,-233,72,249,18);
    for(let i=0;i<2;i++)wood(25+i*(w-63),-67,20,88,4);
    wood(0,-72,w,65,12);
    rect(-8,-133,w,94,21,ivory,ink,4);
    rect(-12,-72,w+10,20,6,'#ecd6b8');
    at(w-123,-150,.95,-.16,()=>{
      p('M-85 20Q-76-6-85-44Q-54-37-12-45Q45-54 89-42Q78-3 94 28Q49 22 17 27Q-46 38-85 20',dye(-48,23,'#fffcf0','#ffe3c0'),ink,4);
      pen('M-83-37Q-53-16-72-11M89 24Q51 16 71 3','#dda783',3);
    });
    const cloth=rect(-14,-131,w-151,166,20,dye(-130,42,...(cool?['#b49ec1','#796ca9','#585585']:['#7ccdbf','#459589','#246b61'])),ink,4);
    mask(cloth,()=>{
      for(let i=0;i<6;i++){
        seg(0,-110+i*26,w,-110+i*26,'#fff2ba5a',3);
        seg(i*37,-187,i*37-9,40,'#e8feee44',8);
      }
      for(let i=0;i<4;i++)for(let j=0;j<2;j++)star(i*48+11,j*56-89,9,'#ffde83',.2*i);
    });
    rect(w-201,-130,48,164,12,cool?'#ad9ac4':'#8cc6b0',ink,3);
    for(let i=0;i<10;i++)seg(i*17,35,i*17,44,'#ffdc93',3);
  });
}
export function frame(x,y,w,h,base,art){
  at(x,y,1,0,()=>{
    rect(-w/2+6,-h/2+11,w,h,5,'#4a2d263d');
    wood(-w/2,-h/2,w,h);
    rect(-w/2+7,-h/2+7,w-14,h-14,1,base);
    mask(rect(-w/2+12,-h/2+12,w-24,h-24,1),art);
  });
}
export function wallFrame(x,y,s){
  at(x,y,s,-.08,()=>frame(0,0,112,90,ivory,()=>{
    rect(-44,-35,93,69,1,'#9bc6c7');dot(25,-13,12,honey);
    polygon([[-49,38],[0,-24],[20,6],[42,-4],[84,38]],pine);
    polygon([[-20,-1],[0,-24],[16,0],[2,-7],[-5,0]],ivory);
    polygon([[-45,40],[-18,10],[42,43]],'#6fa967');
  }));
}
