import { useCallback, useEffect, useRef, useState } from 'react'
import './devils-trial.css'

type GameStatus = 'ready' | 'playing' | 'dead' | 'complete' | 'won'
type Platform = { x: number; y: number; w: number; h: number; kind?: 'normal' | 'fragile' | 'moving' }
type Trap = { x: number; y: number; w: number; type: 'spikes' | 'pop' | 'drop' | 'ceiling' | 'fake-door' | 'moving'; triggered?: boolean; timer?: number; originalX?: number }
type Level = { name: string; width: number; platforms: Platform[]; traps: Trap[]; doorX: number; hint: string }

const authoredLevels: Level[] = [
  {
    name: 'THE FALSE PROMISE', width: 1900, doorX: 1780, hint: 'The safest-looking path is rarely safe.',
    platforms: [
      {x:0,y:450,w:420,h:90},{x:480,y:450,w:260,h:90},{x:800,y:450,w:280,h:90},
      {x:1150,y:450,w:270,h:90},{x:1490,y:450,w:410,h:90},
      {x:565,y:350,w:125,h:22,kind:'fragile'},{x:900,y:345,w:130,h:22},
      {x:1260,y:350,w:130,h:22,kind:'fragile'}
    ],
    traps: [
      {x:420,y:450,w:60,type:'drop'},{x:740,y:450,w:60,type:'spikes'},
      {x:1080,y:450,w:70,type:'pop'},{x:1420,y:450,w:70,type:'spikes'},
      {x:1630,y:450,w:90,type:'pop'}
    ]
  },
  {
    name: 'THE VANISHING ROAD', width: 2100, doorX: 1980, hint: 'Some platforms only exist until you trust them.',
    platforms: [
      {x:0,y:450,w:330,h:90},{x:390,y:450,w:220,h:90},{x:680,y:410,w:170,h:24,kind:'fragile'},
      {x:920,y:360,w:160,h:24,kind:'fragile'},{x:1160,y:410,w:190,h:24},
      {x:1410,y:450,w:260,h:90},{x:1740,y:450,w:360,h:90},
      {x:480,y:330,w:110,h:22},{x:1510,y:340,w:120,h:22}
    ],
    traps: [
      {x:330,y:450,w:60,type:'drop'},{x:610,y:450,w:70,type:'spikes'},
      {x:850,y:410,w:70,type:'pop'},{x:1080,y:360,w:80,type:'drop'},
      {x:1350,y:450,w:60,type:'spikes'},{x:1670,y:450,w:70,type:'pop'},
      {x:1830,y:450,w:90,type:'spikes'}
    ]
  },
  {
    name: 'THE LAST EXIT', width: 2300, doorX: 2170, hint: 'You made it this far. The door knows.',
    platforms: [
      {x:0,y:450,w:360,h:90},{x:430,y:410,w:160,h:24},{x:650,y:360,w:150,h:24,kind:'fragile'},
      {x:880,y:410,w:170,h:24},{x:1130,y:450,w:260,h:90},{x:1470,y:390,w:160,h:24,kind:'fragile'},
      {x:1710,y:350,w:160,h:24},{x:1940,y:450,w:360,h:90}
    ],
    traps: [
      {x:360,y:450,w:70,type:'spikes'},{x:590,y:410,w:60,type:'pop'},
      {x:800,y:360,w:80,type:'drop'},{x:1050,y:410,w:80,type:'spikes'},
      {x:1390,y:450,w:80,type:'pop'},{x:1630,y:390,w:80,type:'drop'},
      {x:1870,y:450,w:70,type:'spikes'},{x:2050,y:450,w:80,type:'pop'}
    ]
  }
]

// Expand the handcrafted starter chambers into a 12-stage progression.
// Each later pass changes hazard timing and placement rather than merely increasing speed.
const levels: Level[] = Array.from({length:12},(_,index)=>{
  const base=authoredLevels[index%authoredLevels.length];
  const cycle=Math.floor(index/authoredLevels.length);
  const traps=base.traps.map((trap,i)=>{
    const copy={...trap};
    if(cycle===1 && i%3===0) copy.type='ceiling' as const;
    if(cycle===2 && i%3===1) copy.type='moving' as const;
    if(cycle===3 && i%2===0) copy.type='fake-door' as const;
    copy.triggered=false; copy.timer=0; copy.originalX=copy.x;
    return copy;
  });
  return {...base,name:cycle===0?base.name:cycle===1?'THE CEILING LIES':cycle===2?'NO GROUND IS SAFE':'THE EXIT IS A TRAP',hint:cycle===0?base.hint:cycle===1?'Look above you. The floor is not the only danger.':cycle===2?'Some hazards move when you get close.':'Even the exit can betray you.',traps};
});


