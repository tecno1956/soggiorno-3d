// Visita del soggiorno in VR (Quest), sul computer e sul telefono. Piano della stanza: X,Y in metri come in pianta, Z altezza.
import * as THREE from './three.module.js';
const $=i=>document.getElementById(i), QS=new URLSearchParams(location.search), ALT=2.7, PI=Math.PI, V3=(x,y,z)=>new THREE.Vector3(x,z,-y);
const quest=/OculusBrowser|Quest/i.test(navigator.userAgent), mobile=!quest&&(/Android|iPhone|iPad/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.userAgent)));
const DIR=(mobile||QS.has('leggera'))?'t2-':'t-';
const stato=t=>{$('stato').textContent=t}; const fatto=q=>{$('barra').firstChild.style.width=Math.round(q*100)+'%'};
// ---------- scena
const R=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'}); R.setPixelRatio(Math.min(devicePixelRatio,mobile?1.75:2)); R.xr.enabled=true; R.xr.setReferenceSpaceType('local-floor'); R.xr.setFoveation(.4); $('vista').append(R.domElement);
const S=new THREE.Scene(); S.background=new THREE.Color('#dfe8f2'); const rig=new THREE.Group(); S.add(rig); const cam=new THREE.PerspectiveCamera(70,1,.04,200); rig.add(cam);
const NL=8, U={amb:{value:new THREE.Color(1,1,1)},n:{value:0},lp:{value:Array.from({length:NL},()=>new THREE.Vector3())},lc:{value:Array.from({length:NL},()=>new THREE.Color())},led:{value:0}};
const VS=`attribute vec4 nor; varying vec2 vu; varying vec3 vp,vn; varying float vg; void main(){vu=uv; vg=nor.w; vec4 p=modelMatrix*vec4(position,1.); vp=p.xyz; vn=mat3(modelMatrix)*nor.xyz; gl_Position=projectionMatrix*viewMatrix*p;}`;
const FS=`uniform sampler2D map,sole; uniform float conSole; uniform vec3 amb,tT,tL,tS; uniform int n; uniform vec3 lp[${NL}],lc[${NL}]; uniform float led,acceso,evid; varying vec2 vu; varying vec3 vp,vn; varying float vg;
void main(){ vec3 c=texture2D(map,vu).rgb; if(conSole>.5) c*=texture2D(sole,vu).r; if(vg>.9){} else if(vg>.62) c*=tS; else if(vg>.37) c*=tL; else if(vg>.12) c*=tT;
 vec3 N=normalize(vn); vec3 L=amb; for(int i=0;i<${NL};i++){ if(i>=n) break; vec3 d=lp[i]-vp; float r2=dot(d,d); float k=(.45+.55*max(dot(N,d)*inversesqrt(r2+1e-4),0.))/(1.+.55*r2); if((lp[i].x-6.)*(vp.x-6.)<0.) k*=.12; L+=lc[i]*k; }
 vec3 o=c*L; if(vg>.9) o=mix(o,vec3(1.,.83,.58)*1.05,max(acceso,led)); o+=evid*vec3(.10,.07,.03); o=mix(o,1.-(1.-.8)*exp(-(o-.8)/.2),step(.8,o)*step(.001,float(n))); gl_FragColor=vec4(o,1.);
 #include <colorspace_fragment>
}`;
const bianco=()=>({value:new THREE.Color(1,1,1)});
const mater=(tex,due)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,side:due?THREE.DoubleSide:THREE.FrontSide,uniforms:{map:tex,amb:U.amb,n:U.n,lp:U.lp,lc:U.lc,sole:{value:null},conSole:{value:0},led:{value:0},acceso:{value:0},evid:{value:0},tT:bianco(),tL:bianco(),tS:bianco()}});
const TEX={}; const tx=k=>TEX[k]??={value:null};
async function immagine(k,ext='jpg'){
  const u=DIR+k+'.'+ext; let t;
  try{ const b=await (await ok(fetch(u))).blob(); const im=await createImageBitmap(b,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'}); t=new THREE.Texture(im); t.flipY=false; }
  catch(e){ t=await new THREE.TextureLoader().loadAsync(u); }
  t.colorSpace=k.endsWith('_sera')?THREE.NoColorSpace:THREE.SRGBColorSpace; t.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy()); t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.needsUpdate=true; tx(k).value=t; if(!R.xr.isPresenting) R.initTexture(t); return t; }
const ok=async p=>{const r=await p; if(!r.ok) throw Error('Non trovo '+r.url); return r};
// ---------- modelli
let MOD={}, HF, G; const CATG={mobile:'Credenze',quadro:'Quadri',quadro2:'Quadri',quadro3:'Quadri',vaso1:'Vasi e oggetti',vaso2:'Vasi e oggetti',vaso3:'Vasi e oggetti',vaso4:'Vasi e oggetti',libri1:'Vasi e oggetti',libri2:'Vasi e oggetti',frutta:'Vasi e oggetti',utensili:'Vasi e oggetti',bottiglia:'Vasi e oggetti',macinapepe:'Vasi e oggetti',lampada:'Lampade',piantana:'Lampade',lampadario:'Lampade',faretto:'Lampade',tavolo:'Tavoli',sedia1:'Sedie',tappeto:'Tappeti',divano:'Divani',poltrona:'Divani',tavolino1:'Tavoli',tavolino2:'Tavoli',ulivo:'Piante'};
const CATS=['Divani','Letti','Tavoli','Sedie','Credenze','Comodini','Tappeti','Vasi e oggetti','Piante','Lampade','Quadri']; let ELENCO=[];
const FRONTE={quadro:0,quadro2:PI,quadro3:PI};
function geo(g,bin){ const b=new THREE.BufferGeometry(); b.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bin,g.pos[0],g.pos[1]),3)); b.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(bin,g.uv[0],g.uv[1]),2)); b.setAttribute('nor',new THREE.BufferAttribute(new Int8Array(bin,g.nor[0],g.nor[1]),4,true)); b.setIndex(new THREE.BufferAttribute(new Uint32Array(bin,g.idx[0],g.idx[1]),1)); b.computeBoundingSphere(); return b; }
function ombra(m){ // ombra di contatto ricavata dalla forma vista dall'alto
  if(m.tipo==='parete'||m.tipo==='soffitto') return null; const p=m.tipo==='sopra'?.03:.14, L=m.w*m.c+2*p, K=m.h*m.c+2*p, nx=48, ny=48; let a=new Float32Array(nx*ny);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){ const c=cella(m,m.x-p+(i+.5)*L/nx,m.y-p+(j+.5)*K/ny); if(c) a[j*nx+i]=Math.exp(-Math.max(0,c[0])/(m.tipo==='sopra'?.05:.2)); }
  const rx=Math.max(1,Math.round(p*.45/L*nx)), ry=Math.max(1,Math.round(p*.45/K*ny)); for(let q=0;q<3;q++){ const b=new Float32Array(nx*ny); for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){ let s=0; for(let k=-rx;k<=rx;k++) s+=a[j*nx+Math.min(nx-1,Math.max(0,i+k))]*(i+k>=0&&i+k<nx); b[j*nx+i]=s/(2*rx+1);} a=new Float32Array(nx*ny); for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){ let s=0; for(let k=-ry;k<=ry;k++) if(j+k>=0&&j+k<ny) s+=b[(j+k)*nx+i]; a[j*nx+i]=s/(2*ry+1);} }
  const d=new Uint8Array(nx*ny*4); for(let i=0;i<nx*ny;i++) d[i*4+3]=Math.min(255,a[i]*(m.tipo==='tappeto'?90:165)); const t=new THREE.DataTexture(d,nx,ny); t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true;
  const g=new THREE.PlaneGeometry(L,K); g.rotateX(-PI/2); g.translate(m.x-p+L/2,0,-(m.y-p+K/2)); return {g,mt:new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})}; }
