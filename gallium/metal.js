// Liquid metal for a web page. Layers draw flat white shapes into a mask, in page coordinates.
// The mask is blurred into a height, the height is lit like chrome, and the result lies on the paper.
const VS = `#version 300 es
in vec2 p; out vec2 u; void main(){ u = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D s; uniform vec2 d;
void main(){ vec4 c = texture(s,u)*.1; float w = .1;
  for(int i=1;i<=9;i++){ float f = float(i)/9., g = .1*exp(-f*f*3.2); c += (texture(s,u+d*f)+texture(s,u-d*f))*g; w += g*2.; } o = c/w; }`;
const CHROME = `#version 300 es
precision highp float; in vec2 u; out vec4 o;
uniform sampler2D edge, near, far; uniform vec2 size; uniform float top, t, wave, spin, dark; uniform vec3 ground, lampA, lampB;
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  #define H(q) fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453)
  return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y); }
float height(vec2 q){ return .55*smoothstep(.25,1.,texture(near,q).a) + 1.15*smoothstep(.1,1.,texture(far,q).a); }
vec3 room(vec3 r){                                  // a dim studio: one long window, two coloured lamps, the canvas below
  float c0 = cos(spin), s0 = sin(spin); r.xy = mat2(c0,-s0,s0,c0)*r.xy;
  float y = r.y + .09*sin(r.x*2.2+1.);
  vec3 c = mix(mix(vec3(.60,.67,.78),vec3(.46,.52,.62),dark), vec3(1.), smoothstep(.03,.34,y));
  c = mix(c, mix(vec3(.45,.50,.58),vec3(.10,.115,.145),dark), smoothstep(.46,.86,y));
  c = mix(c, vec3(.018,.020,.028), smoothstep(.055,-.03,y));
  c = mix(c, mix(ground*.96,ground*1.9+.05,dark), smoothstep(-.24,-.46,y));
  c = mix(c, vec3(.02,.022,.03), smoothstep(-.72,-.98,y));
  float L = smoothstep(-.52,-.88,r.x)*smoothstep(.85,.1,abs(r.y)), R = smoothstep(.52,.88,r.x)*smoothstep(.85,.1,abs(r.y));
  c = mix(c, lampA*1.12, L*.92); c = mix(c, lampB*1.12, R*.92);
  return c; }
void main(){
  vec2 px = 1./size, page = vec2(u.x*size.x, top+(1.-u.y)*size.y);
  vec4 m = texture(edge,u); float a = smoothstep(.44,.56,m.a);
  float sh = texture(far,u+vec2(-5.,11.)*px).a; sh = smoothstep(.05,.9,sh)*mix(.26,.62,dark)*(1.-a);
  if(a+sh < .003){ o = vec4(0.); return; }
  float e = 2.4, gx = height(u+vec2(e,0.)*px)-height(u-vec2(e,0.)*px), gy = height(u+vec2(0.,e)*px)-height(u-vec2(0.,e)*px);
  vec2 w = page*.0105; float k = .09+wave;
  vec2 swirl = vec2(n2(w+vec2(t*.13,0.))-.5, n2(w.yx*1.1+vec2(7.,t*.11))-.5)*k + vec2(n2(w*2.7-vec2(t*.21,3.))-.5, n2(w.yx*2.5+vec2(1.,t*.17))-.5)*k*.6;
  vec3 n = normalize(vec3(-gx*5.6+swirl.x, -gy*5.6+swirl.y+.05, 1.));
  vec3 r = reflect(vec3(0.,0.,-1.), n);
  vec3 c = room(r);
  float rim = 1.-n.z; c *= 1.-.35*(1.-dark)*smoothstep(.35,.75,rim); c = max(c, dark*mix(vec3(.05,.054,.066), vec3(.30,.33,.40), smoothstep(.30,.80,rim)));
  vec3 tint = clamp(m.rgb/max(m.a,.001),0.,1.); float sat = 1.-min(tint.r,min(tint.g,tint.b)); c = mix(c, tint*(dot(c,vec3(.4,.4,.2))*.75+.35), sat*.92);
  c = clamp(c,0.,1.2);
  o = vec4(c*a, a+sh); }`;
