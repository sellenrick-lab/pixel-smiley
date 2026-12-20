// Each mood says which parts of the face are cut out. Coordinates run from -1
// to 1 across the face. `look` is where the eyes point, `open` is 1 or, in the
// middle of a blink, close to 0.
const near=(v,c,w)=>Math.abs(v-c)<w
const oval=(x,y,rx,ry)=>(x/rx)**2+(y/ry)**2<1
const eyes=(x,y,look,open)=>oval(Math.abs(x-look.x)-.31,y+.24-look.y,.115,.245*open)
const grin=(x,y)=>near(Math.hypot(x,y+.035),.64,.079)&&y>.17
const MOODS=[
 {name:'happy',cut:(x,y,l,o)=>eyes(x,y,l,o)||grin(x,y),icon:'M4 4h2v4H4zM10 4h2v4h-2zM3 9h1v1h1v1h6v-1h1V9h1v2h-1v1h-1v1H5v-1H4v-1H3z'},
 {name:'laughing',cut:(x,y)=>near(Math.hypot(Math.abs(x)-.36,y+.1),.19,.05)&&y<-.1||(Math.hypot(x,y-.1)<.56&&y>.1),icon:'M3 6h1V5h2v1h1v1H5V6H4v1H3zM9 6h1V5h2v1h1v1h-1V6h-2v1H9zM4 9h8v2h-1v1h-1v1H6v-1H5v-1H4z'},
 {name:'winking',cut:(x,y,l,o)=>(x<0&&eyes(x,y,l,o))||(near(x,.34,.2)&&near(y,-.2,.05))||grin(x,y),icon:'M4 4h2v4H4zM9 6h4v1H9zM3 9h1v1h1v1h6v-1h1V9h1v2h-1v1h-1v1H5v-1H4v-1H3z'},
 {name:'surprised',cut:(x,y,l,o)=>oval(Math.abs(x-l.x)-.33,y+.27-l.y,.13,.15*o)||oval(x,y-.38,.17,.23),icon:'M4 5h2v2H4zM10 5h2v2h-2zM7 9h2v1h1v2H9v1H7v-1H6v-2h1z'},
 {name:'cool',cut:(x,y)=>(near(x,0,.8)&&near(y,-.36,.06))||(near(Math.abs(x),.37,.27-Math.max(0,y+.2)*.55)&&y>-.4&&y<-.04)||(grin(x,y)&&x>-.3),icon:'M2 5h12v2h-1v1h-3V7H9V6H7v1H6v1H3V7H2zM6 11h4v-1h1V9h1v2h-1v1H6z'},
 {name:'nerdy',cut:(x,y,l,o)=>{const e=Math.max(Math.abs(Math.abs(x)-.4)/.3,Math.abs(y+.2)/.26);return (e<1&&e>.68)||(Math.abs(x)<.12&&near(y,-.24,.05))||(oval(Math.abs(x-l.x*.6)-.4,y+.2-l.y*.6,.075,.1*o))||grin(x,y)},icon:'M2 4h5v1h2V4h5v4H9V6H7v2H2zM3 5v2h3V5zM10 5v2h3V5zM3 9h1v1h1v1h6v-1h1V9h1v2h-1v1h-1v1H5v-1H4v-1H3z'}
]
const HEAD='M5 0H11V1H13V2H14V3H15V5H16V11H15V13H14V14H13V15H11V16H5V15H3V14H2V13H1V11H0V5H1V3H2V2H3V1H5Z'
// Faces he makes by himself, without a button.
const zed=(d,left,top,n)=>{const i=d.i-left,j=d.j-top;return i>=0&&j>=0&&i<n&&j<n&&(j===0||j===n-1||i+j===n-1)}
const FACES=[...MOODS,
 {name:'straining',cut:(x,y)=>(near(Math.abs(y+.2),(Math.abs(x)-.2)*.6,.055)&&near(Math.abs(x),.35,.17))||(near(x,0,.36)&&near(y,.4,.12)&&!near(y,.4,.025))},
 {name:'dizzy',cut:(x,y)=>(near(Math.abs(Math.abs(x)-.35),Math.abs(y+.22),.055)&&near(y,-.22,.18))||(near(y,.4+.07*Math.sin(x*15),.055)&&near(x,0,.42))},
 {name:'asleep',cut:(x,y)=>(near(Math.hypot(Math.abs(x)-.35,y+.3),.18,.045)&&y>-.26)||oval(x,y-.4,.11,.1),extra:d=>zed(d,17,-20,5)||zed(d,20,-27,6)}
]
const SLEEPY=25000,SURPRISED=3,STRAINING=6,DIZZY=7,ASLEEP=8,CELLS=21.8,STEP=1000/60
const canvas=document.querySelector('canvas'),drawDots=createPainter(canvas)
const calm=matchMedia('(prefers-reduced-motion: reduce)')
let W=0,H=0,scale=1,R=0,cell=0,cx=0,cy=0,dots=[]
let mood=0,shown=0,look={x:0,y:0},open=1,reactUntil=0,nextBlink=3000,settledAt=0
const pointers=new Map(),waves=[]
let frame=0,last=0,debt=0
// hold: the press that is winding him up. charge: how far, from 0 to 1.
let hold=null,charge=0,jelly=0,dizzyAt=-1e9,breathAt=-1e9,lastTouch=performance.now(),pokes=[]