function cella(m,x,y){ const i=Math.floor((x-m.x)/m.c), j=Math.floor((y-m.y)/m.c); if(i<0||j<0||i>=m.w||j>=m.h) return null; const k=j*m.w+i; return m.lo[k]===null?null:[m.lo[k]/1000,m.hi[k]/1000]; }
// ---------- pezzi nella stanza
const PZ=[]; let sel=null, modificato=false;
function crea(id,X,Y,Z=0,r=0,k={}){ const m=MOD[id]; if(!m) return null; const g=new THREE.Group(); const mats=[]; for(const q of m.gr){ const mt=mater(tx(q.atl),q.atl==='foglie'||m.tipo==='parete'||m.cat==='Tavoli'||m.cat==='Vasi e oggetti'||m.cat==='Lampade'||m.id==='divano'); mats.push(mt); const me=new THREE.Mesh(q.geo,mt); g.add(me); }
  const p={m,X,Y,Z,r,g,mats,on:k.on??!!m.luce,col:k.col||{}}; if(m.omb??=ombra(m)||0){ p.sh=new THREE.Mesh(m.omb.g,m.omb.mt); p.sh.position.y=m.tipo==='terra'?.021:.003; p.sh.renderOrder=2; g.add(p.sh); }
  S.add(g); PZ.push(p); colora(p); posa(p); return p; }
function posa(p){ p.g.position.set(p.X,p.Z,-p.Y); p.g.rotation.y=p.r; luciNuove=true; }
function togli(p){ S.remove(p.g); p.mats.forEach(m=>m.dispose()); PZ.splice(PZ.indexOf(p),1); if(sel===p) scegli(null); assesta(); salva(); }
const lin=h=>new THREE.Color(h), TB=lin('#dcd6ca'), SB=lin('#dedad2'), LB=lin('#c9ad86');
const PAL={T:['#e6dfd2','#b9b2a6','#6d6f70','#8a9a78','#b0603f','#7a2f35','#2f4a63','#c9953f'],L:['#c9ad86','#8d6240','#5a3a26','#2b2624','#e9e4da'],S:['#e8e4dc','#b7b6b0','#5f6b62','#33434f','#a65f45','#7a2f35','#2b2827','#c9a75e']};
const NOMI={T:'Tessuto',L:'Legno',S:'Smalto'};
function colora(p){ const f=(h,b)=>{const c=lin(h);return new THREE.Color(c.r/b.r,c.g/b.g,c.b/b.b)}; for(const m of p.mats){ m.uniforms.tT.value=p.col.T?f(p.col.T,TB):new THREE.Color(1,1,1); m.uniforms.tL.value=p.col.L?f(p.col.L,LB):new THREE.Color(1,1,1); m.uniforms.tS.value=p.col.S?f(p.col.S,SB):new THREE.Color(1,1,1); m.uniforms.acceso.value=p.on&&p.m.luce?1:0; } }
const loc=(p,x,y)=>{const a=x-p.X,b=y-p.Y,c=Math.cos(p.r),s=Math.sin(p.r);return [a*c+b*s,-a*s+b*c]}, glo=(p,x,y)=>{const c=Math.cos(p.r),s=Math.sin(p.r);return [p.X+x*c-y*s,p.Y+x*s+y*c]};
function colonna(p,x,y){ const [a,b]=loc(p,x,y); const c=cella(p.m,a,b); return c?[c[0]+p.Z,c[1]+p.Z]:null; }
const fisso=(x,y)=>{const i=Math.floor((x-HF.x0)/HF.c+1e-6),j=Math.floor((y-HF.y0)/HF.c+1e-6);return i<0||j<0||i>=HF.nx||j>=HF.ny?255:HF.h[j*HF.nx+i]};
function appoggio(x,y,salta){ const h=fisso(x,y); if(h===255) return null; let z=h/100; for(const p of PZ){ if(salta?.has(p)||p.m.tipo==='parete'||p.m.tipo==='soffitto') continue; const c=colonna(p,x,y); if(c&&c[1]>z&&c[1]<1.9) z=c[1]; } return z; }
function assesta(fermi=new Set()){ const l=PZ.filter(p=>p.m.tipo==='sopra'&&!fermi.has(p)).sort((a,b)=>a.Z-b.Z), via=new Set(l); for(const p of l){ const z=appoggio(p.X,p.Y,via); via.delete(p); if(z!==null&&Math.abs(z-p.Z)>.002){ p.Z=z; posa(p); } } }
function sovrapposto(p,X,Y,r=p.r){ const m=p.m, st=Math.max(1,Math.ceil(Math.sqrt(m.w*m.h/220))), v={X,Y,r}; let n=0; for(let j=0;j<m.h;j+=st)for(let i=0;i<m.w;i+=st){ const k=j*m.w+i; if(m.lo[k]===null) continue; const [x,y]=glo(v,(m.x+(i+.5)*m.c)*.97,(m.y+(j+.5)*m.c)*.97); const h=fisso(x,y); if(h===255||h/100>m.lo[k]/1000+.01) n++; } return n; }
function legati(p){ const L=[p]; for(let i=0;i<L.length;i++) if(L[i].m.tipo!=='sopra'||i===0) for(const q of PZ){ if(L.includes(q)||q.m.tipo!=='sopra'||L[i].m.tipo==='tappeto') continue; const c=colonna(L[i],q.X,q.Y); if(c&&Math.abs(c[1]-q.Z)<.035) L.push(q); } return L.slice(1); }
// ---------- raggio nella stanza
function raggio(o,d,salta,muriSolo){ // o,d nel piano della casa
  const cand=[]; if(!muriSolo) for(const p of PZ){ if(salta?.has(p)) continue; const rr=p.m.rag; const ax=p.X-o.x,ay=p.Y-o.y,dh=Math.hypot(d.x,d.y)||1e-6; const t=(ax*d.x+ay*d.y)/dh; const q=Math.hypot(ax-d.x/dh*t,ay-d.y/dh*t); if(q<rr+.03&&t>-rr) cand.push(p); }
  let pi=null; for(let t=.05;t<11;t+=.025){ const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t;
    for(const p of cand){ if(p.m.tipo==='tappeto') continue; if(Math.hypot(x-p.X,y-p.Y)>p.m.rag+.02) continue; const c=colonna(p,x,y); if(c&&z>c[0]-.015&&z<c[1]+.015) return {t,x,y,z,p,sopra:z>c[1]-.05}; }
    if(z<=0){ const u=-o.z/d.z, X=o.x+d.x*u,Y=o.y+d.y*u; if(fisso(X,Y)===255) return {t:u,x:X,y:Y,z:0,muro:true}; for(const p of cand) if(p.m.tipo==='tappeto'&&colonna(p,X,Y)) return {t:u,x:X,y:Y,z:0,p,pav:true}; return {t:u,x:X,y:Y,z:0,pav:true}; }
    if(z>=ALT) return {t,x,y,z:ALT,soff:true};
    const h=fisso(x,y); if(h===255){ let nx=0,ny=0; if(pi){ if(fisso(x,pi.y)===255) nx=-Math.sign(d.x); else ny=-Math.sign(d.y); } return {t,x,y,z,muro:true,nx,ny}; } if(h/100>z) return {t,x,y,z,piano:true}; pi={x,y}; }
  return null; }
