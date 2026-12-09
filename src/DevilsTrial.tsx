import { useCallback, useEffect, useRef, useState } from 'react'
import './devils-trial.css'

type GameStatus = 'ready' | 'playing' | 'dead' | 'complete' | 'won' | 'select'
type Platform = { x: number; y: number; w: number; h: number; kind?: 'normal' | 'fragile' | 'moving' }
type Trap = { x: number; y: number; w: number; type: 'spikes' | 'pop' | 'drop' | 'ceiling' | 'fake-door' | 'moving'; triggered?: boolean; timer?: number; originalX?: number }
type Level = { name: string; width: number; platforms: Platform[]; traps: Trap[]; doorX: number; hint: string }

const levels: Level[] = [
  { name:'THE FALSE PROMISE', width:1900, doorX:1780, hint:'The safest-looking path is rarely safe.',
    platforms:[{x:0,y:450,w:420,h:90},{x:480,y:450,w:260,h:90},{x:800,y:450,w:280,h:90},{x:1150,y:450,w:270,h:90},{x:1490,y:450,w:410,h:90},{x:565,y:350,w:125,h:22,kind:'fragile'},{x:900,y:345,w:130,h:22},{x:1260,y:350,w:130,h:22,kind:'fragile'}],
    traps:[{x:420,y:450,w:60,type:'drop'},{x:740,y:450,w:60,type:'spikes'},{x:1080,y:450,w:70,type:'pop'},{x:1420,y:450,w:70,type:'spikes'},{x:1630,y:450,w:90,type:'pop'}]},
  { name:'THE VANISHING ROAD', width:2100, doorX:1980, hint:'Some platforms only exist until you trust them.',
    platforms:[{x:0,y:450,w:330,h:90},{x:390,y:450,w:220,h:90},{x:680,y:410,w:170,h:24,kind:'fragile'},{x:920,y:360,w:160,h:24,kind:'fragile'},{x:1160,y:410,w:190,h:24},{x:1410,y:450,w:260,h:90},{x:1740,y:450,w:360,h:90},{x:480,y:330,w:110,h:22},{x:1510,y:340,w:120,h:22}],
    traps:[{x:330,y:450,w:60,type:'drop'},{x:610,y:450,w:70,type:'spikes'},{x:850,y:410,w:70,type:'pop'},{x:1080,y:360,w:80,type:'drop'},{x:1350,y:450,w:60,type:'spikes'},{x:1670,y:450,w:70,type:'pop'},{x:1830,y:450,w:90,type:'spikes'}]},
  { name:'THE LAST EXIT', width:2300, doorX:2170, hint:'You made it this far. The door knows.',
    platforms:[{x:0,y:450,w:360,h:90},{x:430,y:410,w:160,h:24},{x:650,y:360,w:150,h:24,kind:'fragile'},{x:880,y:410,w:170,h:24},{x:1130,y:450,w:260,h:90},{x:1470,y:390,w:160,h:24,kind:'fragile'},{x:1710,y:350,w:160,h:24},{x:1940,y:450,w:360,h:90}],
    traps:[{x:360,y:450,w:70,type:'spikes'},{x:590,y:410,w:60,type:'pop'},{x:800,y:360,w:80,type:'drop'},{x:1050,y:410,w:80,type:'spikes'},{x:1390,y:450,w:80,type:'pop'},{x:1630,y:390,w:80,type:'drop'},{x:1870,y:450,w:70,type:'spikes'},{x:2050,y:450,w:80,type:'pop'}]},
  { name:'MIND THE CEILING', width:1900, doorX:1770, hint:'The ceiling is part of the trap. Keep moving.',
    platforms:[{x:0,y:450,w:300,h:90},{x:370,y:450,w:260,h:90},{x:700,y:400,w:180,h:24},{x:950,y:400,w:220,h:24},{x:1240,y:450,w:240,h:90},{x:1550,y:450,w:350,h:90}],
    traps:[{x:300,y:450,w:70,type:'ceiling'},{x:630,y:450,w:70,type:'ceiling'},{x:880,y:400,w:70,type:'pop'},{x:1170,y:400,w:70,type:'ceiling'},{x:1480,y:450,w:70,type:'spikes'}]},
  { name:'THE MOVING TARGET', width:2050, doorX:1920, hint:'Wait for the rhythm. Then commit.',
    platforms:[{x:0,y:450,w:350,h:90},{x:420,y:420,w:160,h:22},{x:650,y:370,w:170,h:22},{x:900,y:420,w:170,h:22},{x:1150,y:450,w:250,h:90},{x:1480,y:400,w:160,h:22},{x:1710,y:450,w:340,h:90}],
    traps:[{x:350,y:450,w:70,type:'moving'},{x:580,y:420,w:70,type:'spikes'},{x:820,y:370,w:80,type:'moving'},{x:1070,y:420,w:80,type:'pop'},{x:1400,y:450,w:80,type:'moving'},{x:1640,y:400,w:70,type:'spikes'}]},
  { name:'A VERY SHORTCUT', width:2150, doorX:2020, hint:'The direct route is not always the fastest.',
    platforms:[{x:0,y:450,w:450,h:90},{x:520,y:450,w:230,h:90},{x:820,y:350,w:170,h:22,kind:'fragile'},{x:1060,y:450,w:230,h:90},{x:1370,y:390,w:170,h:22},{x:1610,y:450,w:540,h:90},{x:600,y:300,w:120,h:22}],
    traps:[{x:450,y:450,w:70,type:'drop'},{x:750,y:450,w:70,type:'pop'},{x:990,y:350,w:70,type:'spikes'},{x:1290,y:450,w:80,type:'drop'},{x:1540,y:390,w:70,type:'moving'},{x:1810,y:450,w:90,type:'spikes'}]},
  { name:'THE FLOOR IS LYING', width:1950, doorX:1820, hint:'Watch the ground beneath your feet.',
    platforms:[{x:0,y:450,w:280,h:90},{x:350,y:450,w:210,h:90,kind:'fragile'},{x:630,y:450,w:210,h:90},{x:910,y:450,w:210,h:90,kind:'fragile'},{x:1190,y:450,w:210,h:90},{x:1470,y:450,w:480,h:90}],
    traps:[{x:280,y:450,w:70,type:'drop'},{x:560,y:450,w:70,type:'spikes'},{x:840,y:450,w:70,type:'drop'},{x:1120,y:450,w:70,type:'pop'},{x:1400,y:450,w:70,type:'spikes'},{x:1640,y:450,w:80,type:'pop'}]},
  { name:'THE FALSE DOOR', width:2100, doorX:1960, hint:'An exit can be a trap wearing a familiar face.',
    platforms:[{x:0,y:450,w:380,h:90},{x:450,y:410,w:180,h:22},{x:700,y:370,w:180,h:22},{x:950,y:410,w:180,h:22},{x:1200,y:450,w:260,h:90},{x:1530,y:450,w:570,h:90}],
    traps:[{x:380,y:450,w:70,type:'spikes'},{x:630,y:410,w:70,type:'pop'},{x:880,y:370,w:70,type:'moving'},{x:1130,y:410,w:70,type:'drop'},{x:1460,y:450,w:70,type:'fake-door'},{x:1790,y:450,w:90,type:'spikes'}]},
  { name:'NO SAFE LANDING', width:2200, doorX:2070, hint:'Every landing asks a question. Answer quickly.',
    platforms:[{x:0,y:450,w:300,h:90},{x:370,y:390,w:150,h:22},{x:590,y:330,w:150,h:22},{x:810,y:390,w:150,h:22},{x:1030,y:450,w:220,h:90},{x:1320,y:390,w:150,h:22},{x:1540,y:330,w:150,h:22},{x:1760,y:450,w:440,h:90}],
    traps:[{x:300,y:450,w:70,type:'pop'},{x:520,y:390,w:70,type:'ceiling'},{x:740,y:330,w:70,type:'moving'},{x:960,y:390,w:70,type:'spikes'},{x:1250,y:450,w:70,type:'drop'},{x:1470,y:390,w:70,type:'ceiling'},{x:1690,y:330,w:70,type:'moving'}]},
  { name:'THE LONG FALL', width:2250, doorX:2120, hint:'A missed jump is part of the plan. Recover.',
    platforms:[{x:0,y:450,w:280,h:90},{x:360,y:390,w:140,h:22},{x:570,y:320,w:130,h:22},{x:780,y:390,w:140,h:22},{x:1000,y:450,w:190,h:90},{x:1270,y:380,w:150,h:22},{x:1500,y:310,w:140,h:22},{x:1720,y:380,w:150,h:22},{x:1950,y:450,w:300,h:90}],
    traps:[{x:280,y:450,w:80,type:'drop'},{x:500,y:390,w:70,type:'moving'},{x:700,y:320,w:80,type:'pop'},{x:920,y:390,w:80,type:'ceiling'},{x:1190,y:450,w:80,type:'spikes'},{x:1420,y:380,w:80,type:'moving'},{x:1640,y:310,w:80,type:'drop'},{x:1870,y:380,w:80,type:'pop'}]},
  { name:'TRUST ISSUES', width:2300, doorX:2170, hint:'The room remembers every step you take.',
    platforms:[{x:0,y:450,w:360,h:90},{x:430,y:450,w:180,h:90,kind:'fragile'},{x:680,y:400,w:160,h:22},{x:910,y:350,w:160,h:22,kind:'fragile'},{x:1140,y:400,w:160,h:22},{x:1370,y:450,w:190,h:90,kind:'fragile'},{x:1630,y:400,w:160,h:22},{x:1860,y:450,w:440,h:90}],
    traps:[{x:360,y:450,w:70,type:'fake-door'},{x:610,y:450,w:70,type:'spikes'},{x:840,y:400,w:70,type:'moving'},{x:1070,y:350,w:70,type:'ceiling'},{x:1300,y:400,w:70,type:'pop'},{x:1560,y:450,w:70,type:'drop'},{x:1790,y:400,w:70,type:'moving'},{x:2040,y:450,w:80,type:'fake-door'}]},
  { name:'THE DEVIL REMEMBERS', width:2450, doorX:2320, hint:'Everything you learned is about to be used against you.',
    platforms:[{x:0,y:450,w:300,h:90},{x:370,y:410,w:150,h:22},{x:590,y:350,w:150,h:22,kind:'fragile'},{x:810,y:410,w:150,h:22},{x:1030,y:450,w:180,h:90},{x:1280,y:390,w:150,h:22,kind:'fragile'},{x:1500,y:330,w:150,h:22},{x:1720,y:390,w:150,h:22},{x:1940,y:450,w:220,h:90},{x:2230,y:450,w:220,h:90}],
    traps:[{x:300,y:450,w:70,type:'drop'},{x:520,y:410,w:70,type:'ceiling'},{x:740,y:350,w:70,type:'moving'},{x:960,y:410,w:70,type:'pop'},{x:1210,y:450,w:70,type:'spikes'},{x:1430,y:390,w:70,type:'fake-door'},{x:1650,y:330,w:70,type:'moving'},{x:1870,y:390,w:70,type:'ceiling'},{x:2160,y:450,w:70,type:'drop'}]},
  { name:'THE FINAL LIE', width:2550, doorX:2420, hint:'The last door is earned. Do not rush it.',
    platforms:[{x:0,y:450,w:330,h:90},{x:400,y:400,w:140,h:22},{x:610,y:340,w:140,h:22,kind:'fragile'},{x:820,y:400,w:140,h:22},{x:1030,y:450,w:180,h:90},{x:1280,y:390,w:140,h:22},{x:1490,y:330,w:140,h:22,kind:'fragile'},{x:1700,y:390,w:140,h:22},{x:1910,y:450,w:180,h:90},{x:2130,y:450,w:420,h:90}],
    traps:[{x:330,y:450,w:70,type:'spikes'},{x:540,y:400,w:70,type:'moving'},{x:750,y:340,w:70,type:'ceiling'},{x:960,y:400,w:70,type:'pop'},{x:1210,y:450,w:70,type:'drop'},{x:1420,y:390,w:70,type:'fake-door'},{x:1630,y:330,w:70,type:'moving'},{x:1840,y:390,w:70,type:'ceiling'},{x:2090,y:450,w:80,type:'fake-door'},{x:2290,y:450,w:70,type:'pop'}]}
];

