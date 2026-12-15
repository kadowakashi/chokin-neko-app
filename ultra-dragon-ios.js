// ULTRA SAVE. Timing starts once the local artwork is ready.
const PI=Math.PI, tau=PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));
const ramp=(t,a,b)=>clamp((t-a)/(b-a));
const smooth=x=>x*x*(3-2*x);
const ease=x=>1-(1-x)**3;
const img=new Image();

// Rig in an 800-unit artboard. Cut along the ink, not the bounding boxes.
// Underpaint at the joints keeps the armor continuous as the paw reaches out.
const parts={
  wing:'M536 435 Q581 408 593 307 L800 285 V473 L657 473 L633 494 Q603 446 552 493Z',
  backWing:'M49 221L182 260Q164 302 167 350Q139 340 109 353L108 327L55 319Z',
  tail:'M486 546 L506 546 L530 567 L550 537 L567 564 L582 551 Q584 484 611 520 Q642 491 646 489 L666 479 L748 497 V673 H503Z',
  feet:'M152 647L211 566L285 574L360 625L372 765L140 765Z',
  body:'M182 531L262 475L240 473L254 421L424 397L508 474L549 475L553 501L518 505L513 519L522 535L506 546L582 621L613 765H359L331 663L278 640L269 584L236 605L180 592Z',
  head:'M169 321Q180 268 199 224L193 107L246 49L585 32L609 382L543 451L427 438Q325 476 255 428L211 418L181 366Z',
  breath:'M292 398 Q248 404 229 390L201 386L199 397L181 395Q161 326 99 343L0 315V593L226 565L247 484L224 480L257 433Z',
  arm:'M407 465Q421 439 443 431Q443 412 469 407Q484 360 514 388Q551 375 551 414Q590 445 546 475Q503 562 441 530Z'
};
const slices={};
// Rasterise each tight crop once, not on every frame.
function rig(){
  const bounds={
    wing:[535,285,265,215],backWing:[49,221,146,140],tail:[483,477,270,200],
    feet:[140,566,230,190],body:[180,395,435,370],head:[163,30,447,453],
    breath:[0,315,295,280],arm:[400,355,205,209]
  };
  for(const [name,d] of Object.entries(parts)){
    const [x,y,w,h]=bounds[name], tile=document.createElement('canvas');
    tile.width=w;tile.height=h;
    const paint=tile.getContext('2d');
    paint.translate(-x,-y);paint.clip(new Path2D(d));paint.drawImage(img,0,0,800,800);
    slices[name]={tile,x,y};
  }
}
let ready;
export function prepare(){
  if(!ready){
    ready=new Promise((resolve,reject)=>{
      img.onload=()=>resolve();
      img.onerror=()=>reject(new Error('Dragon art could not load'));
      img.src=new URL('./assets/scenes/ultra-dragon.webp',import.meta.url).href;
      if(img.complete&&img.naturalWidth>0)resolve();
    }).then(rig).catch(error=>{ready=undefined;throw error});
  }
  return ready;
}
function path(c,d,fill,stroke,width=1){
  const p=typeof d==='string'?new Path2D(d):d;
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
function spot(c,x,y,r,color){
  const gradient=c.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');
  c.fillStyle=gradient;c.fillRect(x-r,y-r,2*r,2*r);
}
function fade(c,y,end,...colors){
  const g=c.createLinearGradient(0,y,0,end);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function star(c,x,y,r,color){
  c.save();c.translate(x,y);c.scale(r,r);
  path(c,'M0 -1 Q.04 -.06 .65 0 Q.04 .06 0 1 Q-.04 .06 -.65 0 Q-.04 -.06 0 -1',color);
  c.restore();
}
function dragon(c,x,y,size,bank,flap,reach,tilt,breath){
  if(!slices.arm)return;
  c.save();c.translate(x,y);c.rotate(bank);c.scale(size/800,size/800);c.translate(-400,-400);
  function part(name,px,py,angle=0,sx=1,sy=1){
    c.save();c.translate(px,py);c.rotate(angle);c.scale(sx,sy);c.translate(-px,-py);
    const {tile,x,y}=slices[name];c.drawImage(tile,x,y);c.restore();
  }
  part('tail',506,603,.32*flap+.2*reach);
  part('wing',546,451,-.56*flap,.91+.15*flap,1+.2*flap);
  part('backWing',194,352,.38*flap,.98+.19*flap,1+.22*flap);
  part('feet',281,604,.26*reach);
  path(c,'M272 431 L486 392 L517 499 L443 542 L311 590 Z','#661118');
  part('body',390,454);
  c.save();c.translate(355,427);c.rotate(tilt);c.translate(-355,-427);
  part('head',354,426);
  part('breath',292,398,.07*flap,breath,.78+.22*breath);
  c.restore();
  part('arm',439,479,-.3*reach,1+.36*reach,1+.36*reach);
  c.restore();
}

// Draw once per size: silk sky, vermilion moon, layered ridges and a torii.
function night(w,h,dpr){
  const sky=document.createElement('canvas');
  sky.width=Math.round(w*dpr);sky.height=Math.round(h*dpr);
  const c=sky.getContext('2d');c.scale(dpr,dpr);
  c.fillStyle=fade(c,0,h,'#080616','#211732','#502034','#da431b','#170919');
  c.fillRect(0,0,w,h);
  const x=w*.34,y=h*.36,r=Math.min(w*.39,h*.22);
  spot(c,x,y,r*1.65,'#ec4214');
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fade(c,y-r,y+r,'#ffd27c','#ff572b','#ad1b23');c.fill();
  c.save();c.clip();
  for(let i=0;i<65;i++){
    c.fillStyle=i%3?'#ffedb813':'#60071814';
    c.fillRect(x-r+Math.sin(i*31)*r,y-r+2*i*r/65,2*r,1+i%3);
  }
  c.restore();
  c.save();c.scale(w/400,h/740);
  for(const [dx,dy,k] of [[-20,170,.62],[222,290,.8],[-90,372,.95]]){
    c.save();c.translate(dx,dy);c.scale(k,k);
    path(c,'M-140 0 H48 C79 -2 49 -12 82 -14 H297 L157 -9 Q140 -1 172 0 L392 4 L264 8 H28Z','#261427d9','#ec8e454d',1);
    c.restore();
  }
  path(c,'M0 382L50 354L93 379L194 310L269 377L330 353L400 409V750H0Z','#782034');
  path(c,'M0 310L52 387L87 366L184 446L240 418L291 435L400 320V745H0Z','#341329');
  path(c,'M0 412L86 470L150 451L216 525L400 407V745H0Z','#120c1f');
  c.translate(315,342);c.rotate(.08);
  path(c,'M-79 -12 Q0 3 79 -12 L71 2 Q0 14 -71 2Z M-55 7H55V14H-55Z M-66 30H66V37H-66Z M-47 10H-36L-44 149H-63Z M47 10H36L44 149H63Z M-7 14H7V30H-7Z','#0c0a16','#0c0a16');
  c.restore();
  return sky;
}

// Tapered ink silhouettes layered from crimson to incandescent yellow.
const tongues=[
  ['#790d19','M0 0C54 -116 154 -14 128 -140C211 -100 163 -65 223 -73Q327 -86 307 -177Q363 -129 335 -73Q411 -42 480 -135Q457 -69 399 -50C527 -11 565 -168 552 -194C649 -136 498 -78 622 -75Q688 -71 720 -130Q709 -78 685 -62Q820 -27 1000 -22L893 57Q616 102 526 50C467 38 501 97 532 113C412 107 441 48 361 54Q312 99 229 84L262 51C169 28 164 131 64 72Q129 76 122 41Z'],
  ['#ff4710','M0 0Q54 -48 111 -26Q178 -14 148 -107Q211 -79 180 -36C334 -44 351 -70 327 -137Q365 -103 313 -41C411 -60 417 -36 468 -88Q459 -45 423 -37Q551 -26 577 -147C591 -78 524 -46 574 -42Q645 -67 715 -32L678 -49Q840 -43 1000 -8L883 36Q701 102 524 28Q455 38 496 93Q434 56 375 39L262 64C324 15 155 43 136 67Q170 28 143 21Z'],
  ['#ff9e06','M33 0Q81 -21 173 -9C275 -3 294 -52 281 -92Q309 -52 273 -14Q391 -43 452 -17Q546 -45 559 -86Q555 -37 533 -19Q606 -45 688 -14Q812 -11 926 -18L1000 0L743 37Q649 47 592 30Q569 29 596 54Q535 27 494 14Q343 -7 289 41Q310 12 241 17Z'],
  ['#fff28b','M40 0C324 4 389 -55 466 4Q484 7 529 -10Q590 -30 662 3L960 -9L1000 1Q697 32 595 8L640 23Q505 7 449 13Q297 -1 40 0Z'],
  ['#fffef0','M80 0 C417 -24 592 14 1000 -7L1000 3C678 17 390 -14 80 0Z']
].map(([color,d])=>[color,new Path2D(d)]);
function brush(c,x,y,len,angle,weight,flip=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(len/1000,weight*flip);
  for(const [color,p] of tongues)path(c,p,color);
  for(let i=0;i<13;i++){
    const u=i*71+20,v=(i%2?1:-1)*(53+21*Math.sin(i*7)+i*4);
    c.fillStyle=i%3?'#fc4a10':'#ffce29';
    c.beginPath();c.moveTo(u,v);c.lineTo(u+30+i*5,v-4);c.lineTo(u+55,v+2);c.fill();
  }
  c.restore();
}
function embers(c,w,h,t,amount){
  c.save();c.lineCap='round';
  for(let i=1;i<=amount;i++){
    const k=(i*17%29)/29, u=(i*.61803+t*(.07+.06*k))%1;
    const x=w*u, y=h*(1-((i*.3367+t*(.1+.29*k))%1));
    c.strokeStyle=['#ff5322','#fff5af','#ffbe43'][i%3];
    c.globalAlpha=.45+.47*Math.sin(i*14+t*7);
    c.lineWidth=.8+2.6*k;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+k*4,y-2-k*10);c.stroke();
  }
  c.restore();
}
function eyes(c,w,h,t){
  // A narrow slash opens across both eyes before cutting to a wide shot.
  const open=ease(ramp(t,0,.28)),hold=smooth(ramp(t,.12,.91)),out=ramp(t,.94,1.12);
  const y=h*.426,a=(.02+.154*open+out*.21)*h;
  c.save();c.translate(w/2,y);c.rotate(-.154);
  c.fillStyle='#120713a8';c.fillRect(-w,-h,w*2,h*2);
  for(const sign of [-1,1]){
    c.fillStyle=sign===1?'#ff6327':'#ffd882';c.fillRect(-w,sign*a-1,w*2,2);
    c.fillStyle='#bf2c17';c.fillRect(-w,sign*(a+5),w*2,1);
    for(let i=0;i<18;i++){
      const y0=sign*(a+9+i*i*1.35);
      const x0=w*(.8-((i*.618+t*.9)%1)*1.6);
      c.fillStyle=i%2?'#ff612ca8':'#e02a1766';
      c.beginPath();c.moveTo(x0,y0);c.lineTo(x0+w*.57,y0+2);c.lineTo(x0+w*.17,y0+3);c.fill();
    }
  }
  c.beginPath();c.rect(-w,-a,w*2,2*a);c.clip();
  c.fillStyle='#300714';c.fillRect(-w,-a,2*w,2*a);
  const scale=w*(.00337-.00108*hold+.0012*out);
  c.scale(scale,scale);c.rotate(-.095);
  c.translate(-365+38*hold,-327);
  if(img.naturalWidth)c.drawImage(img,0,0,800,800);
  c.fillStyle=fade(c,183,438,'#33030ae0','#48011977','#600a0929','#270416cf');c.fillRect(0,0,800,800);
  const glint=Math.sin(PI*ramp(t,.32,.82));
  for(const [x1,y1] of [[266,315],[395,330]]){
    c.save();c.translate(x1,y1);
    c.globalCompositeOperation='lighter';spot(c,0,5,52,'#f34600a9');
    c.globalAlpha=glint;star(c,3,-13,18,'#fff3b6');c.fillStyle='#ffad48';
    c.beginPath();c.moveTo(-146,-13);c.lineTo(1,-14);c.lineTo(120,-13);c.lineTo(1,-12);c.fill();c.restore();
  }
  c.restore();
}
function dive(c,w,h,t){
  const wind=smooth(ramp(t,1.08,1.57)),attack=ramp(t,1.55,2.34),cross=smooth(ramp(t,2.14,2.7));
  const x=w*(.64+.065*wind-.24*attack-.99*cross),y=h*(.39-.054*wind+.205*attack+.21*cross);
  const size=Math.min(w,h*.65)*(.87-.22*wind+.98*attack*attack+1.2*cross);
  const power=smooth(ramp(t,1.44,1.95));
  const flap=Math.sin((t-1.02)*11.2+.6)*.86;
  c.save();
  spot(c,x,y,size*.52,'#ff4605cf');
  if(power){
    c.globalAlpha=power;
    for(let i=0;i<34;i++){
      const f=(i*.671+t*1.8)%1,dx=w*1.5*(1-f),dy=(i*77%137)/137*h*1.8-h*.6;
      c.fillStyle=i%4?'#ff701951':'#ffd388aa';
      c.beginPath();c.moveTo(dx,dy);c.lineTo(dx+160,dy-120);c.lineTo(dx+12,dy-7);c.fill();
    }
    brush(c,w*1.3,y-.4*h,Math.hypot(w*1.3-x,.4*h),Math.atan2(.4*h,x-w*1.3),w/470,-1);
  }
  c.restore();
  dragon(c,x,y,size,.31-.55*power+.16*cross,flap,attack,-.03+.08*flap-.18*attack,.38+power*.74);
  if(t<1.86){
    c.save();c.globalAlpha=Math.min(ramp(t,1.1,1.26),1-ramp(t,1.74,1.98));
    c.translate(w*.17,h*.26);
    c.font='900 '+Math.min(w*.105,h*.066)+'px "Yu Mincho","Hiragino Mincho ProN",serif';
    c.textAlign='center';c.textBaseline='middle';
    const step=Math.min(w*.113,h*.072);
    c.rotate(.04);
    ['炎','の','一','閃'].forEach((letter,i)=>{
      c.lineWidth=6;c.lineJoin='round';c.strokeStyle='#26030c';c.strokeText(letter,0,step*i);
      c.fillStyle=i===0?'#ffb541':'#fff4ce';c.fillText(letter,0,step*i);
    });
    c.restore();
  }
}

function slash(c,w,h,t){
  const enter=ease(ramp(t,2.31,2.91)),exit=smooth(ramp(t,2.95,3.28));
  const x=-w*.15+w*1.38*exit, y=h*(.88-.75*exit);
  const l=Math.hypot(w*1.38,h*.75), a=Math.atan2(-h*.75,w*1.38);
  c.save();
  c.globalAlpha=(1-exit)*enter;
  c.fillStyle='#100315ce';c.fillRect(0,0,w,h);
  brush(c,x-w*.12,y-h*.07,l*(enter-exit),a,.29*w/400);
  brush(c,x+w*.02,y+h*.105,l*(enter-exit),a,.25*w/400,-1);
  brush(c,x,y,l*(enter-exit),a,Math.min(w/345,h/540)*(1.15+.21*enter));
  spot(c,x+(enter-exit)*w*1.38,y-(enter-exit)*h*.75,w*.37,'#fff9b5');
  c.restore();
}
function prize(c,w,h,t,bottom,top){
  const hit=ease(ramp(t,2.97,3.36)),settle=ease(ramp(t,3.36,3.91));
  const size=Math.min(w*.97,(bottom-top)*1.08);
  const x=w/2,y=bottom-size*.44;
  c.save();c.globalAlpha=hit;
  c.fillStyle=fade(c,0,h,'#2b0012','#d63009','#570510','#0e0410');c.fillRect(0,0,w,h);
  const halo=c.createRadialGradient(x,y,5,x,y,w*.8);
  halo.addColorStop(0,'#fff9ad');halo.addColorStop(.36,'#ffa30a');halo.addColorStop(1,'#db080000');
  c.fillStyle=halo;c.fillRect(0,0,w,h);
  c.save();c.translate(x,y);c.rotate(.08*settle);
  for(let i=0;i<53;i++){
    c.rotate(tau/53);
    c.fillStyle=['#fff9bbd1','#ffbb2db1','#ff632589','#ffe2398a'][i%4];
    c.beginPath();c.moveTo(0,0);c.lineTo(h*1.6,-2);c.lineTo(h*1.6,6+(i*37)%64);c.fill();
  }
  c.restore();
  for(const side of [-1,1]){
    brush(c,x+side*w*.22,y+size*.38,size*.91,-PI/2+side*.45,.5*size/330,-side);
  }
  c.fillStyle=fade(c,bottom-h*.08,h,'#19001600','#450415f0','#080518');
  c.fillRect(0,bottom-h*.08,w,h);
  dragon(c,x,y-26*(1-hit),size*(1.25-.25*hit),-.18*(1-hit),.84-.51*settle,.65-.44*settle,-.15+.1*settle,1);
  for(let i=0;i<38;i++){
    const f=(i*67%101)/101,u=i*2.4,rad=w*(.18+.5*f)*(.4+.6*hit);
    const px=x+Math.cos(u)*rad,py=y+Math.sin(u)*rad+settle*28;
    if(py>bottom || Math.abs(px-x)<size*.31 && Math.abs(py-y)<size*.31)continue;
    c.save();c.translate(px,py);c.rotate(i+settle*2.4);
    if(i%3===0)star(c,0,0,5+10*f,'#fffbd4');
    else{c.fillStyle=i%2?'#fff692':'#ffd22a';c.fillRect(-3,-5,4+4*f,7+7*f)}
    c.restore();
  }
  c.restore();
}

function soundtrack(audio){
  if(!audio)return;
  const start=audio.currentTime;
  function note(from,to,at,duration,volume,type='sine'){
    const wave=audio.createOscillator(),gain=audio.createGain(),s=start+at;
    wave.type=type;wave.connect(gain);gain.connect(audio.destination);
    wave.frequency.setValueAtTime(from,s);wave.frequency.exponentialRampToValueAtTime(to,s+duration);
    gain.gain.setValueAtTime(.0001,s);gain.gain.exponentialRampToValueAtTime(volume,s+.015);
    gain.gain.exponentialRampToValueAtTime(.0001,s+duration);wave.start(s);wave.stop(s+duration+.02);
  }
  note(145,51,.02,.78,.22);note(1250,1380,.42,.46,.04);
  note(196,64,1.11,.5,.18);note(115,65,1.52,.41,.19);
  note(220,1100,1.7,.92,.046,'triangle');note(1280,76,2.35,.64,.11,'triangle');
  note(212,48,3,.62,.22);
  [523,659,784,1046,1568].forEach((n,i)=>note(n,n,3.03+i*.064,.62,.066,'triangle'));
}

export function play(canvas,signal,audio,stopSound,fallback,firstFrame){
  const box=canvas.closest('#celebration'),amount=box.querySelector('#eventAmount');
  const c=canvas.getContext('2d');
  if(!c)throw Error('Canvas unavailable');
  let w,h,sky,bottom,top,frame,phase,elapsed=0,lastFrame,watchdog,painted=false;
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    const dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    top=box.querySelector('#skipEvent').offsetTop+48;
    bottom=amount.offsetTop-15;
    sky=night(w,h,dpr);
    if(phase==='still')render(performance.now());
  }
  function render(now){
    try{paint(now)}catch{fallback()}
  }
  function paint(now){
    if(signal.aborted)return;
    if(!w||!h)throw Error('Canvas has no visible area');
    if(lastFrame!==undefined)elapsed+=Math.min(100,Math.max(0,now-lastFrame));
    lastFrame=now;
    const t=Math.min(4,elapsed/1000);
    const next=t<1.1?'gaze':t<2.32?'dive':t<3?'slash':t<4?'prize':'still';
    if(next!==phase){
      phase=next;canvas.dataset.dragonPhase=phase;
      if(t>=3)box.classList.add('dragon-hit');
    }
    c.drawImage(sky,0,0,w,h);
    if(t<1.1)eyes(c,w,h,t);
    else if(t<2.68)dive(c,w,h,t);
    if(t<3.15)embers(c,w,h,t,t<1.1?28:58);
    if(t>=2.97)prize(c,w,h,t,bottom,top);
    if(t>=2.31&&t<3.28)slash(c,w,h,t);
    c.fillStyle=fade(c,0,top+20,'#070310fa','#070310ac','#07031000');c.fillRect(0,0,w,top+20);
    c.fillStyle=fade(c,h-120,h,'#14051700','#0d0616f9');c.fillRect(0,h-120,w,120);
    if(!painted){painted=true;firstFrame();}
    clearTimeout(watchdog);
    if(t<4){
      watchdog=setTimeout(fallback,1100);
      frame=requestAnimationFrame(render);
    }
    else {
      canvas.dataset.heroBottom=String(bottom);
      stopSound();
    }
  }
  signal.addEventListener('abort',()=>{
    clearTimeout(watchdog);cancelAnimationFrame(frame);removeEventListener('resize',resize);
    canvas.width=canvas.height=1;
    delete canvas.dataset.dragonPhase;delete canvas.dataset.heroBottom;
    sky=null;
  },{once:true});
  resize();
  addEventListener('resize',resize);
  frame=requestAnimationFrame(render);
  watchdog=setTimeout(fallback,1100);
  try{soundtrack(audio)}catch{/* Audio is optional. */}
}