const passo=[[0,0],...Array.from({length:8},(_,i)=>[Math.cos(i*PI/4),Math.sin(i*PI/4)])];
function siCammina(x,y){ for(const [a,b] of passo){ if(fisso(x+a*.2,y+b*.2)!==0) return false; } for(const p of PZ){ if(p.m.tipo==='tappeto'||p.m.tipo==='soffitto'||p.m.tipo==='parete'||Math.hypot(x-p.X,y-p.Y)>p.m.rag+.2) continue; for(const [a,b] of passo){ const c=colonna(p,x+a*.13,y+b*.13); if(c&&c[0]<1.6&&c[1]>.08) return false; } } return true; }
// ---------- luci
let sera=false, luciNuove=true;
function luci(){ luciNuove=false; const h=testa(), L=PZ.filter(p=>p.m.luce&&p.on).sort((a,b)=>Math.hypot(a.X-h.x,a.Y-h.y)-Math.hypot(b.X-h.x,b.Y-h.y)); let n=0; const f=sera?1:.06; if(sera){ U.lp.value[n].copy(V3(5.55,4,1.35)); U.lc.value[n++].setRGB(1.1,.8,.5); }
  for(const p of L){ if(n>=NL) break; const [x,y]=glo(p,p.m.luce.x||0,0); U.lp.value[n].copy(V3(x-(p.m.luce.x?p.m.cx||0:0),y,p.Z+p.m.luce.z)); const k=p.m.luce.forza*f*.95; U.lc.value[n++].setRGB(k,k*.76,k*.48); } U.n.value=n;
  U.amb.value.setRGB(...(sera?[.07,.085,.13]:[1,1,1])); if(cielo) cielo.material.color.setRGB(...(sera?[.035,.05,.10]:[1,1,1])); for(const m of FISSI) { m.uniforms.led.value=sera?1:0; m.uniforms.conSole.value=sera&&m.uniforms.sole.value?1:0; } $('luce').textContent=sera?'Giorno':'Sera'; }