function isLit(d,face){const f=FACES[face];return d.inside?!f.cut(d.u,d.v,look,open):!!f.extra&&f.extra(d)}
// `from` sends the change out in a ring; without it every pixel switches at once.
function redraw(from){
 const now=performance.now()
 for(const d of dots){
  d.next=isLit(d,shown)?1:0
  d.at=from?now+Math.hypot(d.hx-from.x,d.hy-from.y)/R*190+Math.random()*50:0
 }
 if(from)settledAt=now+900
 if(calm.matches)for(const d of dots){d.lit=d.want=d.next;d.at=0}
 wake()
}
function layout(){
 scale=Math.min(2,devicePixelRatio||1)
 W=canvas.width=Math.round(innerWidth*scale);H=canvas.height=Math.round(innerHeight*scale)
 // Old positions mean nothing at the new size.
 pointers.clear();waves.length=0;look={x:0,y:0};hold=null;charge=jelly=0
 if(shown===STRAINING)shown=mood
 if(!W||!H)return
 // Leave room for the mood buttons, which matters on phones held sideways.
 const room=H-92*scale
 R=Math.max(40*scale,Math.min(W*.42,H*.35,room/2-10*scale));cell=R/CELLS;cx=W/2;cy=Math.min(H*.46,room-R)
 dots=[]
 const cols=Math.ceil(W/2/cell),up=Math.ceil(cy/cell),down=Math.ceil((H-cy)/cell)
 for(let i=-cols;i<=cols;i++)for(let j=-up;j<=down;j++){
  const x=i/CELLS,y=j/CELLS
  const d={i,j,back:0,hx:cx+i*cell,hy:cy+j*cell,vx:0,vy:0,u:x*.956+y*.292,v:y*.956-x*.292,inside:x*x+y*y<1,at:0}
  d.x=d.hx;d.y=d.hy;d.lit=d.want=d.next=isLit(d,shown)?1:0
  dots.push(d)
 }
 paint()
}
// Movement runs at a fixed 60 steps a second; faster screens get the
// positions in between.
function paint(back=0){drawDots(dots,W,H,cell,back)}
function step(now){
 const pushes=[]
 for(const p of pointers.values())if(p.down||now-p.moved<140)pushes.push(p)
 charge=hold?Math.min(1,Math.max(0,(now-hold.since-300)/1200)):charge*.8
 if(charge<.002)charge=0
 if(hold&&charge>.12)show(STRAINING,hold)
 jelly=jelly<.01?0:jelly*.97
 // He swells when wound up, breathes when asleep and sways when dizzy.
 const breath=(now-breathAt)/2400,sway=(now-dizzyAt)/2600
 const swell=1+charge*.16+(breath<1?Math.sin(breath*Math.PI)*.035:0)
 const turn=sway<1?Math.sin(sway*Math.PI*6)*.16*(1-sway):0
 const cos=Math.cos(turn)*swell,sin=Math.sin(turn)*swell
 const reach=R*.46,shake=charge*charge*R*.007,drag=.84+jelly*.08
 let moving=pushes.length>0||waves.length>0||charge>0||!!hold||jelly>0||breath<1||sway<1
 for(const d of dots){
  let hx=d.hx,hy=d.hy
  if(d.inside){const x=hx-cx,y=hy-cy;hx=cx+x*cos-y*sin;hy=cy+x*sin+y*cos}
  if(now<d.back){
   // Blown away: drift, and bounce off the edges of the screen.
   d.vx*=.965;d.vy*=.965;d.x+=d.vx;d.y+=d.vy
   if(d.x<0||d.x>W){d.x=Math.min(W,Math.max(0,d.x));d.vx*=-.6}
   if(d.y<0||d.y>H){d.y=Math.min(H,Math.max(0,d.y));d.vy*=-.6}
   moving=true
  }else{
   const pull=.068*Math.min(1,(now-d.back)/600+.08)
   let fx=(hx-d.x)*pull,fy=(hy-d.y)*pull
   for(const p of pushes){
    const dx=d.x-p.x,dy=d.y-p.y,r=Math.sqrt(dx*dx+dy*dy)||1
    if(r<reach){
     // A slow finger parts his pixels; a fast one carries them along.
     const f=(reach-r)*.115*(1-charge)/(1+p.speed*14),carry=(1-r/reach)*.34
     fx+=f*dx/r+p.vx*carry;fy+=f*dy/r+p.vy*carry
    }
   }
   for(const w of waves){
    const dx=d.hx-w.x,dy=d.hy-w.y,r=Math.sqrt(dx*dx+dy*dy)||1,off=Math.abs(r-w.r)
    if(off<R*.2){const f=(1-off/(R*.2))*R*.03*w.power;fx+=f*dx/r;fy+=f*dy/r}
   }
   if(shake&&d.inside){fx+=(Math.random()-.5)*shake;fy+=(Math.random()-.5)*shake}
   d.vx=(d.vx+fx)*drag;d.vy=(d.vy+fy)*drag;d.x+=d.vx;d.y+=d.vy
  }
  if(d.want!==d.next&&now>=d.at)d.want=d.next
  d.lit+=(d.want-d.lit)*.24
  if(Math.abs(d.want-d.lit)<.01)d.lit=d.want
  if(d.want!==d.next||d.lit!==d.want||Math.abs(d.vx)+Math.abs(d.vy)>.04||Math.abs(d.x-d.hx)+Math.abs(d.y-d.hy)>.3)moving=true
 }
 for(const p of pushes){p.vx*=.75;p.vy*=.75;p.speed*=.75}
 for(let i=waves.length-1;i>=0;i--){const w=waves[i];w.r+=R*.055;w.power*=.965;if(w.power<.06)waves.splice(i,1)}
 return moving
}
function explode(from,power){
 const now=performance.now()
 for(const d of dots){
  if(!d.inside)continue
  const dx=d.x-from.x+(Math.random()-.5)*R*.5,dy=d.y-from.y+(Math.random()-.5)*R*.5,r=Math.sqrt(dx*dx+dy*dy)||1
  const speed=R*(.03+Math.random()*.12)*(.35+.65*power)
  d.vx=dx/r*speed;d.vy=dy/r*speed
  d.back=now+(450+Math.random()*750)*(.5+.5*power)
 }
 waves.push({...from,r:0,power:1})
 charge=0;exploded=true;hint.classList.add('done')
 react(SURPRISED,1300,from)
 wake()
}
function tick(now){
 debt=Math.min(debt+now-last,STEP*4);last=now
 let moving=true
 while(debt>=STEP){moving=step(now);debt-=STEP}
 if(!moving)for(const d of dots){d.x=d.hx;d.y=d.hy;d.vx=d.vy=0}
 paint(moving?1-debt/STEP:0)
 // `frame` stays set until here, so nothing in a step can start a second loop.
 frame=moving?requestAnimationFrame(tick):0
}
function wake(){if(!frame){last=performance.now();debt=STEP;frame=requestAnimationFrame(tick)}}

