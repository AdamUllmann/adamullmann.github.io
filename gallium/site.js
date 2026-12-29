import { Metal, Word, blob } from './metal.js';
import { Toy } from './toy.js';
import { SKINS } from './skins.js';
import { WORD } from './word.js';
const $ = (s, r=document) => r.querySelector(s), $$ = (s, r=document) => [...r.querySelectorAll(s)], root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- one audio context for the whole page; the metal listens to it ----
const sound = { ctx:null, busy:false, get(){ if(!this.ctx){ const C = this.ctx = new (window.AudioContext||window.webkitAudioContext)(); this.out = C.createDynamicsCompressor(); this.out.threshold.value=-10; this.out.ratio.value=8; this.out.attack.value=.003; this.ears = C.createAnalyser(); this.ears.fftSize=1024; this.ears.smoothingTimeConstant=.7; const cap = C.createWaveShaper(); cap.curve = Float32Array.from({length:2049},(_,i) => { const x = (i-1024)/1024, a = Math.abs(x); return Math.sign(x)*(a<.5?a:.5+.34*Math.tanh((a-.5)/.34)); });   // nothing leaves the page louder than this
    this.out.connect(cap); cap.connect(this.ears); this.ears.connect(C.destination); this.bins=new Uint8Array(this.ears.frequencyBinCount); } if(this.ctx.state==='suspended') this.ctx.resume(); return this.ctx; },
  level(a=1,b=90){ if(!this.ctx||!this.busy) return 0; this.ears.getByteFrequencyData(this.bins); let s=0; for(let i=a;i<b;i++) s+=this.bins[i]; return s/(b-a)/255; } };

// ---- skins: the plugin's own files, worn by this page ----
const rgb = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16)/255), light = h => { const [r,g,b] = rgb(h); return .3*r+.59*g+.11*b; };
const metal = new Metal($('canvas.metal'));
function wear(name, save=true){
  const k = SKINS.find(q => q.name===name) || SKINS[0], S = root.style, bright = light(k.c.canvas)>.5; for(const [n,v] of Object.entries(k.c)) S.setProperty('--'+n, v);
  for(const n of ['source','process','utility','io','subgraph']) S.setProperty('--'+n, k.cat[n]); S.setProperty('--display2', k.cat.display);
  S.setProperty('--nr',Math.min(16,k.s.nodeCorner)+'px'); S.setProperty('--cr',k.s.controlCorner+'px'); S.setProperty('--fr',k.s.fieldCorner+'px'); S.setProperty('--nb',k.s.nodeBorder+'px'); S.setProperty('--bb',k.s.buttonBorder+'px'); S.setProperty('--sh',Math.round(k.s.shadow*100)+'%');
  S.setProperty('--ui', k.font==='System'?'system-ui':`"${k.font}"`); S.setProperty('--mainText', light(k.c.buttonPrimary)>.56?'#101114':'#ffffff'); S.colorScheme = bright?'light':'dark'; root.dataset.skin = k.name;
  metal.ground = rgb(k.c.canvas); metal.dark = bright?0:1; metal.lampA = rgb(k.c.portIn); metal.lampB = rgb(k.c.portOut); metal.ink = k.c.textSecondary; metal.wake(400); toy?.skin(k);
  $$('[data-skin]',$('#mode')).forEach(b => b.setAttribute('aria-pressed', b.dataset.skin===k.name)); $$('#skins button').forEach(b => b.setAttribute('aria-pressed', b.dataset.skin===k.name)); $('#skinname').textContent = k.name;
  for(const [box,file,alt] of [['#shot','skin',`Gallium in the ${k.name} skin`],['#pedals','board','Drive, Guitar Amp and Tape Delay in a row on the board, with their knobs']]){
    const i = new Image(); i.alt = alt; i.src = `img/${file}-${k.name.toLowerCase()}.jpg`; i.decode().catch(() => {}).then(() => { $(box).append(i); while($(box).children.length>1) $(box).firstChild.remove(); }); }
  if(save) try { localStorage.setItem('gallium-skin', k.name); } catch {} }