export class Metal {
  constructor(canvas){
    this.canvas = canvas; this.layers = []; this.mask = document.createElement('canvas'); this.ctx = this.mask.getContext('2d'); this.wave = 0; this.wakeUntil = 0; this.over = 180;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.glc = document.createElement('canvas'); this.page = canvas.getContext('2d');   // drawn off the page, then copied: plain 2D layers scroll and clip the same everywhere
    const gl = this.gl = this.glc.getContext('webgl2', {alpha:true, premultipliedAlpha:true, antialias:false, powerPreference:'high-performance'});
    this.ok = !!gl && !!gl.getExtension('EXT_color_buffer_float'); if(this.ok) gl.getExtension('OES_texture_float_linear');
    if(this.ok) try { this.setup(); } catch(e){ console.warn(e); this.ok = false; }
    if(!this.ok){ this.mask.className = canvas.className; this.mask.setAttribute('aria-hidden','true'); canvas.replaceWith(this.mask); this.canvas = this.mask; }
  }
  setup(){
    const gl = this.gl, prog = fs => { const p = gl.createProgram(); for(const [k,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]]){ const s = gl.createShader(k); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p,s); } gl.bindAttribLocation(p,0,'p'); gl.linkProgram(p); const u = {}; for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){ const n = gl.getActiveUniform(p,i).name; u[n] = gl.getUniformLocation(p,n); } return {p,u}; };
    this.blur = prog(BLUR); this.chrome = prog(CHROME);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v); return t; };
    this.src = tex(); this.fb = {}; for(const n of ['e1','e2','n1','n2','f1','f2']) this.fb[n] = {t:tex(), f:gl.createFramebuffer()};
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    this.glc.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); this.glc.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.resize(); });
  }
  resize(){
    const W = document.documentElement.clientWidth, docH = document.documentElement.scrollHeight, H = innerHeight+2*this.over;
    this.W = W; this.H = H; this.docH = docH; const dpr = Math.min(devicePixelRatio||1, W>1500?1:1.5), ms = this.ok ? (W<700?1:.6) : dpr;
    this.ms = ms; this.mask.width = Math.round(W*ms); this.mask.height = Math.round(H*ms);
    this.canvas.style.width = W+'px'; this.canvas.style.height = H+'px';
    if(!this.ok) return; const gl = this.gl; this.canvas.width = this.glc.width = Math.round(W*dpr); this.canvas.height = this.glc.height = Math.round(H*dpr);
    for(const [n,s] of [['e1',ms],['e2',ms],['n1',.5],['n2',.5],['f1',.25],['f2',.25]]){ const q = this.fb[n]; q.w = Math.max(1,Math.round(W*s)); q.h = Math.max(1,Math.round(H*s)); gl.bindTexture(gl.TEXTURE_2D,q.t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,q.w,q.h,0,gl.RGBA,gl.HALF_FLOAT,null); gl.bindFramebuffer(gl.FRAMEBUFFER,q.f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,q.t,0); }
    this.wake();
  }
  wake(ms=1200){ this.wakeUntil = Math.max(this.wakeUntil, performance.now()+ms); if(!this.raf) this.raf = requestAnimationFrame(t => this.tick(t)); }
  tick(now){
    this.raf = 0; const dt = Math.min(.05, (now-(this.last||now))/1000)||.016; this.last = now;
    const top = Math.round(scrollY-this.over); let live = false;
    for(const l of this.layers) if(l.bottom()>top && l.top()<top+this.H) live = l.step?.(dt, now/1000, this) || live;
    this.paint(top, now/1000);
    if(live || now<this.wakeUntil) this.raf = requestAnimationFrame(t => this.tick(t)); else this.last = 0;
  }
  paint(top, time){
    const c = this.ctx, ms = this.ms; c.setTransform(1,0,0,1,0,0); c.globalCompositeOperation='source-over'; c.clearRect(0,0,this.mask.width,this.mask.height); c.setTransform(ms,0,0,ms,0,-top*ms); c.fillStyle = c.strokeStyle = this.ok?'#fff':(this.ink||'#999');
    for(const l of this.layers) if(l.bottom()>top && l.top()<top+this.H) l.draw(c, this);
    this.canvas.style.transform = `translateY(${top}px)`; if(!this.ok || this.lost) return;
    const gl = this.gl, fb = this.fb, to = q => { gl.bindFramebuffer(gl.FRAMEBUFFER,q?q.f:null); gl.viewport(0,0,q?q.w:this.canvas.width,q?q.h:this.canvas.height); }, tri = () => gl.drawArrays(gl.TRIANGLES,0,3), W=this.W, H=this.H;
    gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.mask);
    gl.useProgram(this.blur.p); gl.uniform1i(this.blur.u.s,0);
    const pass = (from,a,b,r) => { gl.bindTexture(gl.TEXTURE_2D,from); to(a); gl.uniform2f(this.blur.u.d,r/W,0); tri(); gl.bindTexture(gl.TEXTURE_2D,a.t); to(b); gl.uniform2f(this.blur.u.d,0,r/H); tri(); };
    const big = this.W>900?1:this.W>520?.75:.42; pass(this.src,fb.e1,fb.e2,2.8); pass(fb.e2.t,fb.n1,fb.n2,11*big); pass(fb.n2.t,fb.f1,fb.f2,44*big);
    to(null); gl.useProgram(this.chrome.p); const u = this.chrome.u; [['edge',fb.e2],['near',fb.n2],['far',fb.f2]].forEach(([n,q],i) => { gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,q.t); gl.uniform1i(u[n],i); });
    gl.uniform2f(u.size,W,H); gl.uniform1f(u.top,top); gl.uniform1f(u.t,this.still?3:time); gl.uniform1f(u.wave,this.wave); gl.uniform1f(u.spin,this.spin||0); gl.uniform1f(u.dark,this.dark??1); gl.uniform3fv(u.ground,this.ground||[.08,.08,.09]); gl.uniform3fv(u.lampA,this.lampA||[1,.6,.1]); gl.uniform3fv(u.lampB,this.lampB||[.2,.6,1]); tri(); gl.activeTexture(gl.TEXTURE0); this.page.globalCompositeOperation = 'copy'; this.page.drawImage(this.glc,0,0);
  }
}
// ---- a word whose letters melt, each at its own temperature ----
export class Word {
  constructor(font){ this.f = font; this.l = font.letters.map((g,i) => ({g, i, heat:0, want:0, drips:[]})); }
  layout(x, y, w){ this.x=x; this.y=y; this.k=w/this.f.width; this.width=w; this.cap=this.f.cap*this.k; for(const q of this.l){ q.x=x+q.g.x*this.k; q.w=q.g.w*this.k; q.h=q.g.top*this.k; } return this; }
  draw(c, t=0){ const k=this.k;
    for(const q of this.l){ const h=Math.max(0,Math.min(1,q.heat)), top=q.g.top, mid=q.g.w/2, sag=h*h; c.beginPath();
      for(const o of q.g.o){ for(let j=0;j<o.length;j+=2){ let u=o[j], v=o[j+1]; const n=v/top;                    // n: 0 at the foot, 1 at the top
          if(h>.01){ const wob=Math.sin(u*.0135+q.i*2.1)*.5+Math.sin(u*.031+q.i+t*.7)*.25; v -= sag*top*n*(.60+.22*wob); u = mid+(u-mid)*(1+sag*.16*(1-n)); v -= sag*(1-n)*(26+34*wob); u += h*6*Math.sin(v*.02+t*1.3+q.i); }
          const X=q.x+u*k, Y=this.y-v*k; j?c.lineTo(X,Y):c.moveTo(X,Y); } c.closePath(); } c.fill();
      if(h>.72){ const m=(h-.72)/.28, R=q.w*.5*m; c.beginPath(); c.ellipse(q.x+q.w/2,this.y-this.cap*.10,R*1.12,this.cap*.17*m,0,0,7); c.fill(); }
      for(const d of q.drips){ const dx=q.x+d.x*q.w, r=d.r, yb=this.y-this.cap*.04, ye=this.y+d.len; c.beginPath(); c.moveTo(dx-r*1.7,yb); c.quadraticCurveTo(dx-r*.42,yb+(ye-yb)*.35,dx-r*.62,ye); c.lineTo(dx+r*.62,ye); c.quadraticCurveTo(dx+r*.42,yb+(ye-yb)*.35,dx+r*1.7,yb); c.closePath(); c.fill(); c.beginPath(); c.arc(dx,ye,r,0,7); c.fill(); } } }
  step(dt, drop){ let hot=0; for(const q of this.l){ q.heat += (q.want-q.heat)*(1-Math.exp(-dt*(q.want>q.heat?1.5:1.0))); hot=Math.max(hot,q.heat);
      if(drop){ if(q.heat>.42 && q.drips.length<3 && Math.random()<dt*1.8*q.heat) q.drips.push({x:.14+Math.random()*.72, len:.1, r:this.cap*(.022+Math.random()*.026), v:4+Math.random()*8});
        q.drips=q.drips.filter(d => { if(q.heat>.32) d.v+=dt*(24+90*q.heat); else d.v-=dt*170; d.len+=d.v*dt; if(d.len>this.cap*.36){ drop(q.x+d.x*q.w, this.y+d.len, d.r*1.3, d.v); return false; } return d.len>0; }); } } return hot; }
}
export const blob = (c,x,y,r,sq=1) => { if(r<=.3) return; c.beginPath(); c.ellipse(x,y,r,r*sq,0,0,7); c.fill(); };