const FISSI=[]; let cielo=null, vetro=null;
// ---------- memoria della disposizione
const CH='soggiorno-3d-v1'; let INIZIO=[];
function salva(){ modificato=true; try{ localStorage.setItem(CH,JSON.stringify({sera,p:PZ.map(p=>[p.m.id,+p.X.toFixed(3),+p.Y.toFixed(3),+p.Z.toFixed(3),+p.r.toFixed(4),p.on?1:0,p.col])})); }catch(e){} disegna(); }
function carica(l){ while(PZ.length){ const p=PZ.pop(); S.remove(p.g); p.mats.forEach(m=>m.dispose()); } sel=null; for(const [id,X,Y,Z,r,on,col] of l) crea(id,X,Y,Z,r,{on:!!on,col:col||{}}); luciNuove=true; }
// ---------- scelta, spostamento
function scegli(p){ if(sel) sel.mats.forEach(m=>m.uniforms.evid.value=0); sel=p; if(p) p.mats.forEach(m=>m.uniforms.evid.value=.6); disegna(); }
function gira(p,a,L=legati(p)){ const r0=p.r; if((p.m.tipo==='terra')&&sovrapposto(p,p.X,p.Y,r0+a)>sovrapposto(p,p.X,p.Y,r0)) return false; const c=Math.cos(a),s=Math.sin(a); for(const q of L){ const x=q.X-p.X,y=q.Y-p.Y; q.X=p.X+x*c-y*s; q.Y=p.Y+x*s+y*c; q.r+=a; posa(q); } p.r+=a; posa(p); return true; }
function sposta(p,X,Y,Z,L){ const dx=X-p.X,dy=Y-p.Y,dz=Z-p.Z; p.X=X;p.Y=Y;p.Z=Z;posa(p); for(const q of L){ q.X+=dx;q.Y+=dy;q.Z+=dz;posa(q);} }
class Presa{ // un puntatore: mano, telecomando, mouse o dito
  constructor(){this.stato=null}
  giu(o,d,t){ const h=raggio(o,d); this.t0=t; this.h=h; this.d0=d.clone(); this.stato=h?'attesa':null; }
  prendi(o,d){ const h=this.h,p=h.p; this.p=p; this.L=legati(p); this.stato='presa'; scegli(p); this.D=Math.max(.3,Math.hypot(h.x-o.x,h.y-o.y)); this.pt=Math.asin(d.z); this.ox=p.X-h.x; this.oy=p.Y-h.y; }
  muovi(o,d,t){ if(this.stato==='attesa'){ const p=this.h.p, a=d.angleTo(this.d0); if(p&&(p.m.tipo==='tappeto'?t-this.t0>450:(t-this.t0>260||a>.025))) this.prendi(o,d); else return; }
    if(this.stato!=='presa') return; const p=this.p, tip=p.m.tipo, S_=new Set([p,...this.L]);
    if(tip==='sopra'){ const h=raggio(o,d,S_); if(!h||h.soff) return; const n=Math.hypot(d.x,d.y)||1; let k=h.p&&!h.sopra?.07:h.muro?-.12:h.piano?.05:0; const X=h.x+d.x/n*k,Y=h.y+d.y/n*k; const z=appoggio(X,Y,S_); if(z!==null) sposta(p,X,Y,z,this.L); return; }
    if(tip==='parete'){ const h=raggio(o,d,S_,true); if(!h||!h.muro||(!h.nx&&!h.ny)) return; const fr=FRONTE[p.m.id]??-PI/2, sp=Math.min(p.m.w,p.m.h)*p.m.c/2; let X=h.x,Y=h.y; const c=HF.c; if(h.nx) X=(h.nx<0?Math.floor((X+1e-6)/c):Math.ceil((X-1e-6)/c))*c+h.nx*sp; if(h.ny) Y=(h.ny<0?Math.floor((Y+1e-6)/c):Math.ceil((Y-1e-6)/c))*c+h.ny*sp; p.r=Math.atan2(h.ny,h.nx)-fr; sposta(p,X,Y,Math.min(2.2,Math.max(.6,h.z)),[]); return; }
    const D=Math.min(8,Math.max(.25,this.D*Math.exp((Math.asin(d.z)-this.pt)*2.6))), a=Math.atan2(d.y,d.x), X=o.x+D*Math.cos(a)+this.ox, Y=o.y+D*Math.sin(a)+this.oy;
    if(tip==='soffitto'){ if(fisso(X,Y)!==255) sposta(p,X,Y,ALT,[]); return; }
    if(tip==='tappeto'){ if(fisso(X,Y)!==255) sposta(p,X,Y,0,[]); return; }
    const n0=sovrapposto(p,p.X,p.Y); for(const [x,y] of [[X,Y],[X,p.Y],[p.X,Y]]) if(sovrapposto(p,x,y)<=n0){ sposta(p,x,y,p.Z,this.L); break; } }
  su(o,d,t){ const s=this.stato; this.stato=null; if(s==='presa'){ assesta(); salva(); return; } if(s!=='attesa') return; const h=this.h,p=h.p; if(p&&p.m.tipo!=='tappeto'){ if(p.m.luce){ p.on=!p.on; colora(p); luciNuove=true; salva(); } scegli(p); return; } if(p&&sel!==p&&this.lungo) scegli(p); if(h.pav&&siCammina(h.x,h.y)) vai(h.x,h.y); else if(h.pav){ const q=vicino(h.x,h.y); if(q) vai(...q); } else if(!p) scegli(null); }
}
function vicino(x,y){ for(let r=.1;r<.75;r+=.1)for(let i=0;i<16;i++){ const a=i*PI/8,X=x+r*Math.cos(a),Y=y+r*Math.sin(a); if(siCammina(X,Y)) return [X,Y]; } return null; }
// ---------- chi guarda
const _v=new THREE.Vector3(); const testa=()=>{ cam.getWorldPosition(_v); return {x:_v.x,y:-_v.z,z:_v.y}; }; let meta=null, yaw=0, pit=-.08;
const sguardo=()=>{ const v=new THREE.Vector3(); cam.getWorldDirection(v); return Math.atan2(-v.z,v.x); };
function vai(x,y){ if(R.xr.isPresenting){ const h=testa(); rig.position.x+=x-h.x; rig.position.z-=y-h.y; luciNuove=true; } else meta=[x,y]; }
function aggiungi(id){ const m=MOD[id], h=testa(), a=sguardo(), dx=Math.cos(a),dy=Math.sin(a); if(m.gr.some(q=>!tx(q.atl).value)) return avviso('La libreria si sta ancora caricando: riprova tra un momento.'); let X=h.x,Y=h.y,Z=0,r=0,p;
  if(m.tipo==='parete'){ let t=null; for(let k=0;k<12&&!t;k++){ const b=a+(k%2?1:-1)*Math.ceil(k/2)*.5; const q=raggio({x:h.x,y:h.y,z:1.5},{x:Math.cos(b),y:Math.sin(b),z:0},null,true); if(q&&q.muro&&(q.nx||q.ny)) t=[b]; } if(!t) return; p=crea(id,X,Y,1.5,0); const P=new Presa(); P.stato='presa'; P.p=p; P.L=[]; P.muovi({x:h.x,y:h.y,z:1.5},new THREE.Vector3(Math.cos(t[0]),Math.sin(t[0]),0),0); }
  else { const prova=(x,y)=>{ const f=fisso(x,y); if(f===255) return false; if(m.tipo==='soffitto'||m.tipo==='tappeto') return true; if(m.tipo==='sopra') return true; if(sovrapposto({m,r},x,y,r)) return false; if(Math.hypot(x-h.x,y-h.y)<m.rag*.75+.3) return false; return !PZ.some(q=>q.m.tipo==='terra'&&Math.hypot(q.X-x,q.Y-y)<(q.m.rag+m.rag)*.72); };
    r=Math.round((a-PI/2)/(PI/2))*(PI/2); let t=null; const base=m.tipo==='sopra'?1.1:1.2+m.rag; fuori: for(const lasco of [0,1]) for(let ra=0;ra<4.5;ra+=.2) for(let i=0;i<(ra?14:1);i++){ const x=h.x+dx*base+ra*Math.cos(a+i*2*PI/14),y=h.y+dy*base+ra*Math.sin(a+i*2*PI/14); if(lasco?!sovrapposto({m,r},x,y,r):prova(x,y)){ t=[x,y]; break fuori; } }
    if(!t) return avviso('Qui non c’è posto per questo pezzo.'); [X,Y]=t; Z=m.tipo==='soffitto'?ALT:m.tipo==='sopra'?appoggio(X,Y):0; p=crea(id,X,Y,Z??0,r); }
  scegli(p); assesta(); salva(); avviso(m.nome+' aggiunto. Prendilo e mettilo dove vuoi.'); return p; }