$('#skins').innerHTML = SKINS.map(k => `<li><button type="button" data-skin="${k.name}" aria-pressed="false" style="background:${k.c.canvas};color:${k.c.text}"><svg viewBox="0 0 120 60" preserveAspectRatio="xMaxYMin slice" aria-hidden="true"><path d="M40 14C62 14 62 30 84 30" fill="none" stroke="${k.c.cableLoud}" stroke-width="2"/><rect x="22" y="7" width="19" height="14" rx="${Math.min(4,k.s.nodeCorner/3)}" fill="${k.c.nodeBody}" stroke="${k.c.nodeBorder}"/><rect x="84" y="21" width="22" height="20" rx="${Math.min(4,k.s.nodeCorner/3)}" fill="${k.c.nodeBody}" stroke="${k.c.nodeBorder}"/><circle cx="41" cy="14" r="2.6" fill="${k.c.portOut}"/><circle cx="84" cy="30" r="2.6" fill="${k.c.portIn}"/></svg><span>${k.name}</span></button></li>`).join('');
for(const g of ['#skins','#mode']) $(g).addEventListener('click', e => { const b = e.target.closest('button'); if(b) wear(b.dataset.skin); });

// ---- the instruments ----
const TRACKS = [
 ['one_key','One Key Song','One key, held down. The patch plays everything else.'],
 ['singer','Singer','Sings real words, in harmony. This is Daisy Bell.'],
 ['fm_growl','FM Growl','One wave shakes another. How hard you play picks the vowel.'],
 ['supersaw','Hyper Supersaw','Seven detuned saws to a note, and a filter slowly opening.'],
 ['bloom','Gallium Bloom','Twenty voices wander about, then land on one enormous chord.'],
 ['nylon','Nylon Pluck','No string, just a burst of noise circling a very short loop.'],
 ['dark','Dark Matter','Drifting voices fall together, groan and never settle.'],
 ['meltdown','Meltdown','A tight analog bass that overheats the longer you hold it.'] ];
