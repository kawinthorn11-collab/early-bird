import {init,finish,g,at,dot,oval,p,pen,seg,rect,polygon,star,bloom,fade,dye,mask,soft,rnd,wood,withStyle,screw,ink,honey,ivory,pine,berry} from './paint.mjs';
import {pot,coffee,books} from './furniture.mjs';
import {pathToFileURL} from 'node:url';
const box=()=>{
  soft(147,272,153,21);
  for(const x of [62,231])wood(x,188,19,81);
  wood(25,168,250,77,9);wood(10,151,280,30,7);
};
function tea(){
  box();coffee(151,153,1.05);
  for(let i=0;i<9;i++){
    dot(61+22*i,210,9,i%2?'#ffdf83':berry);
  }
}
function shelf(){
  soft(150,269,154,21);
  for(const x of [62,223])wood(x,181,20,88);
  rect(41,83,218,156,4,'#743e2a',ink,4);
  books(57,219,182,1.09);
  wood(32,77,21,157);wood(247,77,21,157);
  wood(22,218,256,20);wood(26,62,248,26);
  for(let i=0;i<2;i++){
    rect(50,14+i*22,151,26,6,[pine,berry][i],ink,3);rect(55,19+i*22,135,17,3,ivory);
  }
}
function lantern(){
  soft(148,272,139,21);
  rect(68,72,163,193,60,'#f28034',ink,6);
  rect(87,95,126,138,41,dye(96,212,'#feb040','#fff9bf','#ffce43'),ink,4);
  star(151,162,37,ivory);
  pen('M99 88Q81 12 144 13Q210 11 199 88',ink,9);
  rect(74,57,153,45,19,berry,ink,6);
  rect(56,230,187,41,11,berry,ink,6);
  dot(150,152,143,bloom(150,152,143,'#fffedbbf','#ffc83700'));
  star(37,103,19,honey);star(247,158,15,honey);
}
function player(){
  box();
  rect(35,71,231,92,15,'#18565a',ink,4);
  rect(47,84,153,66,11,'#e7bd90',ink,3);
  for(let u=0;u<9;u++)seg(62+15*u,97,62+15*u,136,'#8e573f',6);
  dot(232,101,16,honey,ink,3);dot(232,136,13,ivory,ink,3);
  pen('M224 70L186 18',ink,5);dot(186,18,8,berry);
  star(88,37,16,'#ffce4c');star(110,14,9,'#f18b51');
}
const items={tea,shelf,lantern,player,plant:()=>pot(145,278,1.49,true)};
const rugs={
  leaf:['#206058','#74ada0','#a0ce91'],sun:['#af553c','#fbba64','#ffeba1'],
  lake:['#1f4a79','#6397bf','#fce8b8'],rose:['#993b42','#eb8064','#f8d8bf'],
};
function rug(colors){
  init(560,147,1.2);
  const [base,body,seam]=colors;
  soft(284,75,280,72,'#291e3141');
  oval(280,78,263,62,base,ink,2);
  oval(280,71,262,61,body,base,3);
  oval(280,71,243,51,null,seam,3);
  oval(280,71,195,40,null,base,6);
  oval(280,70,170,31,null,seam,3);
  for(let i=0;i<41;i++){
    const a=Math.PI*i/20;
    oval(280+222*Math.cos(a),71+47*Math.sin(a),9,2.6,seam);
  }
  for(let j=0;j<12;j++)seg(j*32+101,123+10*Math.sin(Math.PI*j/12),j*32+97,129+11*Math.sin(Math.PI*j/12),base,3);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const [key,fn] of Object.entries(items)){
    init(300,300);fn();finish('public/camp/rooms/'+key+'.webp',14);
  }
  for(const [key,c] of Object.entries(rugs)){
    rug(c);finish('public/camp/rooms/'+key+'.webp',12);
  }
}