// ---------- pannello della libreria: lo stesso disegno vale per VR, computer e telefono
const C=$('lib'), g=C.getContext('2d'); let cat=0,pag=0,TASTI=[],aperta=false,sicuro=0,msg='',msgT=0,SP=null; const PT=new THREE.CanvasTexture(C); PT.colorSpace=THREE.SRGBColorSpace; PT.generateMipmaps=false; PT.minFilter=THREE.LinearFilter;
const pannello=new THREE.Mesh(new THREE.PlaneGeometry(.86,.7396),new THREE.MeshBasicMaterial({map:PT,transparent:true,depthTest:false})); pannello.visible=false; pannello.renderOrder=9; S.add(pannello);
function rr(x,y,w,h,r,f){ g.fillStyle=f; g.beginPath(); g.roundRect(x,y,w,h,r); g.fill(); }
function tasto(x,y,w,h,t,f,o={}){ rr(x,y,w,h,14,o.f||'#3b332c'); g.fillStyle=o.c||'#f6efe4'; g.font=`600 ${o.s||24}px "Segoe UI",sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(t,x+w/2,y+h/2+1,w-12); TASTI.push([x,y,w,h,f]); }
function avviso(t){ msg=t; msgT=performance.now()+4500; disegna(); if(!aperta&&!R.xr.isPresenting){ aiuto(t); } }
function disegna(){ if(!HF) return; TASTI=[]; g.clearRect(0,0,1000,860); rr(0,0,1000,860,28,'#262019'); g.textAlign='left'; g.textBaseline='middle'; g.fillStyle='#f6efe4'; g.font='600 34px "Segoe UI",sans-serif'; g.fillText('Libreria',30,46);
  tasto(400,18,150,56,sera?'Giorno':'Sera',()=>{sera=!sera;luciNuove=true;salva()}); tasto(562,18,250,56,sicuro>performance.now()?'Sicuro? Tocca ancora':'Rimetti tutto a posto',()=>{ if(sicuro>performance.now()){ sicuro=0; carica(INIZIO); salva(); } else { sicuro=performance.now()+4000; disegna(); } },{s:21,f:sicuro>performance.now()?'#a14a32':undefined}); tasto(824,18,152,56,'Chiudi',()=>apriLib(false),{f:'#e0a05a',c:'#211c18'});
  CATS.forEach((c,i)=>tasto(20,92+i*50,196,44,c,()=>{cat=i;pag=0;disegna()},{s:21,f:i===cat?'#e0a05a':undefined,c:i===cat?'#211c18':undefined}));
  const l=ELENCO.filter(m=>m.cat===CATS[cat]), np=Math.ceil(l.length/12); pag=Math.min(pag,np-1); l.slice(pag*12,pag*12+12).forEach((m,i)=>{ const x=232+(i%4)*187,y=92+Math.floor(i/4)*172; rr(x,y,178,163,14,'#efe7da'); if(SP) g.drawImage(SP,(m.n%10)*160,Math.floor(m.n/10)*160,160,160,x+25,y+2,128,128); g.fillStyle='#211c18'; g.font='500 17px "Segoe UI",sans-serif'; g.textAlign='center'; g.fillText(m.nome,x+89,y+145,168); TASTI.push([x,y,178,163,()=>{ const p=aggiungi(m.id); if(p&&(R.xr.isPresenting||innerWidth<760)) apriLib(false); }]); });
  if(np>1){ tasto(232,610,120,34,'‹ Indietro',()=>{pag=(pag+np-1)%np;disegna()},{s:19}); tasto(856,610,120,34,'Avanti ›',()=>{pag=(pag+1)%np;disegna()},{s:19}); g.fillStyle='#d5c8b6'; g.font='20px "Segoe UI",sans-serif'; g.textAlign='center'; g.fillText(`Pagina ${pag+1} di ${np}`,604,628); }
  rr(20,656,960,188,18,'#1b1612'); g.textAlign='left'; g.fillStyle='#d5c8b6'; g.font='22px "Segoe UI",sans-serif';
  if(msg&&performance.now()<msgT&&!sel){ g.fillText(msg,44,750,910); return fine(); }
  if(!sel){ g.fillText('Tocca un oggetto nella stanza per girarlo, colorarlo, copiarlo o toglierlo.',44,732,910); g.fillText('Tieni premuto e muovi per spostarlo. Le lampade si accendono con un tocco.',44,768,910); return fine(); }
  const p=sel; g.fillStyle='#f6efe4'; g.font='600 26px "Segoe UI",sans-serif'; g.fillText(p.m.nome,44,692,300);
  let x=360; const b=(t,w,f,o)=>{ tasto(x,668,w,50,t,f,{s:21,...o}); x+=w+10; }; if(p.m.tipo!=='parete'){ b('↺ Gira',110,()=>{gira(p,PI/12);salva()}); b('Gira ↻',110,()=>{gira(p,-PI/12);salva()}); } if(p.m.luce) b(p.on?'Spegni':'Accendi',116,()=>{p.on=!p.on;colora(p);luciNuove=true;salva()}); b('Copia',90,()=>{ const q=aggiungi(p.m.id); if(q){ q.col={...p.col}; q.on=p.on; colora(q); salva(); } }); b('Togli',90,()=>togli(p),{f:'#a14a32'});
  let y=736; const cl=Object.keys(NOMI).filter(k=>p.m.cl[k]); if(!cl.length){ g.textAlign='left'; g.fillStyle='#a99c8a'; g.font='20px "Segoe UI",sans-serif'; g.fillText('Questo pezzo ha un solo colore.',44,780); } const due=cl.length>1; cl.slice(0,2).forEach(k=>{ g.textAlign='left'; g.fillStyle='#d5c8b6'; g.font='21px "Segoe UI",sans-serif'; g.fillText(NOMI[k],44,y+(due?22:44)); PAL[k].forEach((c,i)=>{ const X=170+i*98; rr(X,y+(due?0:20),88,due?44:52,10,c); if(p.col[k]===c){ g.strokeStyle='#fff'; g.lineWidth=4; g.stroke(); } TASTI.push([X,y+(due?0:20),88,52,()=>{p.col[k]=c;colora(p);salva()}]); }); y+=52; }); fine(); }
function fine(){ PT.needsUpdate=true; }
function premi(u,v){ for(let i=TASTI.length-1;i>=0;i--){ const [x,y,w,h,f]=TASTI[i]; if(u>=x&&u<=x+w&&v>=y&&v<=y+h){ f(); return true; } } return false; }
function apriLib(s=!aperta){ aperta=s; if(R.xr.isPresenting){ pannello.visible=s; if(s){ const h=testa(),a=sguardo(); pannello.position.copy(V3(h.x+.95*Math.cos(a),h.y+.95*Math.sin(a),h.z-.12)); pannello.lookAt(V3(h.x,h.y,h.z-.02)); } } else C.hidden=!s; $('apri').textContent=s?'Chiudi libreria':'Libreria'; disegna(); }
C.addEventListener('click',e=>{ const b=C.getBoundingClientRect(), k=Math.min(b.width/1000,b.height/860); premi((e.clientX-b.left-(b.width-1000*k)/2)/k,(e.clientY-b.top-(b.height-860*k)/2)/k); });
$('apri').onclick=()=>apriLib(); $('luce').onclick=()=>{sera=!sera;luciNuove=true;salva()};
let aiT; function aiuto(t,b){ const a=$('aiuto'); a.textContent=t; a.hidden=false; clearTimeout(aiT); if(b){ const k=document.createElement('button'); k.textContent='Ho capito'; k.onclick=()=>a.hidden=true; a.append(document.createElement('br'),k); } else aiT=setTimeout(()=>a.hidden=true,4000); }
// ---------- mouse, dito, tastiera
const rc=new THREE.Raycaster(), nd=new THREE.Vector2(), casa=v=>new THREE.Vector3(v.x,-v.z,v.y);
function occhio(e){ nd.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2); cam.updateMatrixWorld(); rc.setFromCamera(nd,cam); return [casa(rc.ray.origin),casa(rc.ray.direction)]; }
const M=new Presa(); let guarda=null, mosso=0; const E=R.domElement; let ult=null;
E.addEventListener('pointerdown',e=>{ if(guarda) return; E.setPointerCapture(e.pointerId); const [o,d]=occhio(e); M.giu(o,d,performance.now()); mosso=0; guarda={x:e.clientX,y:e.clientY,id:e.pointerId}; ult=e; });
E.addEventListener('pointermove',e=>{ if(!guarda||e.pointerId!==guarda.id) return; ult=e; const dx=e.clientX-guarda.x,dy=e.clientY-guarda.y; mosso+=Math.abs(dx)+Math.abs(dy); const [o,d]=occhio(e); const suPezzo=M.stato&&M.h?.p&&M.h.p.m.tipo!=='tappeto';
  if(M.stato==='presa'||suPezzo) M.muovi(o,d,performance.now()); else if(mosso>6){ M.stato=null; yaw+=dx*.0042; pit=Math.max(-1.3,Math.min(1.2,pit+dy*.0042)); } guarda.x=e.clientX; guarda.y=e.clientY; });
const su=e=>{ if(!guarda||e.pointerId!==guarda.id) return; guarda=null; const [o,d]=occhio(e); if(e.type==='pointercancel'){ if(M.stato==='presa') M.su(o,d,0); M.stato=null; } else M.su(o,d,performance.now()); }; E.addEventListener('pointerup',su); E.addEventListener('pointercancel',su);
E.addEventListener('wheel',e=>{ e.preventDefault(); const p=M.stato==='presa'?M.p:sel; if(p&&p.m.tipo!=='parete'){ gira(p,-Math.sign(e.deltaY)*PI/24); salva(); } },{passive:false});
const K={}; addEventListener('keydown',e=>{ K[e.code]=1; if(e.code==='Delete'&&sel) togli(sel); if(e.code==='KeyL') apriLib(); if(e.code==='Escape'){ scegli(null); if(aperta) apriLib(false); } }); addEventListener('keyup',e=>{K[e.code]=0}); addEventListener('blur',()=>{for(const k in K)K[k]=0});
function misura(){ if(R.xr.isPresenting) return; R.setSize(innerWidth,innerHeight); cam.aspect=innerWidth/innerHeight; cam.fov=cam.aspect<1?82:66; cam.updateProjectionMatrix(); } addEventListener('resize',misura);
// ---------- mani e telecomandi
const MANI=[0,1].map(i=>{ const c=R.xr.getController(i), gr=R.xr.getControllerGrip(i), h=R.xr.getHand(i); rig.add(c,gr,h); const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3(0,0,-1)]),new THREE.LineBasicMaterial({color:'#ffd9a0',transparent:true,opacity:.75})); l.renderOrder=12; c.add(l);
  const corpo=new THREE.Mesh(new THREE.CapsuleGeometry(.018,.09,4,12),new THREE.MeshBasicMaterial({color:'#4a433c'})); corpo.rotation.x=PI/2; gr.add(corpo); const pt=new THREE.Mesh(new THREE.SphereGeometry(.012,12,8),new THREE.MeshBasicMaterial({color:'#ffd9a0'})); S.add(pt); pt.visible=false; pt.renderOrder=12; pt.material.transparent=true; pt.material.depthTest=false; l.material.depthTest=false;
  const m={c,gr,h,l,pt,pr:new Presa(),src:null,corpo,giuP:false,scatto:false,tasti:{}}; const o=()=>{ c.updateWorldMatrix(true,false); const p=new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), d=new THREE.Vector3(0,0,-1).transformDirection(c.matrixWorld); return [casa(p),casa(d),p,d]; }; m.o=o;
  c.addEventListener('connected',e=>{ m.src=e.data; corpo.visible=!e.data.hand; l.visible=e.data.targetRayMode!=='gaze'; if(e.data.hand&&!m.giunti){ m.giunti=true; const gs=new THREE.SphereGeometry(.0085,8,6), mt=new THREE.MeshBasicMaterial({color:'#cfae90'}); setTimeout(()=>{ for(const n in h.joints) h.joints[n].add(new THREE.Mesh(gs,mt)); },400); } });
  c.addEventListener('disconnected',()=>{ m.src=null; if(m.pr.stato==='presa'){ assesta(); salva(); } m.pr.stato=null; pt.visible=false; });
  c.addEventListener('selectstart',()=>{ const [a,b,p,d]=o(); const q=puntaPannello(p,d); if(q){ m.giuP=true; if(q.menu) apriLib(); else premi(q.u,q.v); return; } m.giuP=false; m.pr.giu(a,b,performance.now()); m.rollio=rollio(c); });
  c.addEventListener('selectend',()=>{ if(m.giuP){ m.giuP=false; return; } const [a,b]=o(); m.pr.su(a,b,performance.now()); }); return m; });
const rollio=c=>{ const x=new THREE.Vector3(1,0,0).transformDirection(c.matrixWorld); return Math.asin(Math.max(-1,Math.min(1,x.y))); };
// bottone "Libreria" accanto alla mano sinistra
const cm=document.createElement('canvas'); cm.width=256; cm.height=96; { const q=cm.getContext('2d'); q.fillStyle='#e0a05a'; q.beginPath(); q.roundRect(0,0,256,96,40); q.fill(); q.fillStyle='#211c18'; q.font='600 46px "Segoe UI",sans-serif'; q.textAlign='center'; q.textBaseline='middle'; q.fillText('Libreria',128,50); }
const cmt=new THREE.CanvasTexture(cm); cmt.colorSpace=THREE.SRGBColorSpace; const menu=new THREE.Mesh(new THREE.PlaneGeometry(.12,.045),new THREE.MeshBasicMaterial({map:cmt,transparent:true,depthTest:false,side:THREE.DoubleSide})); menu.visible=false; menu.renderOrder=10; S.add(menu);
function puntaPannello(p,d){ rc.set(p,d); rc.far=10; const l=[]; if(pannello.visible) l.push(pannello); if(menu.visible) l.push(menu); if(!l.length) return null; l.forEach(m=>m.updateMatrixWorld()); const h=rc.intersectObjects(l,false)[0]; return h?{menu:h.object===menu,u:h.uv.x*1000,v:(1-h.uv.y)*860,t:h.distance}:null; }
const anello=new THREE.Mesh(new THREE.RingGeometry(.15,.19,40).rotateX(-PI/2),new THREE.MeshBasicMaterial({color:'#ffd9a0',transparent:true,opacity:.9,depthWrite:false})); anello.visible=false; anello.renderOrder=3; S.add(anello);
let nq=0; function vr(dt,t){ anello.visible=false; menu.visible=false; for(const m of MANI){ if(!m.src){ m.pt.visible=false; continue; } const [a,b,p,d]=m.o(); const q=puntaPannello(p,d); let L=4;
    if(m.pr.stato&&!m.giuP){ m.pr.muovi(a,b,t); if(m.pr.stato==='presa'&&m.src.hand&&m.pr.p.m.tipo!=='parete'){ const r=rollio(m.c)-m.rollio; if(Math.abs(r)>.35) gira(m.pr.p,(r-Math.sign(r)*.35)*dt*3.5,m.pr.L); } }
    if(q) L=q.t; else { const S_=m.pr.stato==='presa'?new Set([m.pr.p,...m.pr.L]):null; const h=raggio(a,b,S_); if(h){ L=h.t; if(h.pav&&m.pr.stato!=='presa'){ anello.visible=true; anello.position.copy(V3(h.x,h.y,.024)); const si=siCammina(h.x,h.y); anello.material.color.set(si?'#ffd9a0':'#c0563a'); } } }
    m.l.scale.z=L; m.pt.visible=true; m.pt.position.copy(p).addScaledVector(d,L);
    if(m.src.handedness==='left'){ const f=m.src.hand?m.c:m.gr; f.updateWorldMatrix(true,false); menu.position.setFromMatrixPosition(f.matrixWorld); menu.position.y+=.11; const h=testa(); menu.lookAt(V3(h.x,h.y,h.z)); menu.visible=true; }
    const gp=m.src.gamepad; if(gp&&!m.src.hand){ const x=gp.axes[2]||0,y=gp.axes[3]||0; const pr=MANI.find(k=>k.pr.stato==='presa'); if(pr&&Math.abs(x)>.3&&pr.pr.p.m.tipo!=='parete') gira(pr.pr.p,-x*dt*2,pr.pr.L); else if(m.src.handedness==='right'){ if(Math.abs(x)>.7&&!m.scatto){ m.scatto=true; giraTesta(-Math.sign(x)*PI/6); } if(Math.abs(x)<.3) m.scatto=false; } else if(Math.hypot(x,y)>.2){ const s=sguardo(), h=testa(), v=1.3*dt, X=h.x+(Math.cos(s)*-y+Math.sin(s)*x)*v, Y=h.y+(Math.sin(s)*-y-Math.cos(s)*x)*v; if(siCammina(X,Y)||!siCammina(h.x,h.y)&&fisso(X,Y)===0) vai(X,Y); else if(siCammina(X,h.y)) vai(X,h.y); else if(siCammina(h.x,Y)) vai(h.x,Y); }
      for(const i of [4,5]){ const g_=!!gp.buttons[i]?.pressed; if(g_&&!m.tasti[i]) i===5?apriLib():(sera=!sera,luciNuove=true,salva()); m.tasti[i]=g_; } } } }
function giraTesta(a){ const h=testa(); rig.rotation.y+=a; rig.updateMatrixWorld(true); const c=Math.cos(a),s=Math.sin(a),x=rig.position.x-h.x,z=rig.position.z+h.y; rig.position.x=h.x+x*c+z*s; rig.position.z=-h.y-x*s+z*c; }
// ---------- ingresso in VR
async function preparaVR(){ if(!navigator.xr) return; let si=false; try{ si=await navigator.xr.isSessionSupported('immersive-vr') }catch(e){} if(!si) return; const b=$('vr'); b.hidden=false; b.onclick=async()=>{ try{ const s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor','hand-tracking']}); C.hidden=true; aperta=false; const h=testa(); const y0=yaw; await R.xr.setSession(s); rig.position.set(h.x,0,-h.y); rig.rotation.y=y0; cam.rotation.set(0,0,0); cam.position.set(0,0,0); let k=0; primo=()=>{ if(++k===5){ const q=testa(); rig.position.x+=h.x-q.x; rig.position.z-=h.y-q.y; primo=null; } };
    s.addEventListener('end',()=>{ const q=testa(); rig.rotation.y=0; rig.position.set(q.x,0,-q.y); cam.position.set(0,1.62,0); pannello.visible=menu.visible=anello.visible=false; MANI.forEach(m=>m.pt.visible=false); aperta=false; setTimeout(misura,50); }); }catch(e){ aiuto('Non riesco a entrare in VR: '+e.message); } }; }
let primo=null, tp=0;
function ciclo(t){ const dt=Math.min(.05,(t-tp)/1000||.016); tp=t; if(R.xr.isPresenting){ primo?.(); vr(dt,t); } else { cam.rotation.set(pit,yaw,0,'YXZ'); const h=testa(); if(guarda&&M.stato&&M.h?.p&&ult) { const [o,d]=occhio(ult); M.muovi(o,d,performance.now()); }
    const v=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0), l=(K.KeyD?1:0)-(K.KeyA?1:0); yaw+=((K.ArrowLeft||K.KeyQ?1:0)-(K.ArrowRight||K.KeyE?1:0))*dt*1.6; if(v||l){ meta=null; const s=sguardo(), X=h.x+(Math.cos(s)*v+Math.sin(s)*l)*dt*1.8, Y=h.y+(Math.sin(s)*v-Math.cos(s)*l)*dt*1.8; if(siCammina(X,Y)) metti(X,Y); else if(siCammina(X,h.y)) metti(X,h.y); else if(siCammina(h.x,Y)) metti(h.x,Y); }
    if(meta){ const dx=meta[0]-h.x,dy=meta[1]-h.y,D=Math.hypot(dx,dy); if(D<.02) meta=null; else { const k=Math.min(1,(1-Math.exp(-6*dt))+.01/D); metti(h.x+dx*k,h.y+dy*k); } } }
  if(luciNuove) luci(); R.render(S,cam); }
const metti=(x,y)=>{ rig.position.x=x; rig.position.z=-y; };
// ---------- avvio
(async()=>{ try{
  const [j,bin]=await Promise.all([ok(fetch('casa.json')).then(r=>r.json()),ok(fetch('casa.bin')).then(r=>r.arrayBuffer())]); HF=j.alt; fatto(.15);
  j.mobili.forEach((m,n)=>{ m.gr=[]; m.n=n; m.cl={}; m.cat=m.cat||CATG[m.id]; m.rag=Math.hypot(Math.max(Math.abs(m.x),Math.abs(m.x+m.w*m.c)),Math.max(Math.abs(m.y),Math.abs(m.y+m.h*m.c))); m.cx=m.o[0]-8; MOD[m.id]=m; }); ELENCO=j.mobili.filter(m=>m.cat).sort((a,b)=>(b.id[1]==='_')-(a.id[1]==='_'));
  for(const g of j.gruppi){ const ge=geo(g,bin); if(g.mob){ const m=MOD[g.mob]; m.gr.push({geo:ge,atl:g.atl}); const w=new Int8Array(bin,g.nor[0],g.nor[1]); for(let i=3;i<w.length;i+=4){ const v=w[i]; if(v===32) m.cl.T=1; else if(v===64) m.cl.L=1; else if(v===95) m.cl.S=1; } continue; }
    if(g.nome==='vetro'){ vetro=new THREE.Mesh(ge,new THREE.MeshBasicMaterial({color:'#eef4f7',transparent:true,opacity:.07,side:THREE.DoubleSide,depthWrite:false})); vetro.renderOrder=4; S.add(vetro); continue; } const mt=mater(tx(g.atl),g.nome!=='pavimento'); mt.nome=g.nome; FISSI.push(mt); S.add(new THREE.Mesh(ge,mt)); }
  const prima=['pavimento','muri','cucina','arredo','foglie','fuori','cielo']; let k=0; stato('Carico luci e colori…'); await Promise.all(prima.map(async n=>{ await immagine(n); fatto(.15+.85*++k/prima.length); }));
  const ct=TEX.cielo.value; ct.wrapS=THREE.RepeatWrapping; ct.repeat.x=-1; ct.offset.x=1; ct.needsUpdate=true; cielo=new THREE.Mesh(new THREE.SphereGeometry(90,48,32),new THREE.MeshBasicMaterial({map:ct,side:THREE.BackSide,depthWrite:false})); cielo.position.copy(V3(8,3,1.6)); cielo.renderOrder=-1; S.add(cielo);
  INIZIO=j.mobili.filter(m=>!m.id.startsWith('c_')).map(m=>[m.id,m.o[0],m.o[1],m.o[2],0,1,{}]); let l=INIZIO; try{ const s=JSON.parse(localStorage.getItem(CH)); if(s?.p&&!QS.has('nuovo')){ l=s.p.filter(q=>MOD[q[0]]); sera=!!s.sera; } }catch(e){} carica(l);
  metti(6.65,5.1); cam.position.set(0,1.62,0); yaw=-.78-PI/2+ (PI/2-0) ; yaw=Math.atan2(Math.sin(-.8),Math.cos(-.8))-PI/2; misura(); $('avvio').hidden=true; $('comandi').hidden=false; R.setAnimationLoop(ciclo); disegna(); preparaVR();
  aiuto(mobile?'Trascina per guardarti intorno. Tocca il pavimento per spostarti. Tieni premuto un mobile e trascinalo per muoverlo.':quest?'Premi “Entra in VR”. Punta il pavimento e premi per spostarti; tieni premuto un mobile per muoverlo. Il tasto “Libreria” è accanto alla mano sinistra.':'Trascina per guardarti intorno. Clicca il pavimento o usa W A S D per spostarti. Trascina un mobile per muoverlo, con la rotellina lo giri.',true);
  const im=new Image(); im.src='miniature.jpg'; im.onload=()=>{SP=im;disegna()}; 
  for(const n of ['cat1','cat2']) await immagine(n);
  for(const n of ['pavimento','muri','cucina']){ const t=await immagine(n+'_sera'); FISSI.find(m=>m.nome===n).uniforms.sole.value=t; luciNuove=true; } window.PRONTO=true;
 }catch(e){ console.error(e); stato('Qualcosa non si è caricato. Controlla la connessione e ricarica la pagina. ('+e.message+')'); } })();
window.VR={THREE,R,S,cam,rig,PZ,MOD:()=>MOD,crea,aggiungi,togli,scegli,gira,raggio,siCammina,fisso,appoggio,assesta,carica,vai,metti,testa,luci,mater,tx,apriLib,premi,disegna,MANI,vista:(a,b)=>{yaw=a;pit=b},sel:()=>sel,sera:v=>{sera=v;luciNuove=true},inizio:()=>INIZIO,elenco:()=>ELENCO,tasti:()=>TASTI};