const TOTAL_LEVELS = levels.length;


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
  useEffect(() => () => { const kit=soundRef.current; if(kit){if(kit.timer!==null)window.clearInterval(kit.timer);kit.ctx.close()} },[])
  const held = useRef<Record<string,boolean>>({})
  const gameRef = useRef<{x:number;y:number;vx:number;vy:number;grounded:boolean;camera:number;dead:boolean;won:boolean;deaths:number;traps:Trap[];broken:Set<number>;level:number;coyote:number;jumpBuffer:number}>({
    x:70,y:390,vx:0,vy:0,grounded:false,camera:0,dead:false,won:false,deaths:0,traps:[],broken:new Set(),level:0,coyote:0,jumpBuffer:0
  })
  const [status,setStatus] = useState<GameStatus>('ready')
  const [level,setLevel] = useState(0)
  const [deaths,setDeaths] = useState(0)
  const [unlockedLevel,setUnlockedLevel] = useState(()=>{
    try { return clamp(Number(window.localStorage.getItem('regalium-devils-trial-unlocked'))||0,0,TOTAL_LEVELS-1) }
    catch { return 0 }
  })

  useEffect(() => {
    try { window.localStorage.setItem('regalium-devils-trial-unlocked',String(unlockedLevel)) }
    catch { /* Progress remains available for the current session when storage is blocked. */ }
  },[unlockedLevel])
  const [notice,setNotice] = useState('A door. A path. A terrible idea.')
  const [resetKey,setResetKey] = useState(0)

  const begin = useCallback((nextLevel=0) => {
    const g=gameRef.current
    if(!soundRef.current) soundRef.current=makeSoundKit()
    soundRef.current?.ctx.resume()
    if(soundEnabledRef.current) soundEffect(soundRef.current,'click')
    held.current={};g.x=70;g.y=390;g.vx=0;g.vy=0;g.grounded=false;g.coyote=0;g.jumpBuffer=0;g.camera=0;g.dead=false;g.won=false;g.traps=levels[nextLevel].traps.map(t=>({...t,triggered:false,timer:0,originalX:t.x}));g.broken=new Set();(g as any).jumpWasHeld=false;(g as any).cracks={};g.level=nextLevel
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
    const clearHeld=()=>{held.current={}}
    window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);window.addEventListener('blur',clearHeld)
    const draw=(now:number)=>{
      const dt=Math.min((now-last)/16.67||1,2);last=now;frame++
      const L=levels[g.level]
      if(!g.dead&&!g.won){
        const left=held.current['arrowleft']||held.current.a
        const right=held.current['arrowright']||held.current.d
        const jump=held.current['arrowup']||held.current.w||held.current[' ']
        const jumpPressed=jump&&!((g as any).jumpWasHeld)
        ;(g as any).jumpWasHeld=jump
        if(jumpPressed)g.jumpBuffer=8
        else g.jumpBuffer=Math.max(0,g.jumpBuffer-dt)
        g.coyote=g.grounded?7:Math.max(0,g.coyote-dt)
        g.vx=left?-4.2:right?4.2:g.vx*.72
        if(g.jumpBuffer>0&&g.coyote>0){g.vy=-12.2;g.grounded=false;g.coyote=0;g.jumpBuffer=0;if(soundEnabledRef.current)soundEffect(soundRef.current,'jump')}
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
            g.y=p.y-30;g.vy=0;g.grounded=true;g.coyote=7
            if(p.kind==='fragile'&&frame%1===0){const count=(g as any).cracks||( (g as any).cracks={});count[i]=(count[i]||0)+1;if(count[i]>32)g.broken.add(i)}
          }
        })
        // Moving hazards patrol continuously; fake exits arm when approached.
        g.traps.forEach(t=>{
          if(t.type==='moving'){
            const origin=t.originalX??t.x
            t.x=origin+Math.sin(frame*.055+origin*.01)*42
          }
          if(t.type==='fake-door'&&!t.triggered&&g.x>t.x-100){
            t.triggered=true;t.timer=0
            if(soundEnabledRef.current)soundEffect(soundRef.current,'trap')
          }
        })
        g.traps.forEach(t=>{
          if(t.type==='moving')return
          if(t.triggered)return
          const overlaps=g.x+22>t.x&&g.x+5<t.x+t.w&&g.y+30>t.y-8&&g.y+30<t.y+42
          if(overlaps){t.triggered=true;t.timer=0;if(soundEnabledRef.current)soundEffect(soundRef.current,'trap')}
        })
        g.traps.forEach(t=>{
          if(t.type==='moving'){
            const bob=Math.sin(frame*.09+(t.x*.01))*24
            const hx=t.x,hy=t.y-30+bob
            if(g.x+23>hx&&g.x+5<hx+t.w&&g.y+30>hy&&g.y<hy+12)g.dead=true
            return
          }
          if(!t.triggered)return
          t.timer=(t.timer||0)+dt
          if(t.type==='drop'&&t.timer>8&&g.x+22>t.x&&g.x+5<t.x+t.w&&g.y+30>t.y-12){g.dead=true}
          if(t.type==='ceiling'&&t.timer>7&&t.timer<70&&g.x+22>t.x&&g.x+5<t.x+t.w&&g.y<t.y+78){g.dead=true}
          if(t.type==='fake-door'&&t.timer>12&&g.x+25>t.x&&g.x<t.x+t.w&&g.y+30>t.y-65){g.dead=true}
          if(t.type==='spikes'&&t.timer>5&&g.x+22>t.x-5&&g.x+5<t.x+t.w+5&&g.y+30>t.y-42){g.dead=true}
          if(t.type==='pop'&&t.timer>10&&t.timer<48&&g.x+22>t.x-4&&g.x+5<t.x+t.w+4&&g.y+30>t.y-55){g.dead=true}
        })
        if(g.y>H+100)g.dead=true
        if(g.x>L.doorX-12&&g.y>350&&g.grounded){g.won=true}
        const cameraTarget=clamp(g.x-300,0,L.width-W)
        g.camera+=(cameraTarget-g.camera)*Math.min(1,.18*dt)
      }
      if(g.dead&&!ended){ended=true;if(soundEnabledRef.current)soundEffect(soundRef.current,'death');setStatus('dead');setNotice('The level was lying. Obviously.');setDeaths(g.deaths+1);g.deaths+=1}
      if(g.won&&!ended){ended=true;if(soundEnabledRef.current)soundEffect(soundRef.current,'clear');setUnlockedLevel(v=>Math.max(v,Math.min(g.level+1,levels.length-1)));setStatus(g.level===levels.length-1?'won':'complete');setNotice(g.level===levels.length-1?'The Devil has been defeated. For now.':'Door reached. The next room is worse.')}
      const cam=g.camera
      ctx.clearRect(0,0,W,H)
      // Layered midnight sky, moonlight and a parallax castle skyline.
      const sky=ctx.createLinearGradient(0,0,0,H)
      sky.addColorStop(0,'#120d22');sky.addColorStop(.62,'#21152f');sky.addColorStop(1,'#3b2037')
      ctx.fillStyle=sky;ctx.fillRect(0,0,W,H)
      ctx.fillStyle='#f0dcae';ctx.globalAlpha=.72;ctx.beginPath();ctx.arc(790,112,34,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1
      ctx.fillStyle='#f6dfad';for(let i=0;i<34;i++){const x=((i*97-cam*.12)%1120+1120)%1120;const y=34+(i*53%210);ctx.globalAlpha=.25+(i%4)*.12;ctx.fillRect(x,y,2,2)}ctx.globalAlpha=1
      ctx.fillStyle='#171127';for(let i=0;i<9;i++){const x=((i*180-cam*.22)%1500+1500)%1500-80;const base=370+(i%3)*20;ctx.fillRect(x,base-90-(i%2)*35,110,200);ctx.fillRect(x+18,base-125-(i%2)*35,22,40);ctx.fillRect(x+72,base-112-(i%2)*35,18,27)}
      ctx.fillStyle='#0d0a18';ctx.fillRect(0,470,W,70)
      ctx.fillStyle='#c59b5d';ctx.globalAlpha=.2;ctx.fillRect(0,470,W,2);ctx.globalAlpha=1
      // Platforms.
      L.platforms.forEach((p,i)=>{
        if(g.broken.has(i))return
        const x=Math.round(p.x-cam);if(x+p.w<0||x>W)return
        const block=ctx.createLinearGradient(0,p.y,0,p.y+p.h)
        block.addColorStop(0,p.kind==='fragile'?'#7a5b6c':'#30203d');block.addColorStop(1,'#100c1c')
        ctx.fillStyle=block;ctx.fillRect(x,p.y,p.w,p.h)
        ctx.fillStyle=p.kind==='fragile'?'#d5ad79':'#c49a5b';ctx.globalAlpha=.82;ctx.fillRect(x,p.y,p.w,3);ctx.globalAlpha=1
        ctx.strokeStyle=p.kind==='fragile'?'#d7a977':'#6b4d64';ctx.lineWidth=1;ctx.strokeRect(x+.5,p.y+.5,p.w-1,p.h-1)
        ctx.fillStyle='#b99a72';ctx.globalAlpha=.25;for(let tx=x+10;tx<x+p.w-5;tx+=28)ctx.fillRect(tx,p.y+12,2,2);ctx.globalAlpha=1
        if(p.kind==='fragile'){ctx.strokeStyle='#d4a36b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+p.w/2,p.y+5);ctx.lineTo(x+p.w/2-8,p.y+14);ctx.lineTo(x+p.w/2+2,p.y+19);ctx.stroke()}
      })
      // Trap animations.
      g.traps.forEach(t=>{
        const x=Math.round(t.x-cam);if(x+t.w<0||x>W)return
        if(t.type==='drop'&&t.triggered&&(t.timer||0)>8){ctx.fillStyle='#090711';ctx.fillRect(x,t.y,t.w,100)}
        if(t.type==='spikes'&&t.triggered&&(t.timer||0)>5){ctx.fillStyle='#d94c4c';for(let sx=x-4;sx<x+t.w+4;sx+=15){ctx.beginPath();ctx.moveTo(sx,t.y);ctx.lineTo(sx+7,t.y-38);ctx.lineTo(sx+14,t.y);ctx.fill()}}
        if(t.type==='ceiling'&&t.triggered&&(t.timer||0)>7&&(t.timer||0)<70){ctx.fillStyle='#d7c18b';ctx.fillRect(x,t.y-20,t.w,18);for(let sx=x;sx<x+t.w;sx+=16){ctx.beginPath();ctx.moveTo(sx,t.y-2);ctx.lineTo(sx+8,t.y+28);ctx.lineTo(sx+16,t.y-2);ctx.fill()}}
        if(t.type==='moving'){const bob=Math.sin(frame*.09+(t.x*.01))*24;ctx.fillStyle='#c9a45e';ctx.fillRect(x,t.y-30+bob,t.w,12);ctx.fillStyle='#23172f';ctx.fillRect(x+5,t.y-26+bob,t.w-10,4)}
        if(t.type==='fake-door'&&t.triggered){ctx.fillStyle='#a83e48';ctx.fillRect(x,t.y-72,t.w,72);ctx.fillStyle='#170e20';ctx.fillRect(x+7,t.y-64,t.w-14,64)}
        if(t.type==='pop'&&t.triggered&&(t.timer||0)>10&&(t.timer||0)<48){ctx.fillStyle='#d94c4c';for(let sx=x;sx<x+t.w;sx+=18){ctx.beginPath();ctx.moveTo(sx,t.y);ctx.lineTo(sx+9,t.y-48);ctx.lineTo(sx+18,t.y);ctx.fill()}}
      })
      // Goal portal.
      const door=L.doorX-cam
      const doorTrap=g.traps.find(t=>t.type==='fake-door'&&Math.abs(t.x-L.doorX)<130)
      ctx.fillStyle='#252525';ctx.fillRect(door,362,50,88);ctx.fillStyle='#f4f1e8';ctx.fillRect(door+7,370,36,80)
      ctx.fillStyle='#d94c4c';ctx.fillRect(door+17,384,16,66);ctx.fillStyle='#252525';ctx.fillRect(door+34,407,4,4)
      ctx.globalAlpha=.2+Math.sin(frame*.08)*.08;ctx.fillStyle='#252525';ctx.fillRect(door-12,352,74,4);ctx.globalAlpha=1
      // Original crowned runner with a small walk cycle and a grounded shadow.
      const px=Math.round(g.x-cam),py=Math.round(g.y),stride=Math.abs(g.vx)>.3?Math.sin(frame*.42)*3:0
      ctx.fillStyle='#05030b';ctx.globalAlpha=.28;ctx.fillRect(px-2,py+31,30,4);ctx.globalAlpha=1
      ctx.fillStyle='#8e344d';ctx.fillRect(px+3,py+12,19,17);ctx.fillRect(px,py+18,5,10);ctx.fillRect(px+20,py+18,6,9)
      ctx.fillStyle='#d6b36d';ctx.fillRect(px+6,py+14,13,3);ctx.fillRect(px+8,py+19,9,2)
      ctx.fillStyle='#24172e';ctx.fillRect(px+5,py+2,18,11);ctx.fillRect(px+7,py-4,4,7);ctx.fillRect(px+14,py-7,4,10);ctx.fillRect(px+20,py-3,4,6)
      ctx.fillStyle='#f2d99e';ctx.fillRect(px+8,py+7,3,3);ctx.fillRect(px+17,py+7,3,3)
      ctx.fillStyle='#17101f';ctx.fillRect(px+5,py+27,7,5+Math.max(0,stride));ctx.fillRect(px+17,py+27,7,5-Math.min(0,stride))
      ctx.fillStyle='#c49a5b';ctx.fillRect(px+4,py+11,2,7);ctx.fillRect(px+21,py+11,2,7)
      // Ground glow and HUD vignette.
      ctx.fillStyle='#252525';ctx.globalAlpha=.12;ctx.fillRect(0,449,W,2);ctx.globalAlpha=1
      ctx.fillStyle='#090711';ctx.globalAlpha=.35;ctx.fillRect(0,0,W,38);ctx.globalAlpha=1
      ctx.fillStyle='#252525';ctx.font='bold 12px monospace';ctx.fillText('ROOM '+String(g.level+1).padStart(2,'0')+' / '+String(TOTAL_LEVELS).padStart(2,'0')+'  ·  '+L.name,22,24)
      ctx.fillStyle='#55504a';ctx.font='10px monospace';ctx.fillText('DEATHS '+g.deaths,830,24)
      raf=requestAnimationFrame(draw)
    }
    raf=requestAnimationFrame(draw)
    return()=>{cancelAnimationFrame(raf);window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);window.removeEventListener('blur',clearHeld)}
  },[status,level,resetKey])

  const setControl=(key:string,on:boolean)=>{held.current[key]=on}
  const handleNext=()=>{if(level<levels.length-1)begin(level+1);else{setStatus('won');setNotice(`You conquered all ${TOTAL_LEVELS} rooms.`)}}
  return <main className="devil-shell">
    <header className="devil-top"><a className="devil-brand" href="/"><span className="devil-crest">R</span><span>REGALIUM <b>ARCADE</b></span></a><div className="devil-network"><i/> DEVIL'S TRIAL <span>•</span> PROTOTYPE 0.1</div><a className="devil-back" href="/">BACK TO ARENA ↗</a></header>
    <section className="devil-intro"><div><div className="devil-kicker">A REGALIUM ORIGINAL · PLATFORM TRIALS</div><h1>THE DEVIL'S <em>TRIAL.</em></h1><p>One door. A thousand ways to regret walking towards it.</p></div><div className="devil-stats"><span>ROOM <b>{String(level+1).padStart(2,'0')}/{String(TOTAL_LEVELS).padStart(2,'0')}</b></span><span>DEATHS <b>{deaths}</b></span></div></section>
    <section className="devil-gameframe">
      <div className="devil-gamebar"><span><i/> {status==='playing'?'TRIAL IN PROGRESS':'TRIAL CHAMBER'}</span><span>MOVE <b>A / D</b> OR <b>← / →</b> &nbsp; JUMP <b>W / ↑ / SPACE</b></span><button className="devil-sound" onClick={()=>{setSoundEnabled(v=>!v);if(!soundRef.current)soundRef.current=makeSoundKit();soundRef.current?.ctx.resume()}}>{soundEnabled?'♫ SOUND ON':'♫ MUTED'}</button></div>
      <div className="devil-stage"><canvas ref={canvasRef} width={960} height={540} aria-label="Devil's Trial 2D platform game"/>
        {status!=='playing'&&<div className="devil-overlay"><div className="devil-overlay-card">
          <div className="devil-overline">{status==='ready'?'WELCOME, BRAVE ONE':status==='dead'?'A SMALL SETBACK':status==='complete'?'ROOM CLEARED':status==='select'?'CHOOSE YOUR CHAMBER':'THE TRIAL IS COMPLETE'}</div>
          <h2>{status==='ready'?'THE EXIT IS THAT WAY.':status==='dead'?'THAT WAS UNFORTUNATE.':status==='complete'?'YOU FOUND THE EXIT.':status==='select'?'WHERE WILL YOU FALL NEXT?':'YOU BEAT THE DEVIL.'}</h2>
          <p>{status==='ready'?'Reach the golden door. Watch the floor. Trust absolutely nothing.':status==='dead'?'The traps are dishonest. You have been warned.':status==='complete'?'The next chamber is already preparing something unpleasant.':status==='select'?'Only chambers you have reached are available.':`${TOTAL_LEVELS} rooms conquered. Your legend begins here.`}</p>
          {status==='ready'&&<button onClick={()=>begin(0)}>ENTER THE TRIAL <span>↗</span></button>}
          {status==='dead'&&<button onClick={()=>begin(level)}>TRY AGAIN <span>↻</span></button>}
          {(status==='ready'||status==='dead'||status==='complete')&&<button className="devil-secondary-action" onClick={()=>setStatus('select')}>ROOM SELECT <span>⌄</span></button>}
          {status==='select'&&<div className="devil-room-grid">{levels.map((room,index)=><button key={room.name} disabled={index>unlockedLevel} onClick={()=>begin(index)}><small>ROOM {String(index+1).padStart(2,'0')}</small><span>{index<=unlockedLevel?room.name:'LOCKED'}</span></button>)}</div>}
          {status==='select'&&<button className="devil-secondary-action" onClick={()=>setStatus('ready')}>BACK <span>↩</span></button>}
          {status==='complete'&&<button onClick={handleNext}>ENTER ROOM {String(level+2).padStart(2,'0')} <span>↗</span></button>}
          {status==='won'&&<button onClick={()=>{setDeaths(0);gameRef.current.deaths=0;begin(0)}}>PLAY AGAIN <span>↻</span></button>}
        </div></div>}
      </div>
      <div className="devil-gamefoot"><span>{notice}</span><button onClick={()=>begin(level)}>RESTART ROOM ↻</button></div>
    </section>
    {portrait&&status==='playing'&&<div className="devil-rotate"><div className="devil-rotate-card"><div className="devil-rotate-icon">↻</div><h2>TURN YOUR PHONE</h2><p>Devil's Trial is best played in landscape. Rotate your phone for the full-screen experience.</p><button onClick={()=>setPortrait(false)}>PLAY IN PORTRAIT</button></div></div>}
    <section className="devil-controls">
      <div className="devil-dpad"><button onPointerDown={()=>setControl('arrowleft',true)} onPointerUp={()=>setControl('arrowleft',false)} onPointerLeave={()=>setControl('arrowleft',false)} onPointerCancel={()=>setControl('arrowleft',false)}>←</button><button onPointerDown={()=>setControl('arrowright',true)} onPointerUp={()=>setControl('arrowright',false)} onPointerLeave={()=>setControl('arrowright',false)} onPointerCancel={()=>setControl('arrowright',false)}>→</button></div>
      <button className="devil-jump" onPointerDown={()=>setControl(' ',true)} onPointerUp={()=>setControl(' ',false)} onPointerLeave={()=>setControl(' ',false)} onPointerCancel={()=>setControl(' ',false)}>JUMP</button>
      <span>TOUCH CONTROLS · ALSO SUPPORTS KEYBOARD</span>
    </section>
    <footer className="devil-footer"><span>✦ REGALIUM ARCADE</span><span>GAMEPLAY PROTOTYPE · RGLM REWARDS NOT YET ENABLED</span></footer>
  </main>
}