type SoundKit = { ctx: AudioContext; master: GainNode; timer: number | null }
function makeSoundKit(): SoundKit | null {
  const Ctor = window.AudioContext || (window as any).webkitAudioContext
  if (!Ctor) return null
  const ctx: AudioContext = new Ctor()
  const master = ctx.createGain(); master.gain.value = 0.48; master.connect(ctx.destination)
  const music = ctx.createGain(); music.gain.value = 0.08; music.connect(master)
  const low = ctx.createOscillator(); low.type = 'triangle'; low.frequency.value = 55
  const mid = ctx.createOscillator(); mid.type = 'sine'; mid.frequency.value = 82.4
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 240
  low.connect(filter); mid.connect(filter); filter.connect(music); low.start(); mid.start()
  const notes = [110,130.81,98,146.83,110,164.81,98,123.47]; let step = 0
  const timer = window.setInterval(() => {
    if (ctx.state !== 'running') return
    const o=ctx.createOscillator(), g=ctx.createGain(), t=ctx.currentTime
    o.type='triangle'; o.frequency.setValueAtTime(notes[step++ % notes.length],t)
    g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.10,t+.025); g.gain.exponentialRampToValueAtTime(.0001,t+.42)
    o.connect(g); g.connect(music); o.start(t); o.stop(t+.45)
  },520)
  return {ctx,master,timer}
}
function soundEffect(kit: SoundKit | null, kind: 'jump'|'trap'|'death'|'clear'|'click') {
  if (!kit || kit.ctx.state !== 'running') return
  const data = {
    jump:[260,510,'square',.12,.12], trap:[190,65,'sawtooth',.28,.20],
    death:[180,38,'triangle',.62,.24], clear:[390,880,'triangle',.55,.18],
    click:[520,680,'square',.06,.07]
  } as const
  const [a,b,wave,duration,volume]=data[kind], t=kit.ctx.currentTime
  const o=kit.ctx.createOscillator(), g=kit.ctx.createGain()
  o.type=wave; o.frequency.setValueAtTime(a,t); o.frequency.exponentialRampToValueAtTime(b,t+duration)
  g.gain.setValueAtTime(volume,t); g.gain.exponentialRampToValueAtTime(.0001,t+duration)
  o.connect(g); g.connect(kit.master); o.start(t); o.stop(t+duration+.02)
}

const clamp = (n:number,min:number,max:number) => Math.max(min,Math.min(max,n))