// Moods
const moods=document.querySelector('.moods'),buttons=MOODS.map((m,i)=>{
 const b=document.createElement('button')
 b.type='button';b.setAttribute('aria-label',m.name[0].toUpperCase()+m.name.slice(1))
 b.innerHTML=`<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="${HEAD}"/><path class="cut" fill-rule="evenodd" d="${m.icon}"/></svg>`
 b.onclick=()=>setMood(i)
 moods.append(b);return b
})
function setMood(i){
 mood=(i+MOODS.length)%MOODS.length;reactUntil=0;dizzyAt=-1e9;lastTouch=performance.now()
 buttons.forEach((b,n)=>b.setAttribute('aria-pressed',n===mood))
 canvas.setAttribute('aria-label','Pixel smiley: '+MOODS[mood].name)
 show(mood,{x:cx,y:cy})
}
// A face that passes; his mood comes back afterwards.
function react(face,ms,from){reactUntil=performance.now()+ms;show(face,from)}
function show(face,from){if(face!==shown){shown=face;open=1;redraw(from)}}

// Pointers
const hint=document.querySelector('.hint')
let exploded=false,hinted=false
const invite=()=>{hint.textContent=calm.matches?'Pick a mood.':'Go on, poke him.'}
invite()
const at=e=>({x:e.clientX*W/innerWidth,y:e.clientY*H/innerHeight})
function lookAt(p){
 // Whole cells only, so his eyes stay on the grid.
 const snap=v=>Math.round(v*CELLS)/CELLS,dx=p?p.x-cx:0,dy=p?p.y-cy:0,far=Math.max(R*.5,Math.hypot(dx,dy))
 const x=snap(dx/far*.1),y=snap(dy/far*.08)
 if(x===look.x&&y===look.y)return
 look={x,y}
 if(performance.now()>settledAt)redraw()
}
const onFace=p=>Math.hypot(p.x-cx,p.y-cy)<R
function poke(p){
 const now=performance.now()
 waves.push({...p,r:0,power:1});if(waves.length>8)waves.shift()
 if(onFace(p)&&now-dizzyAt>2600){
  pokes=pokes.filter(t=>now-t<2500);pokes.push(now)
  if(pokes.length>5){pokes=[];dizzyAt=now;react(DIZZY,2700,p)}
  else react(SURPRISED,750,p)
 }
 hint.classList.add('done')
 // Once he's been poked, let people in on the bigger trick.
 if(!hinted){hinted=true;setTimeout(()=>{if(!exploded&&!calm.matches){hint.textContent='Now press and hold.';hint.classList.remove('done');setTimeout(()=>hint.classList.add('done'),9000)}},3500)}
 wake()
}
// Let go: a full wind-up goes off, a short one just settles.
function release(fire){
 if(!hold)return
 const from=hold;hold=null
 if(fire&&charge>.12)explode(from,charge)
 else if(shown===STRAINING)react(SURPRISED,300,from)
 wake()
}
// Anything the visitor does wakes him up.
function stir(){
 lastTouch=performance.now()
 if(shown!==ASLEEP)return
 breathAt=-1e9
 waves.push({x:cx,y:cy,r:0,power:.8});react(SURPRISED,700,{x:cx,y:cy})
}
for(const type of ['pointerdown','pointermove','keydown'])addEventListener(type,stir,true)
canvas.addEventListener('pointerdown',e=>{
 if(e.button)return
 const p=at(e);hint.classList.add('done')
 if(calm.matches)return
 try{canvas.setPointerCapture(e.pointerId)}catch{}
 pointers.set(e.pointerId,{...p,down:true,moved:performance.now(),vx:0,vy:0,speed:0})
 poke(p)
 if(!hold&&onFace(p))hold={...p,id:e.pointerId,since:performance.now()}
})
canvas.addEventListener('pointermove',e=>{
 if(calm.matches)return
 const p=at(e),now=performance.now(),was=pointers.get(e.pointerId)
 let vx=0,vy=0
 if(was&&now-was.moved<120){const steps=Math.max(.5,(now-was.moved)/STEP);vx=(p.x-was.x)/steps*.6+was.vx*.4;vy=(p.y-was.y)/steps*.6+was.vy*.4}
 const fast=Math.hypot(vx,vy),cap=Math.min(1,R*.3/(fast||1));vx*=cap;vy*=cap
 const speed=Math.min(.3,fast/R)
 pointers.set(e.pointerId,{...p,down:e.buttons>0,moved:now,vx,vy,speed})
 if(speed>.06)jelly=1
 // Wandering off means a drag, not a wind-up.
 if(hold&&hold.id===e.pointerId&&Math.hypot(p.x-hold.x,p.y-hold.y)>R*.22)release(false)
 lookAt(p);wake()
})
function lift(e){
 if(hold&&hold.id===e.pointerId)release(e.type==='pointerup')
 const p=pointers.get(e.pointerId);if(!p)return
 if(e.pointerType==='mouse'&&e.type==='pointerup')p.down=false;else pointers.delete(e.pointerId)
 if(!pointers.size)lookAt()
}
for(const type of ['pointerup','pointercancel','pointerleave'])canvas.addEventListener(type,lift)
addEventListener('blur',()=>{release(false);pointers.clear();lookAt()})
canvas.addEventListener('contextmenu',e=>e.preventDefault())
addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(e.key>='1'&&e.key<=String(MOODS.length))setMood(e.key-1)
 else if(e.key==='ArrowRight')setMood(mood+1)
 else if(e.key==='ArrowLeft')setMood(mood-1)
 else if(e.key===' '&&!e.repeat&&!e.target.closest('button,a')){hint.classList.add('done');if(!calm.matches){const p={x:cx,y:cy};poke(p);hold=hold||{...p,id:'space',since:performance.now()}}}
})
addEventListener('keyup',e=>{if(e.key===' '&&hold&&hold.id==='space')release(true)})