const PEAKS = {"one_key":[0.62,0.61,0.64,0.58,0.62,0.71,0.69,0.69,0.71,0.78,0.74,0.72,0.83,0.7,0.74,0.69,0.72,0.79,0.78,0.76,0.95,0.75,0.86,0.69,0.84,0.72,0.9,0.7,0.91,0.71,0.94,0.89,0.75,0.94,0.7,0.89,0.74,0.93,0.75,0.91,0.77,0.86,0.78,0.94,0.79,0.83,0.74,0.91,0.89,0.69,0.92,0.71,0.93,0.7,0.9,0.72,0.96,0.81,0.89,0.75,0.81,0.7,0.91,1.0],"singer":[0.85,0.84,0.84,0.88,0.82,0.86,0.77,0.8,0.84,0.85,0.81,0.82,0.82,0.84,0.82,0.79,0.84,0.8,0.85,0.88,0.87,0.84,0.79,0.82,0.78,0.84,0.81,0.73,0.78,0.67,1.0,0.94,0.8,0.86,0.88,0.8,0.82,0.88,0.81,0.87,0.88,0.87,0.85,0.82,0.89,0.84,0.9,0.88,0.91,0.88,0.82,0.86,0.88,0.84,0.83,0.14,0.06,0.04,0.01,0.01,0.0,0.0,0.0,0.0],"fm_growl":[0.98,0.94,0.93,0.94,0.93,0.97,0.98,0.97,0.94,0.93,0.98,0.99,0.98,0.97,0.96,0.94,0.94,0.94,0.94,0.98,0.98,0.97,0.97,0.98,0.98,0.98,0.96,0.96,1.0,0.94,0.97,1.0,0.96,0.99,0.97,0.98,0.96,0.95,0.98,0.98,0.98,0.97,0.95,0.94,0.94,0.95,0.93,0.97,0.97,0.95,0.95,0.93,0.94,0.93,0.93,0.94,0.94,0.89,0.8,0.7,0.6,0.0,0.0,0.0],"supersaw":[0.76,0.34,0.48,0.43,0.52,0.43,0.47,0.52,0.61,0.57,0.67,0.86,0.62,0.61,0.61,0.63,0.66,0.65,0.56,0.67,0.74,0.66,0.85,0.7,0.55,0.58,0.72,0.69,0.67,0.64,0.68,0.65,0.63,0.74,0.97,0.61,0.73,0.68,0.67,0.69,0.61,0.72,0.86,0.68,0.73,1.0,0.66,0.63,0.65,0.63,0.71,0.72,0.7,0.69,0.67,0.54,0.27,0.22,0.13,0.09,0.05,0.03,0.02,0.01],"bloom":[0.03,0.05,0.07,0.08,0.1,0.12,0.14,0.15,0.17,0.18,0.19,0.17,0.19,0.19,0.19,0.18,0.18,0.18,0.21,0.19,0.22,0.21,0.18,0.21,0.21,0.19,0.2,0.22,0.22,0.24,0.24,0.27,0.26,0.28,0.24,0.28,0.3,0.36,0.39,0.39,0.45,0.43,0.49,0.58,0.63,0.69,0.8,0.82,0.97,1.0,0.92,0.89,0.89,0.95,0.91,0.84,0.89,0.88,0.75,0.71,0.63,0.56,0.58,0.52],"nylon":[0.85,0.58,0.58,0.51,0.44,0.57,0.62,0.58,0.64,0.47,0.68,0.39,0.65,0.81,0.55,0.29,0.59,0.57,0.73,0.34,0.51,0.59,0.58,0.39,0.47,0.23,0.95,1.0,0.46,0.56,0.39,0.5,0.63,0.53,0.64,0.48,0.51,0.64,0.41,0.53,0.85,0.5,0.39,0.58,0.44,0.58,0.48,0.53,0.64,0.57,0.87,0.46,0.32,0.75,0.86,0.67,0.51,0.31,0.21,0.17,0.17,0.1,0.1,0.09],"dark":[0.27,0.43,0.6,0.76,0.68,0.73,0.66,0.77,0.68,0.76,0.74,0.67,0.65,0.68,0.73,0.69,0.67,0.7,0.61,0.72,0.64,0.72,0.71,0.76,0.7,0.72,0.67,0.86,0.87,0.83,0.78,0.76,0.7,0.76,0.64,0.61,0.64,0.82,0.73,0.8,0.83,0.84,0.92,0.82,0.84,1.0,0.97,0.9,0.81,0.8,0.86,0.8,0.79,0.84,0.88,0.86,0.94,0.88,0.81,0.68,0.54,0.37,0.23,0.11],"meltdown":[0.74,0.54,0.38,0.57,0.62,0.3,0.6,0.51,0.49,0.19,0.71,0.66,0.72,0.55,0.75,0.71,0.82,0.85,0.85,0.83,0.84,0.48,0.77,0.76,0.74,0.25,0.64,0.67,0.73,0.55,0.76,0.74,0.79,0.78,0.77,0.79,0.8,0.49,0.78,0.79,0.81,0.29,0.8,0.76,0.86,0.75,0.83,0.86,1.0,0.91,0.84,0.93,0.85,0.42,0.85,0.81,0.79,0.28,0.8,0.79,0.82,0.65,0.81,0.78]};
$('#tracks').innerHTML = TRACKS.map(([id,name,what]) => `<li><button type="button" data-id="${id}" aria-pressed="false" aria-label="Play ${name}"><svg class="p" viewBox="0 0 26 26" aria-hidden="true"><path d="M5 2l18 11L5 24z"/></svg><b>${name}</b><span>${what}</span><svg class="w scope" viewBox="0 0 192 46" preserveAspectRatio="none" aria-hidden="true">${PEAKS[id].map((v,i) => `<rect x="${i*3}" y="${(23-v*22).toFixed(1)}" width="1.9" height="${(v*44+1).toFixed(1)}" rx=".9"/>`).join('')}</svg></button></li>`).join('');
let playing = null; const buffers = {};
const face = (b,on) => { b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); b.setAttribute('aria-label',(on?'Stop ':'Play ')+$('b',b).textContent); $('.p path',b).setAttribute('d', on?'M4 3h6v20H4zM16 3h6v20h-6z':'M5 2l18 11L5 24z'); if(!on) $$('rect.x',b).forEach(r => r.classList.remove('x')); };
function stopTrack(){ if(!playing) return; const p = playing; playing = null; try { p.src?.stop(); } catch {} face(p.b,false); sound.busy = toy.on; }
$('#tracks').addEventListener('click', async e => { const b = e.target.closest('button'); if(!b) return; const was = playing?.b===b; stopTrack(); if(was) return; toy.stop(); $('video').pause();
  const C = sound.get(), id = b.dataset.id, me = playing = {b}; face(b,true); sound.busy = true;
  try { const buf = buffers[id] ||= await C.decodeAudioData(await (await fetch(`audio/${id}.mp3`)).arrayBuffer()); if(playing!==me) return; me.src = C.createBufferSource(); me.src.buffer = buf; me.src.connect(sound.out); me.src.onended = () => { if(playing===me) stopTrack(); }; me.t0 = C.currentTime; me.len = buf.duration; me.src.start(); progress(); metal.wake(3000); }
  catch(err){ if(playing===me) stopTrack(); console.warn(err); } });