export default function DevilsTrial() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const soundRef = useRef<SoundKit | null>(null)
  const soundEnabledRef = useRef(true)
  const [soundEnabled,setSoundEnabled] = useState(true)
  const [portrait,setPortrait] = useState(false)
  useEffect(() => {
    const mq=window.matchMedia('(orientation: portrait) and (max-width: 900px)')
    const update=()=>setPortrait(mq.matches)
    update(); mq.addEventListener?.('change',update); window.addEventListener('resize',update)
    return()=>{mq.removeEventListener?.('change',update);window.removeEventListener('resize',update)}
  }, [])
  useEffect(() => { soundEnabledRef.current=soundEnabled; if(soundRef.current) soundRef.current.master.gain.value=(soundEnabled ? 0.48 : 0) },[soundEnabled])
  useEffect(() => () => { const kit=soundRef.current; if(kit){window.clearInterval(kit.timer);kit.ctx.close()} },[])
  const held = useRef<Record<string,boolean>>({})
  const gameRef = useRef<{x:number;y:number;vx:number;vy:number;grounded:boolean;camera:number;dead:boolean;won:boolean;deaths:number;traps:Trap[];broken:Set<number>;level:number}>({
    x:70,y:390,vx:0,vy:0,grounded:false,camera:0,dead:false,won:false,deaths:0,traps:[],broken:new Set(),level:0
  })
  const [status,setStatus] = useState<GameStatus>('ready')
  const [level,setLevel] = useState(0)
  const [deaths,setDeaths] = useState(0)
  const [notice,setNotice] = useState('A door. A path. A terrible idea.')
  const [resetKey,setResetKey] = useState(0)

  const begin = useCallback((nextLevel=0) => {
    const g=gameRef.current
    if(!soundRef.current) soundRef.current=makeSoundKit()
    soundRef.current?.ctx.resume()
    if(soundEnabledRef.current) soundEffect(soundRef.current,'click')
    g.x=70;g.y=390;g.vx=0;g.vy=0;g.grounded=false;g.camera=0;g.dead=false;g.won=false;g.traps=levels[nextLevel].traps.map(t=>({...t}));g.broken=new Set();g.level=nextLevel
    setLevel(nextLevel);setStatus('playing');setNotice(levels[nextLevel].hint);setResetKey(v=>v+1)
  },[])

  const restart = useCallback(() => {
    const g=gameRef.current
    g.deaths+=1;setDeaths(g.deaths)
    begin(level)
  },[begin,level])

  useEffect(() => {
    if(status!=='playing') return
    const canvas=canvasRef.current
    const ctx=canvas?.getContext('2d')
    if(!canvas||!ctx) return
    const g=gameRef.current
    let frame=0, raf=0, last=0, ended=false
    const W=960,H=540
    const keyDown=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup',' ','a','d','w'].includes(k))e.preventDefault();held.current[k]=true}
    const keyUp=(e:KeyboardEvent)=>{held.current[e.key.toLowerCase()]=false}
    window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp)
    const draw=(now:number)=>{
      const dt=Math.min((now-last)/16.67||1,2);last=now;frame++
      const L=levels[g.level]
      if(!g.dead&&!g.won){
        const left=held.current['arrowleft']||held.current.a
        const right=held.current['arrowright']||held.current.d
        const jump=held.current['arrowup']||held.current.w||held.current[' ']
        const jumpPressed=jump&&!((g as any).jumpWasHeld)
        ;(g as any).jumpWasHeld=jump
        g.vx=left?-4.2:right?4.2:g.vx*.72
        if(jumpPressed&&g.grounded){g.vy=-12.2;g.grounded=false;if(soundEnabledRef.current)soundEffect(soundRef.current,'jump')}
        const prevY=g.y
        g.x=clamp(g.x+g.vx*dt,0,L.width-28)
        g.vy=Math.min(g.vy+.58*dt,14)
        g.y+=g.vy*dt
        g.grounded=false

        // Fragile platforms crack after the player lands on them.
        L.platforms.forEach((p,i)=>{
          if(g.broken.has(i))return
          const wasAbove=prevY+30<=p.y+8
          if(g.x+23>p.x&&g.x+5<p.x+p.w&&g.y+30>=p.y&&g.y+30<=p.y+18+Math.max(0,g.vy*dt)&&g.vy>=0&&wasAbove){
            g.y=p.y-30;g.vy=0;g.grounded=true
            if(p.kind==='fragile'&&frame%1===0){const count=(g as any).cracks||( (g as any).cracks={});count[i]=(count[i]||0)+1;if(count[i]>32)g.broken.add(i)}
          }
        })
        g.traps.forEach(t=>{
          if(t.triggered)return
          const overlaps=g.x+22>t.x&&g.x+5<t.x+t.w&&g.y+30>t.y-8&&g.y+30<t.y+42
          if(overlaps){t.triggered=true;t.timer=0;if(soundEnabledRef.current)soundEffect(soundRef.current,'trap')}
        })
        g.traps.forEach(t=>{
          if(!t.triggered)return
          t.timer=(t.timer||0)+dt
          if(t.type==='drop'&&t.timer>8&&g.x+22>t.x&&g.x+5<t.x+t.w&&g.y+30>t.y-12){g.dead=true}
          if(t.type==='ceiling'&&t.timer>7&&t.timer<70&&g.x+22>t.x&&g.x+5<t.x+t.w&&g.y<t.y+78){g.dead=true}
          if(t.type==='moving'&&t.timer>5&&Math.abs(g.x-(t.originalX??t.x))<95&&g.y+30>t.y-45&&g.y<t.y+25){g.dead=true}
          if(t.type==='fake-door'&&t.timer>12&&g.x+25>t.x&&g.x<t.x+t.w&&g.y+30>t.y-65){g.dead=true}
          if(t.type==='spikes'&&t.timer>5&&g.x+22>t.x-5&&g.x+5<t.x+t.w+5&&g.y+30>t.y-42){g.dead=true}
          if(t.type==='pop'&&t.timer>10&&t.timer<48&&g.x+22>t.x-4&&g.x+5<t.x+t.w+4&&g.y+30>t.y-55){g.dead=true}
        })
        if(g.y>H+100)g.dead=true
        if(g.x>L.doorX-12&&g.y>350&&g.grounded){g.won=true}
        g.camera=clamp(g.x-300,0,L.width-W)
      }
      if(g.dead&&!ended){ended=true;if(soundEnabledRef.current)soundEffect(soundRef.current,'death');setStatus('dead');setNotice('The level was lying. Obviously.');setDeaths(g.deaths+1);g.deaths+=1}
      if(g.won&&!ended){ended=true;if(soundEnabledRef.current)soundEffect(soundRef.current,'clear');setStatus(g.level===levels.length-1?'won':'complete');setNotice(g.level===levels.length-1?'The Devil has been defeated. For now.':'Door reached. The next room is worse.')}
      const cam=g.camera
      ctx.clearRect(0,0,W,H)
      // Deep-purple night sky and distant castle silhouettes.
      const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#100b21');sky.addColorStop(.65,'#211336');sky.addColorStop(1,'#090711');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H)
      ctx.fillStyle='#2b1b42'
      for(let i=0;i<14;i++){const x=((i*170-cam*.24)%1500+1500)%1500-100;const h=95+(i*47%120);ctx.fillRect(x,330-h,74,h+80);ctx.fillRect(x+22,310-h,30,20);ctx.fillRect(x+29,280-h,16,30)}
      // Distant glowing moon.
      ctx.fillStyle='#d5b36c';ctx.globalAlpha=.12;ctx.beginPath();ctx.arc(760,115,62,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1
      ctx.fillStyle='#e7c77e';ctx.globalAlpha=.55;ctx.fillRect(756,50,4,4);ctx.fillRect(840,180,3,3);ctx.fillRect(630,220,3,3);ctx.globalAlpha=1
      // Platforms.
      L.platforms.forEach((p,i)=>{
        if(g.broken.has(i))return
        const x=Math.round(p.x-cam);if(x+p.w<0||x>W)return
        ctx.fillStyle=p.kind==='fragile'?'#73513f':'#3b2b50';ctx.fillRect(x,p.y,p.w,p.h)
        ctx.fillStyle=p.kind==='fragile'?'#d19b5c':'#9b7749';ctx.fillRect(x,p.y,p.w,5)
        ctx.fillStyle='#171023';for(let tx=x+10;tx<x+p.w-5;tx+=28)ctx.fillRect(tx,p.y+12,3,3)
        if(p.kind==='fragile'){ctx.strokeStyle='#d4a36b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+p.w/2,p.y+5);ctx.lineTo(x+p.w/2-8,p.y+14);ctx.lineTo(x+p.w/2+2,p.y+19);ctx.stroke()}
      })
      // Trap animations.
      g.traps.forEach(t=>{
        const x=Math.round(t.x-cam);if(x+t.w<0||x>W)return
        if(t.type==='drop'&&t.triggered&&(t.timer||0)>8){ctx.fillStyle='#090711';ctx.fillRect(x,t.y,t.w,100)}
        if(t.type==='spikes'&&t.triggered&&(t.timer||0)>5){ctx.fillStyle='#c6a66b';for(let sx=x-4;sx<x+t.w+4;sx+=15){ctx.beginPath();ctx.moveTo(sx,t.y);ctx.lineTo(sx+7,t.y-38);ctx.lineTo(sx+14,t.y);ctx.fill()}}
        if(t.type==='ceiling'&&t.triggered&&(t.timer||0)>7&&(t.timer||0)<70){ctx.fillStyle='#d7c18b';ctx.fillRect(x,t.y-20,t.w,18);for(let sx=x;sx<x+t.w;sx+=16){ctx.beginPath();ctx.moveTo(sx,t.y-2);ctx.lineTo(sx+8,t.y+28);ctx.lineTo(sx+16,t.y-2);ctx.fill()}}
        if(t.type==='moving'){const bob=Math.sin(frame*.09+(t.x*.01))*24;ctx.fillStyle='#c9a45e';ctx.fillRect(x,t.y-30+bob,t.w,12);ctx.fillStyle='#23172f';ctx.fillRect(x+5,t.y-26+bob,t.w-10,4)}
        if(t.type==='fake-door'&&t.triggered){ctx.fillStyle='#a83e48';ctx.fillRect(x,t.y-72,t.w,72);ctx.fillStyle='#170e20';ctx.fillRect(x+7,t.y-64,t.w-14,64)}
        if(t.type==='pop'&&t.triggered&&(t.timer||0)>10&&(t.timer||0)<48){ctx.fillStyle='#d9c184';for(let sx=x;sx<x+t.w;sx+=18){ctx.beginPath();ctx.moveTo(sx,t.y);ctx.lineTo(sx+9,t.y-48);ctx.lineTo(sx+18,t.y);ctx.fill()}}
      })
      // Goal portal.
      const door=L.doorX-cam
      const doorTrap=g.traps.find(t=>t.type==='fake-door'&&Math.abs(t.x-L.doorX)<130)
      if(doorTrap&&g.x>doorTrap.x-100){doorTrap.triggered=true;doorTrap.timer=(doorTrap.timer||0)+dt}
      ctx.fillStyle='#b58a45';ctx.fillRect(door,362,50,88);ctx.fillStyle='#1b1028';ctx.fillRect(door+7,370,36,80)
      ctx.fillStyle='#e4c477';ctx.fillRect(door+17,384,16,66);ctx.fillStyle='#f7d994';ctx.fillRect(door+34,407,4,4)
      ctx.globalAlpha=.2+Math.sin(frame*.08)*.08;ctx.fillStyle='#e6c476';ctx.fillRect(door-12,352,74,4);ctx.globalAlpha=1
      // Pixel hero: crown, cape, armour and bright eyes.
      const px=Math.round(g.x-cam),py=Math.round(g.y)
      ctx.fillStyle='#7a3b9f';ctx.fillRect(px+1,py+10,8,19);ctx.fillRect(px-3,py+17,7,15);ctx.fillRect(px+19,py+17,7,15)
      ctx.fillStyle='#d2a957';ctx.fillRect(px+5,py+1,17,5);ctx.fillRect(px+7,py-5,4,7);ctx.fillRect(px+14,py-8,4,10);ctx.fillRect(px+20,py-4,4,6)
      ctx.fillStyle='#322342';ctx.fillRect(px+4,py+7,20,17);ctx.fillStyle='#c49a55';ctx.fillRect(px+5,py+9,18,3)
      ctx.fillStyle='#17101f';ctx.fillRect(px+6,py+12,16,9);ctx.fillStyle='#e7c87c';ctx.fillRect(px+17,py+13,3,3)
      ctx.fillStyle='#292033';ctx.fillRect(px+5,py+24,7,7);ctx.fillRect(px+17,py+24,7,7)
      ctx.fillStyle='#d1ad65';ctx.fillRect(px+4,py+29,9,3);ctx.fillRect(px+16,py+29,9,3)
      // Ground glow and HUD vignette.
      ctx.fillStyle='#d3a85f';ctx.globalAlpha=.12;ctx.fillRect(0,449,W,2);ctx.globalAlpha=1
      ctx.fillStyle='#090711';ctx.globalAlpha=.35;ctx.fillRect(0,0,W,38);ctx.globalAlpha=1
      ctx.fillStyle='#e8d29a';ctx.font='bold 12px monospace';ctx.fillText('ROOM '+String(g.level+1).padStart(2,'0')+'  /  '+L.name,22,24)
      ctx.fillStyle='#aa9ab7';ctx.font='10px monospace';ctx.fillText('DEATHS '+g.deaths,830,24)
      raf=requestAnimationFrame(draw)
    }
    raf=requestAnimationFrame(draw)
    return()=>{cancelAnimationFrame(raf);window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp)}
  },[status,level,resetKey])

  const setControl=(key:string,on:boolean)=>{held.current[key]=on}
  const handleNext=()=>{if(level<levels.length-1)begin(level+1);else{setStatus('won');setNotice('You conquered all twelve rooms.')}}
  return <main className="devil-shell">
    <header className="devil-top"><a className="devil-brand" href="/"><span className="devil-crest">R</span><span>REGALIUM <b>ARCADE</b></span></a><div className="devil-network"><i/> DEVIL'S TRIAL <span>•</span> PROTOTYPE 0.1</div><a className="devil-back" href="/">BACK TO ARENA ↗</a></header>
    <section className="devil-intro"><div><div className="devil-kicker">A REGALIUM ORIGINAL · PLATFORM TRIALS</div><h1>THE DEVIL'S <em>TRIAL.</em></h1><p>One door. A thousand ways to regret walking towards it.</p></div><div className="devil-stats"><span>ROOM <b>{String(level+1).padStart(2,'0')}/12</b></span><span>DEATHS <b>{deaths}</b></span></div></section>
    <section className="devil-gameframe">
      <div className="devil-gamebar"><span><i/> {status==='playing'?'TRIAL IN PROGRESS':'TRIAL CHAMBER'}</span><span>MOVE <b>A / D</b> OR <b>← / →</b> &nbsp; JUMP <b>W / ↑ / SPACE</b></span><button className="devil-sound" onClick={()=>{setSoundEnabled(v=>!v);if(!soundRef.current)soundRef.current=makeSoundKit();soundRef.current?.ctx.resume()}}>{soundEnabled?'♫ SOUND ON':'♫ MUTED'}</button></div>
      <div className="devil-stage"><canvas ref={canvasRef} width={960} height={540} aria-label="Devil's Trial 2D platform game"/>
        {status!=='playing'&&<div className="devil-overlay"><div className="devil-overlay-card">
          <div className="devil-overline">{status==='ready'?'WELCOME, BRAVE ONE':status==='dead'?'A SMALL SETBACK':status==='complete'?'ROOM CLEARED': 'THE TRIAL IS COMPLETE'}</div>
          <h2>{status==='ready'?'THE EXIT IS THAT WAY.':status==='dead'?'THAT WAS UNFORTUNATE.':status==='complete'?'YOU FOUND THE EXIT.':'YOU BEAT THE DEVIL.'}</h2>
          <p>{status==='ready'?'Reach the golden door. Watch the floor. Trust absolutely nothing.':status==='dead'?'The traps are dishonest. You have been warned.':status==='complete'?'The next chamber is already preparing something unpleasant.':'Twelve rooms conquered. Your legend begins here.'}</p>
          {status==='ready'&&<button onClick={()=>begin(0)}>ENTER THE TRIAL <span>↗</span></button>}
          {status==='dead'&&<button onClick={()=>begin(level)}>TRY AGAIN <span>↻</span></button>}
          {status==='complete'&&<button onClick={handleNext}>ENTER ROOM 0{level+2} <span>↗</span></button>}
          {status==='won'&&<button onClick={()=>{setDeaths(0);gameRef.current.deaths=0;begin(0)}}>PLAY AGAIN <span>↻</span></button>}
        </div></div>}
      </div>
      <div className="devil-gamefoot"><span>{notice}</span><button onClick={()=>begin(level)}>RESTART ROOM ↻</button></div>
    </section>
    {portrait&&status==='playing'&&<div className="devil-rotate"><div className="devil-rotate-card"><div className="devil-rotate-icon">↻</div><h2>TURN YOUR PHONE</h2><p>Devil's Trial is best played in landscape. Rotate your phone for the full-screen experience.</p><button onClick={()=>setPortrait(false)}>PLAY IN PORTRAIT</button></div></div>}
    <section className="devil-controls">
      <div className="devil-dpad"><button onPointerDown={()=>setControl('arrowleft',true)} onPointerUp={()=>setControl('arrowleft',false)} onPointerLeave={()=>setControl('arrowleft',false)}>←</button><button onPointerDown={()=>setControl('arrowright',true)} onPointerUp={()=>setControl('arrowright',false)} onPointerLeave={()=>setControl('arrowright',false)}>→</button></div>
      <button className="devil-jump" onPointerDown={()=>setControl(' ',true)} onPointerUp={()=>setControl(' ',false)} onPointerLeave={()=>setControl(' ',false)}>JUMP</button>
      <span>TOUCH CONTROLS · ALSO SUPPORTS KEYBOARD</span>
    </section>
    <footer className="devil-footer"><span>✦ REGALIUM ARCADE</span><span>GAMEPLAY PROTOTYPE · RGLM REWARDS NOT YET ENABLED</span></footer>
  </main>
}