// Small signs of life: recover from a poke, and blink now and then.
setInterval(()=>{
 const now=performance.now()
 // Nobody can hold on forever.
 if(hold&&now-hold.since>6000)release(true)
 if(reactUntil&&now>reactUntil&&!hold){reactUntil=0;show(mood,{x:cx,y:cy})}
 if(document.hidden||calm.matches)return
 if(hold)lastTouch=now
 if(shown===ASLEEP){
  // Stop breathing after a few minutes, so a forgotten tab costs nothing.
  if(now-breathAt>5200&&now-lastTouch<240000){breathAt=now;wake()}
  return
 }
 if(now-lastTouch>SLEEPY&&!reactUntil){show(ASLEEP,{x:cx,y:cy});return}
 if(now>nextBlink&&!reactUntil&&now>settledAt){
  nextBlink=now+2600+Math.random()*3800
  open=.14;redraw()
  // A mood change already reopens his eyes; redrawing would cut its ring short.
  setTimeout(()=>{open=1;if(performance.now()>settledAt)redraw()},130)
 }
},80)
calm.addEventListener('change',()=>{invite();dizzyAt=breathAt=-1e9;lastTouch=performance.now();pointers.clear();waves.length=0;look={x:0,y:0};open=1;reactUntil=0;shown=mood;layout()})
addEventListener('resize',layout)
layout()
setMood(0)
// A hello ripple, so it's clear the pixels move.
setTimeout(()=>{if(!calm.matches){waves.push({x:cx,y:cy,r:0,power:.8});wake()}},900)