function progress(){ if(!playing?.src) return; const k = (sound.ctx.currentTime-playing.t0)/playing.len, r = $$('.w rect',playing.b), n = Math.floor(k*r.length); r.forEach((q,i) => q.classList.toggle('x',i<=n)); requestAnimationFrame(progress); }
$('video').addEventListener('play', () => { stopTrack(); toy.stop(); }); $('#play').addEventListener('click', () => { $('#film').scrollIntoView({block:'center',behavior:still?'auto':'smooth'}); $('video').play().catch(() => {}); });

// ---- names, and a patch as text ----
$('#names').innerHTML = ['80s FM Piano','Acid Line','Aurora Pad','Boom 808','Cathedral Choir','Chainsaw','Circuit Drums','Crystal Bells','Dark Matter','Drum Kit','FM Growl','Gallium Bloom','Hyper Supersaw','Kalimba','Ladder Bass','Meltdown','Neon Pluck','Nylon Pluck','One Key Song','Resampled Growl','Singer','Steelworks','Suitcase Keys','Synth Brass','Tape Flute','Tearing Growl','Tine Keys','Tonewheel Organ','Velvet Strings'].map(n => `<li>${n}</li>`).join('');
const patch = `{
 "format": "gallium-project", "version": 4,
 "name": "Four nodes",
 "root": { "id": "main", "name": "Four nodes",
  "nodes": [
   { "id": "midi", "type": "MidiIn", "x": 25000, "y": 25000 },
   { "id": "amp", "type": "Envelope", "x": 25290, "y": 25080,
     "properties": { "attack": 5, "decay": 300,
                     "sustain": 0.7, "release": 400 } },
   { "id": "osc", "type": "Oscillator", "x": 25620, "y": 25000,
     "properties": { "waveform": "saw", "poly": true } },
   { "id": "out", "type": "AudioOutput", "x": 25880, "y": 25000 }
  ],
  "connections": [
   { "from": "midi.MIDI", "to": "osc.MIDI" },
   { "from": "midi.MIDI", "to": "amp.MIDI" },
   { "from": "amp.Out", "to": "osc.Volume" },
   { "from": "osc.Out", "to": "out.Left" },
   { "from": "osc.Out", "to": "out.Right" }
  ]
 }
}
`; $('#patch').innerHTML = patch.trimEnd().replace(/"([^"]+)"(\s*:)?|\b(\d[\d.]*|true)\b/g, (m,str,key,num) => key ? `<i>"${str}"</i>${key}` : num ? `<s>${num}</s>` : `<u>"${str}"</u>`);
$('#copy').addEventListener('click', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(patch); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('#patch')); b.textContent = 'Selected: press Ctrl+C'; } setTimeout(() => b.textContent = 'Copy', 2600); });

