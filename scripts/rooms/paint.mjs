// Drawing tools for the original companion scenes. Coordinates use the sketch grid.
import {createCanvas,Path2D} from '@napi-rs/canvas';
import {writeFileSync} from 'node:fs';
export let g;
let page;
export const tau=2*Math.PI;
export const rnd=k=>Math.abs(Math.sin(k*19.2341+7.652)*87371.9128)%1;
export function init(w=960,h=640,res=1.4){
  page=createCanvas(Math.round(w*res),Math.round(h*res));
  g=page.getContext('2d');
  g.scale(page.width/w,page.height/h);g.lineCap='round';g.lineJoin='round';
  return page;
}
export function finish(name,rough=8){
  // Fine flecks, pencil tooth and slight tonal variation across the paper.
  const w=page.width,h=page.height,frame=g.getImageData(0,0,w,h),p=frame.data;
  let seed=580017;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  const field=Float32Array.from({length:8192},()=>noise());
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=(j*w+i)*4;
    if(p[k+3]<5)continue;
    const grit=(noise()+noise()*.78+field[((j>>2)*557+(i>>2))%8192]*.37+field[((j>>1)*661+(i>>1))%8192]*.47)*rough;
    p[k]+=grit*1.03;p[k+1]+=grit;p[k+2]+=grit*.88;
  }
  g.putImageData(frame,0,0);
  writeFileSync(name,page.toBuffer('image/webp',91));
  page.width=1;page.height=1;
}
function gradient(fill,stops){
  stops.forEach((c,i)=>fill.addColorStop(i/(stops.length-1),c));return fill;
}
export const fade=(a,b,x,y,...c)=>gradient(g.createLinearGradient(a,b,x,y),c);
export const dye=(a,b,...c)=>fade(0,a,0,b,...c);
export const bloom=(x,y,r,...c)=>gradient(g.createRadialGradient(x,y,0,x,y,r),c);
export function at(x,y,s,angle,fn){
  g.save();g.translate(x,y);if(angle)g.rotate(angle);if(s!==1)g.scale(s,s);fn();g.restore();
}
export function withStyle(options,fn){
  g.save();Object.assign(g,options);fn();g.restore();
}
export function mask(shape,fn){
  g.save();g.clip(typeof shape==='string'?new Path2D(shape):shape);fn();g.restore();
}
function draw(shape,fill,stroke,width){
  if(fill){g.fillStyle=fill;g.fill(shape)}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width??3;g.stroke(shape)}
  return shape;
}
export const p=(s,...paint)=>draw(new Path2D(s),...paint);
export const pen=(s,color,w=3)=>p(s,null,color,w);
export function rect(x,y,w,h,r,...paint){
  const f=new Path2D();f.roundRect(x,y,w,h,r);return draw(f,...paint);
}
export function oval(x,y,w,h,...paint){
  const f=new Path2D();f.ellipse(x,y,w,h,0,0,tau);return draw(f,...paint);
}
export const dot=(x,y,r,...paint)=>oval(x,y,r,r,...paint);
export function polygon(points,...paint){
  const f=new Path2D();f.moveTo(...points[0]);for(let i=1;i<points.length;i++)f.lineTo(...points[i]);f.closePath();
  return draw(f,...paint);
}
export const seg=(x,y,a,b,color,size=3)=>pen('M'+x+' '+y+'L'+a+' '+b,color,size);
export function star(x,y,r,c,angle=0){
  at(x,y,r/10,angle,()=>p('M0-12Q1-2 10 0Q1 1 0 12Q-1 2-10 0Q-1-2 0-12',c));
}
export function soft(x,y,w,h,c='#3a1c2144'){
  g.save();g.translate(x,y);g.scale(w,h);dot(0,0,1,bloom(0,0,1,c,c.slice(0,7)+'00'));g.restore();
}
export const ink='#573936',pine='#32665d',ivory='#fff4db',honey='#f9bd51',berry='#c44c3c',sky='#80baae';
export function wood(x,y,w,h,r=6,c=['#f8be77','#cb7c48','#ad5d3d']){
  const f=rect(x,y,w,h,r,dye(y,y+h,...c),'#63392e',2);
  mask(f,()=>{
    for(let n=0;n<h/5;n++){
      const u=x+rnd(n+x)*w*.95,v=y+2+rnd(n-y)*h;
      pen('M'+u+' '+v+'q13 -3 21 0t36 1',n%3?'#fff3ca42':'#7c392537',rnd(n)*2+.6);
    }
    seg(x+2,y+1.75,x+w-3,y+1.75,'#ffe6acbd',2.3);
  });
}
export function screw(x,y){dot(x,y,3,'#713d27');dot(x-1,y-1,1.8,'#ffe3a7')}