// the patch above, drawn: position, size, name, category, sockets in, sockets out
const MINI = [[10,40,118,64,'MIDI In','io',[],['MIDI']],[150,172,130,84,'Envelope','utility',['MIDI'],['Out']],[300,40,134,104,'Oscillator','source',['MIDI','Volume'],['Out']],[456,60,110,84,'Audio Out','io',['Left','Right'],[]]], at = (n,s,o) => { const q = MINI[n], k = q[o?7:6].indexOf(s); return [q[0]+(o?q[2]-13:13), q[1]+44+k*21]; };
$('#mini').innerHTML = `<svg viewBox="0 0 576 280" role="img" aria-label="Four nodes: MIDI In plays an Oscillator and an Envelope. The Envelope sets the Oscillator's volume. The Oscillator goes to both sides of Audio Out."><g>${MINI.map(([x,y,w,h,n,c,i,o]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="var(--nodeBody)" stroke="var(--nodeBorder)"/><path d="M${x+8} ${y+1}H${x+w-8}" stroke="var(--${c})" stroke-width="2"/><path d="M${x} ${y+27}H${x+w}" stroke="var(--nodeBorder)"/><text x="${x+11}" y="${y+18.5}">${n}</text>${i.map((s,k) => `<text class="l" x="${x+24}" y="${y+48+k*21}">${s}</text>`).join('')}${o.map((s,k) => `<text class="l" text-anchor="end" x="${x+w-24}" y="${y+48+k*21}">${s}</text>`).join('')}`).join('')}</g>${[[0,'MIDI',2,'MIDI','portMidi'],[0,'MIDI',1,'MIDI','portMidi'],[1,'Out',2,'Volume','trace'],[2,'Out',3,'Left','cableLoud'],[2,'Out',3,'Right','cableLoud']].map(([a,s,b,d,c]) => { const [x0,y0] = at(a,s,1), [x1,y1] = at(b,d,0), r = Math.max(34,Math.abs(x1-x0)*.45); return `<path d="M${x0} ${y0}C${x0+r} ${y0} ${x1-r} ${y1} ${x1} ${y1}" fill="none" stroke="var(--${c})" stroke-width="7" opacity=".18"/><path d="M${x0} ${y0}C${x0+r} ${y0} ${x1-r} ${y1} ${x1} ${y1}" fill="none" stroke="var(--${c})" stroke-width="2.4"/>`; }).join('')}${MINI.map((q,n) => [...q[6].map(s => [s,0]),...q[7].map(s => [s,1])].map(([s,o]) => { const [x,y] = at(n,s,o); return s==='MIDI' ? `<rect x="${x-5}" y="${y-5}" width="10" height="10" rx="2" fill="var(--portMidi)"/>` : `<circle cx="${x}" cy="${y}" r="5" fill="var(--${o?'portOut':'portIn'})"/>`; }).join('')).join('')}</svg>`;

// ---- three macros for the metal ----
const MACROS = [ {id:'temp',name:'Temperature',c:'#e0a030',v:.24,show:v => (15+v*25).toFixed(1)+' °C',lo:15,hi:40}, {id:'ripple',name:'Ripple',c:'#b48cff',v:.18,show:v => Math.round(v*100)+'%'}, {id:'light',name:'Light',c:'#4fa3e0',v:.5,show:v => Math.round((v-.5)*360)+'°'} ];
const val = Object.fromEntries(MACROS.map(m => [m.id,m.v])), arc = (a,b) => { const p = t => { const r = (-135+270*t-90)*Math.PI/180; return (25+20*Math.cos(r)).toFixed(2)+' '+(25+20*Math.sin(r)).toFixed(2); }; return `M${p(a)}A20 20 0 ${(b-a)*270>180?1:0} 1 ${p(b)}`; };
$('#macros').innerHTML = MACROS.map(m => `<div class="macro" style="--c:${m.c}" tabindex="0" role="slider" data-id="${m.id}" aria-label="${m.name}" aria-valuemin="0" aria-valuemax="100"><b>${m.name}</b><div><svg viewBox="0 0 50 50" aria-hidden="true"><path d="${arc(0,1)}" fill="none" stroke="var(--track)" stroke-width="4" stroke-linecap="round"/><path class="v" fill="none" stroke="${m.c}" stroke-width="4" stroke-linecap="round"/><circle cx="25" cy="25" r="13.5" fill="var(--knob)" stroke="var(--panelBorder)"/><path class="h" d="M25 14.5V20" stroke="var(--knobPointer)" stroke-width="2.6" stroke-linecap="round"/></svg><output></output></div></div>`).join('')+'<p>Three macros for the metal below. Gallium melts at 29.76 °C, so your hand is warm enough: press and hold the letters.</p>';
const setMacro = (id,v) => { const m = MACROS.find(q => q.id===id), e = $(`[data-id=${id}]`,$('#macros')); v = Math.max(0,Math.min(1,v)); val[id] = v; $('.v',e).setAttribute('d', id==='light' ? arc(Math.min(.5,v),Math.max(.501,v)) : arc(0,Math.max(.004,v))); $('.h',e).setAttribute('transform',`rotate(${-135+270*v} 25 25)`); $('output',e).textContent = m.show(v); e.setAttribute('aria-valuenow',Math.round(v*100)); e.setAttribute('aria-valuetext',m.show(v)); metal.wake(2500); };
MACROS.forEach(m => setMacro(m.id,m.v));
$('#macros').addEventListener('pointerdown', e => { const k = e.target.closest('.macro'); if(!k) return; e.preventDefault(); k.focus({preventScroll:true}); let y = e.clientY, x = e.clientX; const mv = q => { setMacro(k.dataset.id, val[k.dataset.id]+(y-q.clientY+(q.clientX-x)*.6)/190); y = q.clientY; x = q.clientX; }, up = () => { removeEventListener('pointermove',mv); removeEventListener('pointerup',up); removeEventListener('pointercancel',up); }; addEventListener('pointermove',mv); addEventListener('pointerup',up); addEventListener('pointercancel',up); });
$('#macros').addEventListener('dblclick', e => { const k = e.target.closest('.macro'); if(k) setMacro(k.dataset.id, MACROS.find(m => m.id===k.dataset.id).v); });
$('#macros').addEventListener('keydown', e => { const k = e.target.closest('.macro'), d = {ArrowUp:.02,ArrowRight:.02,ArrowDown:-.02,ArrowLeft:-.02,PageUp:.1,PageDown:-.1}[e.key]; if(k&&d){ e.preventDefault(); setMacro(k.dataset.id,val[k.dataset.id]+d); } });

// ---- the metal: a word that melts, and one cable through every node on the page ----
const toy = new Toy($('#board'), $('#now'), $('#power'), sound, metal, stopTrack), word = new Word(WORD);
let saved = null; try { saved = localStorage.getItem('gallium-skin'); } catch {}
const hostTheme = () => ({light:'Light',dark:'Dark'})[root.dataset.theme]; wear(saved || hostTheme() || (matchMedia('(prefers-color-scheme: light)').matches?'Light':'Dark'), false);
new MutationObserver(() => { const h = hostTheme(); if(h) wear(h,false); }).observe(root,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => { let s = null; try { s = localStorage.getItem('gallium-skin'); } catch {} if(!s) wear(e.matches?'Light':'Dark',false); });
const pointer = { x:-999, y:-999, down:false, hover:matchMedia('(hover:hover)').matches, over:false }, falling = [], beads = [];
if(!still) word.l.forEach(q => q.heat = 1);   // it arrives liquid, and sets
const NODES = ['#film','#n-hear','#n-rewire','#n-through','#n-read','#n-dress',['#n-who','#n-me'],'#n-get'].map(q => Array.isArray(q)?q:[q,q]);
const trunk = { p:[], len:0, w:13 };
function place(){
  const vw = root.clientWidth, h1 = $('#lump h1'), lump = $('#lump').getBoundingClientRect(), W = lump.width, cap = WORD.cap*W/WORD.width; h1.style.height = Math.round(cap+6)+'px'; word.layout(lump.left, $('#lump').getBoundingClientRect().top+scrollY+cap+2, W);
  // the cable: out of each node on the right, across the gap, into the next on the left
  const slim = vw<900, w = trunk.w = vw<600?7:slim?9:13, box = q => { const r = $(q).getBoundingClientRect(); return {l:r.left,r:r.right,t:r.top+scrollY,b:r.bottom+scrollY}; }, pts = []; trunk.p = [];
  for(let i=0;i+1<NODES.length;i++){ const a = box(NODES[i][1]), b = box(NODES[i+1][0]), sec = $(NODES[i+1][0]).closest('section').getBoundingClientRect().top+scrollY, m = Math.min(slim?13:66, a.l*.55, (vw-a.r)*.62), y1 = a.t+73, y0 = b.t+73, gy = sec+(slim?66:84), P = [[a.r,y1],[a.r+m,y1],[a.r+m,gy],[b.l-m,gy],[b.l-m,y0],[b.l,y0]], R = Math.min(m*.98, 64), out = [];
    P.forEach((p,k) => { if(!k||k===P.length-1){ out.push(p); return; } const q = P[k-1], n = P[k+1], d1 = Math.hypot(p[0]-q[0],p[1]-q[1]), d2 = Math.hypot(n[0]-p[0],n[1]-p[1]), r1 = Math.min(k===1||k===P.length-2?R:58, d1/ (k===1?1:2), d2/(k===P.length-2?1:2)), A = [p[0]+(q[0]-p[0])/d1*r1,p[1]+(q[1]-p[1])/d1*r1], B = [p[0]+(n[0]-p[0])/d2*r1,p[1]+(n[1]-p[1])/d2*r1]; for(let s=0;s<=14;s++){ const t=s/14; out.push([(1-t)**2*A[0]+2*t*(1-t)*p[0]+t*t*B[0],(1-t)**2*A[1]+2*t*(1-t)*p[1]+t*t*B[1]]); } });
    const line = []; let left = 0; for(let k=1;k<out.length;k++){ const [x0,y0] = out[k-1], [x1,y1] = out[k], d = Math.hypot(x1-x0,y1-y0); for(let s=left;s<d;s+=9) line.push([x0+(x1-x0)*s/d,y0+(y1-y0)*s/d]); left = d ? (9-(d-left)%9)%9 : left; } line.push(out[out.length-1]); trunk.p.push({line, top:Math.min(...line.map(q => q[1])), bottom:Math.max(...line.map(q => q[1]))}); }
  // loose metal around the title
  beads.length = 0; const n = vw<700?3:5; for(let k=0;k<n;k++){ const s = Math.abs(Math.sin(k*4.7+1)); beads.push({hx:lump.left+W*(.06+.9*((k*.382+.17)%1)), hy:word.y+cap*(.15+.05*Math.sin(k*2.6)), r:Math.max(5,cap*(.040+.045*s)), x:lump.left+W*.5, y:word.y-cap*.4, vx:0, vy:0}); }
  metal.resize(); toy.layout(); }
const flow = { v:0, bead:0 };
metal.layers.push({ top:() => word.y-word.cap*1.6, bottom:() => word.y+word.cap*1.2, step(dt,t){
    const lv = sound.level(), base = Math.pow(Math.max(0,(val.temp*25+15-20)/9.76),1.6), near = word.width*.085+90;
    word.l.forEach((q,i) => { const d = Math.hypot(pointer.x-(q.x+q.w/2), pointer.y-(word.y-word.cap*.45)), f = Math.max(0,1-d/near); let want = Math.min(1,base*(1+.18*Math.sin(t*.7+i*1.9))); if(!still && base<.6) want += .035*(.5+.5*Math.sin(t*.55-i*.8)); if(pointer.x>0) want = Math.max(want, pointer.down ? Math.min(1,f*1.75) : f*.42); q.want = Math.min(1, want+lv*.22); });
    metal.wave = .02+val.ripple*.42+lv*.30; metal.spin = (val.light-.5)*6.283;
    word.step(dt, still?null:(x,y,r,v) => falling.push({x,y,r,v:Math.max(50,v*2),y0:y}));
    for(const b of beads){ const dx = pointer.x-b.x, dy = pointer.y-b.y, d = Math.hypot(dx,dy)||1, pull = d<190 ? (1-d/190)*620 : 0; b.vx += ((b.hx+(still?0:Math.sin(t*.6+b.hx)*7)-b.x)*30 + dx/d*pull - b.vx*5.5)*dt; b.vy += ((b.hy+(still?0:Math.cos(t*.5+b.hx)*5)-b.y)*30 + dy/d*pull - b.vy*5.5)*dt; b.x += b.vx*dt; b.y += b.vy*dt; }
    return !still || lv>0; },
  draw(c){ word.draw(c, still?0:performance.now()/1000); for(const b of beads){ const sp = Math.min(.35,Math.hypot(b.vx,b.vy)/900); c.save(); c.translate(b.x,b.y); c.rotate(Math.atan2(b.vy,b.vx)); blob(c,0,0,b.r*(1+sp),1-sp); c.restore(); } } });
metal.layers.push({ top:() => 0, bottom:() => word.y+word.cap*2.4, step(dt){ for(let i=falling.length-1;i>=0;i--){ const d = falling[i]; d.v = Math.min(430, d.v+dt*(160+d.r*18)); d.y += d.v*dt; d.r *= Math.exp(-dt*Math.max(0,(d.y-d.y0-word.cap*.4))/word.cap*2.2); if(d.r<1.2) falling.splice(i,1); } return falling.length>0; },
  draw(c){ for(const d of falling){ const s = Math.min(1,d.v/420); c.beginPath(); c.ellipse(d.x,d.y,d.r*(1-.2*s),d.r*(1+.5*s),0,0,7); c.fill(); c.beginPath(); c.moveTo(d.x-d.r*.5,d.y); c.lineTo(d.x,d.y-d.r*(1.5+2.5*s)); c.lineTo(d.x+d.r*.5,d.y); c.fill(); } } });
// a lump of metal follows your scroll down the cable; sound pushes more through it
metal.layers.push({ top:() => trunk.p[0]?.top??0, bottom:() => trunk.p[trunk.p.length-1]?.bottom??0, step(dt,t){ const lv = sound.level(1,40); flow.v += (lv-flow.v)*Math.min(1,dt*10); const y = scrollY+innerHeight*.46; flow.bead += (y-flow.bead)*(1-Math.exp(-dt*7)); flow.t = t; return lv>0 || flow.v>.01 || Math.abs(y-flow.bead)>2; },
  draw(c,m){ const lo = scrollY-m.over-40, hi = lo+m.H+80, w = trunk.w; for(const q of trunk.p){ if(q.bottom<lo||q.top>hi) continue; const L = q.line, span = q.bottom-q.top||1, at = Math.max(0,Math.min(1,(flow.bead-q.top)/span))*(L.length-1), inside = flow.bead>q.top-30&&flow.bead<q.bottom+30; let px, py; c.lineCap = 'round'; c.lineJoin = 'round';
      for(let i=0;i<L.length;i++){ const [x,y] = L[i]; if(y>lo&&y<hi&&i){ const g = inside ? Math.exp(-(((i-at)/4.2)**2))*1.25 : 0, p = flow.v>.01 ? Math.max(0,Math.sin(i*.30-(flow.t||0)*13))**3*flow.v*1.9 : 0; c.lineWidth = w*(1+g+p); c.beginPath(); c.moveTo(px,py); c.lineTo(x,y); c.stroke(); } px = x; py = y; } } } });
const bead = {x:-999,y:-999,r:0}; metal.layers.push({ top:() => bead.y-60, bottom:() => bead.y+60, step(dt){ const on = pointer.hover && pointer.over && !still; bead.r += ((on?(pointer.down?24:13):0)-bead.r)*Math.min(1,dt*9); if(bead.x<0){ bead.x=pointer.x; bead.y=pointer.y; } const k = 1-Math.exp(-dt*14); bead.x += (pointer.x-bead.x)*k; bead.y += (pointer.y-bead.y)*k; return bead.r>.5; }, draw:c => blob(c,bead.x,bead.y,bead.r) });

// ---- hands ----
const move = e => { pointer.x = e.pageX; pointer.y = e.pageY; pointer.over = !!e.target.closest?.('#lump'); metal.wake(700); };
addEventListener('pointermove', move, {passive:true}); $('#lump').addEventListener('pointerdown', e => { pointer.down = true; move(e); }); $('#lump').addEventListener('contextmenu', e => e.preventDefault());
for(const n of ['pointerup','pointercancel','blur']) addEventListener(n, () => { pointer.down = false; if(!pointer.hover) pointer.x = pointer.y = -999; metal.wake(2500); });
root.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; pointer.over = false; });
addEventListener('scroll', () => metal.wake(700), {passive:true}); document.addEventListener('visibilitychange', () => { if(!document.hidden) metal.wake(); });
root.classList.add('poured'); place(); let rs; new ResizeObserver(() => { clearTimeout(rs); rs = setTimeout(place,60); }).observe(document.body); document.fonts.ready.then(place);
window.gallium = {metal, sound, word, pointer, toy, trunk, setMacro, wear};
