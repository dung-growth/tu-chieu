/* Tứ Chiếu: bầu trời thật lúc sinh, vẽ sau đồng cỏ (dùng chung Mèo, gió với dong-co.js).
   Ba lớp: trời (WebGL, vẽ lại khi cần) · sao và hành tinh (2D) · đồng cỏ (WebGL, ảnh trong suốt co-dem / co-chang / co-ngay, gió lay).
   Trời tính từ ngày, giờ, nơi sinh: màu theo độ cao Mặt Trời, Ngân Hà, Mặt Trăng đúng pha, hành tinh, sao sáng (sky-data.js).
   Sao li ti là rải thêm cho dày, không phải từng ngôi thật. Trăng vẽ to hơn ngoài đời. */
window.TROISINH=(st,o)=>{
const DIR='assets/dong-co/',D=Math.PI/180,{sun,up,lat,lst}=o,sa=sun.altitude;
const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),mixv=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const V=(al,az)=>[Math.cos(al*D)*Math.sin(az*D),Math.cos(al*D)*Math.cos(az*D),Math.sin(al*D)],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nor=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)};
/* màu trời theo độ cao Mặt Trời, ở các độ cao -5, 0, 6, 16, 34, 90 */
const PAL=[[-16,['#2A3C72','#46619F','#25396F','#111C49','#080F30','#050820']],[-5,['#F79C66','#F79A62','#E27D6C','#A0608C','#464384','#1A2152']],[1,['#FFC98C','#FFC486','#F2A988','#BC93A6','#6C7DBA','#33508F']],[8,['#FFEBC6','#FFE7BE','#F3DDC0','#BFCBDA','#80AEDA','#3C74B8']],[26,['#DCEBF2','#D8E9F2','#BCDAEE','#8FC0E8','#5E9AD8','#2861AC']]].map(([a,c])=>[a,c.map(hex)]);
let pal=PAL[0][1];for(let i=1;i<PAL.length;i++)if(sa>PAL[i-1][0])pal=PAL[i-1][1].map((c,k)=>mixv(c,PAL[i][1][k],Math.min(1,(sa-PAL[i-1][0])/(PAL[i][0]-PAL[i-1][0]))));
const moon=o.moon,mUp=moon&&moon.alt>-1,ph=moon?moon.phase:0,dem=ss(-5,-13,sa),ngay=ss(2,14,sa),chang=Math.max(0,1-dem-ngay);
const mlight=mUp?ss(-1,14,moon.alt)*ss(.04,.5,ph):0,starA=ss(-3.5,-13,sa)*(1-.30*mlight),mw=ss(-10,-16,sa)*(1-.42*mlight),tw=ss(-15,-6,sa)*ss(9,0,sa);
/* tâm và cực Ngân Hà trong hệ chân trời */
const eq=(ra,de)=>V(...SKYV.altaz(ra,de,lat,lst)),gc=eq(266.405,-28.936),gp=eq(192.859,27.128),ge=nor(cross(gp,gc)),gcAlt=Math.asin(gc[2])/D,gcAz=(Math.atan2(gc[0],gc[1])/D+360)%360;
/* chọn hướng nhìn: chỗ trời đáng xem nhất ở tầm mắt */
const da=(a,b)=>((a-b+540)%360)-180,PW={Venus:3,Jupiter:2.4,Mars:1.3,Saturn:1.2,Mercury:.6};
const items=up.filter(x=>x.b!=='Moon').map(x=>({al:x.alt,az:x.az,w:(PW[x.b]||0)*starA}));
if(mUp&&ph>.02)items.push({al:moon.alt,az:moon.az,w:5.5*Math.max(.35,ss(8,-6,sa))*ss(.01,.12,ph)});
if(sa<9&&sa>-13)items.push({al:Math.max(6,sa),az:sun.azimuth,w:7*tw});else if(sa>=9)items.push({al:sa,az:sun.azimuth,w:2});
for(const[l,w]of[[0,4.4],[18,2.6],[-18,2.6],[40,1.5],[-40,1.2],[75,1],[133,.6],[180,.5]]){const v=[0,1,2].map(i=>Math.cos(l*D)*gc[i]+Math.sin(l*D)*ge[i]);items.push({al:Math.asin(v[2])/D,az:(Math.atan2(v[0],v[1])/D+360)%360,w:w*mw})}
let HEAD=mUp?moon.az:sun.azimuth;
/* ngước lên: hướng về vật sáng nhất nằm ngoài khung */
let hi=up.filter(x=>x.alt>34&&(x.b==='Moon'?ph>.03:starA>.4)).sort((a,b)=>(b.b==='Moon'?9:PW[b.b]||0)-(a.b==='Moon'?9:PW[a.b]||0))[0]||(mw>.3&&gcAlt>34?{alt:gcAlt,az:gcAz}:null);
/* lớp */
const mk=(c)=>{const e=document.createElement('canvas');e.className=c;e.setAttribute('aria-hidden','true');return e},cs=mk('ts-troi'),cq=mk('ts-sao'),cf=mk('ts-co');st.prepend(cs,cq,cf);
let look=0,want=0,dirty=true,G={},lines=false,hits=[],tw40=[];
function geo(){const W=st.clientWidth,H=st.clientHeight,t=false,r=t?720/1558:16/9,w=Math.max(W,H*r),h=w/r,F=t?29/36*h:23/36*w,p0=t?15.85:14.57,x0=(W-w)*.72,p1=hi?Math.min(76,Math.max(p0+16,hi.alt-5)):p0+30,th=p0+(p1-p0)*look,az=HEAD+(hi?da(hi.az,HEAD):0)*look;
 G={W,H,t,w,h,F,x0,cx:x0+w/2,cy:H-h/2,th,az,s:Math.sin(th*D),c:Math.cos(th*D),dy:F*(Math.tan(th*D)-Math.tan(p0*D))};return G}
function P(al,az){const a=(az-G.az)*D,ca=Math.cos(al*D),x=ca*Math.sin(a),f=ca*Math.cos(a),z=Math.sin(al*D),d=f*G.c+z*G.s;if(d<.12)return null;return[G.cx+G.F*x/d,G.cy-G.F*(z*G.c-f*G.s)/d]}
function chon(){const W=st.clientWidth,H=st.clientHeight,tr=W>=900,h0=hi,l0=look;hi=null;look=0;let best=-1,H0=HEAD;for(let h=0;h<360;h+=3){HEAD=h;geo();let s=0;for(const i of items){const p=P(i.al,i.az);if(!p)continue;const x=p[0]/W,y=p[1]/H;if(x<0||x>1||y<0||i.al<3)continue;if(o.tranh&&!tr&&x<o.tranh[0]&&y<o.tranh[1]){s-=i.w;continue}s+=i.w*ss(.0,.14,x)*ss(1,.84,x)*ss(.02,.12,y)*ss(3,9,i.al)*(1-.45*Math.abs(x-(tr?.64:.5))*2)*(tr&&x<.5&&y<.62?.22:1)}if(s>best+.01){best=s;H0=h}}HEAD=H0;hi=h0;look=l0}
/* ---------- WebGL ---------- */
const VS='attribute vec2 a;varying vec2 q;void main(){q=a*.5+.5;q.y=1.-q.y;gl_Position=vec4(a,0.,1.);}';
function prog(cv,fs,opt){const gl=cv.getContext('webgl',Object.assign({antialias:false,powerPreference:'low-power'},opt));if(!gl)throw'khong co webgl';const sh=(y,s)=>{const x=gl.createShader(y);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(x);return x},p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw gl.getProgramInfoLog(p);gl.useProgram(p);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);const c={};return{gl,u:n=>c[n]!==undefined?c[n]:(c[n]=gl.getUniformLocation(p,n))}}
async function tex(g,unit,src,rep,fmt){const im=new Image();im.src=DIR+src;await im.decode();const gl=g.gl,x=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,x);const f=fmt||gl.RGB;gl.texImage2D(gl.TEXTURE_2D,0,f,f,gl.UNSIGNED_BYTE,im);const w=rep?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,w);if(rep)gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,rep?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)}
const FSKY=`precision highp float;varying vec2 q;uniform sampler2D T,T2;uniform vec2 res,ctr,sc;uniform float F,head,mw,sa,tw,ngay,dem,ph,mr;uniform vec3 c0,c1,c2,c3,c4,c5,sv,gc,gp,ge,mv,m1,m2;uniform vec2 mk;
float S(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float n1(vec2 p){return texture2D(T,p,-1.).r;}float n2(vec2 p){return texture2D(T2,p,-1.).r;}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 p=(q*res-ctr)/F;vec3 r=normalize(vec3(p.x,-p.y,1.));vec3 l=vec3(r.x,r.z*sc.y-r.y*sc.x,r.y*sc.y+r.z*sc.x);float ch=cos(head),sh=sin(head);vec3 d=vec3(l.x*ch+l.y*sh,-l.x*sh+l.y*ch,l.z);
 float al=degrees(asin(clamp(d.z,-1.,1.)));
 vec3 C=al<0.?mix(c0,c1,S(-5.,0.,al)):al<6.?mix(c1,c2,al/6.):al<16.?mix(c2,c3,(al-6.)/10.):al<34.?mix(c3,c4,(al-16.)/18.):mix(c4,c5,min(1.,(al-34.)/56.));
 float cs=clamp(dot(d,sv),-1.,1.),an=degrees(acos(cs));float daz=degrees(acos(clamp(dot(normalize(d.xy+1e-5),normalize(sv.xy+1e-5)),-1.,1.)));
 if(tw>.01){float g=exp(-max(al,0.)/7.)*exp(-daz*daz/1764.);C=mix(C,vec3(1.,.815,.54),.72*g*tw);float fr=S(50.,150.,daz)*tw;C=mix(C,C*.45+vec3(.078,.09,.168),.62*fr);}
 if(mw>.01){float b=degrees(asin(clamp(dot(d,gp),-1.,1.))),lo=degrees(atan(dot(d,ge),dot(d,gc)));float w=n2(vec2(lo,b)/60.)-.5,a3=n1(vec2(lo,b)/16.),a4=n2(vec2(lo,b)/7.),a2=n2(vec2(lo/42.+.15*w,b/20.));float core=exp(-lo*lo/900.),bb=b+3.5*w;
  float band=exp(-pow(abs(bb)/(5.2+4.2*core),1.7))*(.34+.66*core),tx=.5+.5*S(.25,.75,.55*a3+.45*a4),rf=exp(-pow((bb-.8)/(1.2+1.5*a2),2.))*S(.25,.55,a2)*S(75.,15.,abs(lo-8.));
  float m=(band*tx*(1.-.6*rf)+.1*exp(-bb*bb/256.))*S(1.,15.,al)*1.3*mw;C+=m*(vec3(.56,.627,.902)*.33+core*exp(-bb*bb/49.)*vec3(1.,.753,.557)*.36);}
 float mo=degrees(acos(clamp(dot(d,mv),-1.,1.)));
 if(mk.x>.5){C+=(exp(-mo/3.5)*.16+exp(-mo/14.)*.1)*(.35+.65*ph)*vec3(.788,.839,1.)*dem;}
 if(sa>-1.5){float g=exp(-an/13.)*(.25+.55*S(30.,4.,sa));C=mix(C,vec3(1.,.906,.69),g);C+=exp(-an*an/1.2)*1.3+exp(-an/4.)*.16;}
 float cw=max(tw*.85,ngay*.92);if(cw>.02&&al>.5){float z=max(d.z,0.)+.10;vec2 P=d.xy/z*.16;vec2 w=vec2(n2(P*.7)-.5);float a=n1(P+.05*w+vec2(.11,.3)),a1=n1(P+.05*w+vec2(.11,.3)+sv.xy*.02);float th=mix(.47,.5,ngay);
  float den=S(th,th+.24,a)*S(1.5,9.,al)*cw,li=clamp(.55+(a-a1)*5.-.35*S(th+.1,th+.4,a),0.,1.);float lt=clamp(li*.6+.65*exp(-daz*daz/3600.)*exp(-max(al-4.,0.)/28.),0.,1.);li=mix(lt,li,ngay);
  vec3 hi=mix(vec3(1.,.65,.46),vec3(1.),ngay),lw=mix(vec3(.38,.28,.48),vec3(.67,.75,.85),ngay);C=mix(C,mix(lw,hi,li),den);}
 if(mk.x>.5&&dot(d,mv)>0.){vec2 m=vec2(dot(d,m1),dot(d,m2))/mr;float rr=length(m),z=sqrt(max(0.,1.-rr*rr));float lit=m.x*sqrt(max(0.,1.-mk.y*mk.y))-z*mk.y,lt=S(-.04,.2,lit);float alb=1.04-.36*S(.42,.62,n1(m*.16+vec2(.3,.6)))-.1*(n2(m*.4)-.5);float e=1.5/(mr*F),k=1.-S(1.-e,1.+e,rr);
  vec3 dk=C+vec3(.135,.155,.2)*(.8+.2*alb)*dem,br=mix(vec3(1.,.973,.91)*1.08*(.62+.38*alb),C+vec3(.42,.42,.40)*(.7+.3*alb),1.-dem);C=mix(C,mix(dk,br,lt),k);C+=(exp(-max(rr-1.,0.)/.9)*.2+exp(-max(rr-1.,0.)/4.)*.13)*(1.-k)*S(0.,.3,ph)*vec3(.84,.886,1.)*dem;}
 C+=(hs(gl_FragCoord.xy)-.5)*.014;gl_FragColor=vec4(C,1.);}`;
const FCO=`precision highp float;varying vec2 q;uniform sampler2D A,B,M;uniform vec4 cv;uniform float t,asp,hz,k,dy,br;
void main(){vec2 u=cv.xy+q*cv.zw;u.y-=dy;if(u.y<0.){gl_FragColor=vec4(0.);return;}float g=texture2D(M,vec2(clamp(u.x,.002,.998)*.5,u.y)).g;float dz=clamp((u.y-hz)/(1.-hz),0.,1.),sc=1./(.10+dz*.9);vec2 f=vec2((u.x-.5)*sc,sc);float ph=f.x*2.6+f.y*.9;
float gu=.5+.5*sin(ph-t*1.15+sin(f.y*1.7+t*.21)*1.1);gu=gu*gu*(.65+.35*sin(ph*.37-t*.41));float fl=sin(t*3.1+u.x*61.+u.y*23.)*.5+sin(t*4.7+u.x*83.-u.y*31.)*.3+sin(t*2.2+u.x*29.+u.y*57.)*.5;
float a=g*(.0011+.0052*dz)/asp*1.6;vec2 p=u-vec2((gu*1.5+fl*(.22+.34*gu)),(gu*.45+fl*.12))*a;vec4 c=mix(texture2D(A,p),texture2D(B,p),k);c.rgb*=br*(1.+(gu-.22)*g*.42);gl_FragColor=vec4(c.rgb*c.a,c.a);}`;
let gs=null,gf=null,okS=false,okF=0;
/* chọn hai bản cỏ để hòa */
const pl=dem>.98?['dem','dem',0]:ngay>.98?['ngay','ngay',0]:sa<-1?['dem','chang',ss(-13,-5,sa)]:['chang','ngay',ss(2,14,sa)];
try{gs=prog(cs,FSKY,{alpha:false});Promise.all([tex(gs,0,'nhieu-1.webp',true),tex(gs,1,'nhieu-2.webp',true)]).then(()=>{okS=dirty=true}).catch(()=>{});gf=prog(cf,FCO,{alpha:true,premultipliedAlpha:true})}catch(e){console.warn('troi-sinh',e);gs=gf=null;const cc=i=>`rgb(${pal[i].map(x=>x*255|0)})`;st.style.background=`linear-gradient(${cc(4)},${cc(3)} 45%,${cc(1)} 80%)`}
let side=null;function loadCo(){if(side==='ngang')return;side='ngang';okF=0;const s='ngang',me=side;if(!gf){cf.style.background=`url(${DIR}co-${pl[2]>.5?pl[1]:pl[0]}-${s}.webp) 72% 100%/cover no-repeat`;return}const gl=gf.gl;Promise.all([tex(gf,0,`co-${pl[0]}-${s}.webp`,false,gl.RGBA),tex(gf,1,`co-${pl[1]}-${s}.webp`,false,gl.RGBA),tex(gf,2,`gio-${s}.png`)]).then(()=>{if(side===me)okF=1}).catch(()=>{})}
function size(c,m){const d=Math.min(m,devicePixelRatio||1,1900/Math.max(G.W,G.H)),a=G.W*d|0,b=G.H*d|0;if(c.width!==a||c.height!==b){c.width=a;c.height=b;return true}}
function sky(){if(!gs||!okS)return;size(cs,1.5);const gl=gs.gl,u=gs.u,k=cs.width/G.W;gl.viewport(0,0,cs.width,cs.height);gl.uniform1i(u('T'),0);gl.uniform1i(u('T2'),1);gl.uniform2f(u('res'),G.W,G.H);gl.uniform2f(u('ctr'),G.cx,G.cy);gl.uniform2f(u('sc'),G.s,G.c);gl.uniform1f(u('F'),G.F);gl.uniform1f(u('head'),G.az*D);
 for(const[n,v]of Object.entries({mw,sa,tw,ngay,dem,ph,mr:2.1*D}))gl.uniform1f(u(n),v);pal.forEach((c,i)=>gl.uniform3fv(u('c'+i),c));const sv=V(sa,sun.azimuth),mv=mUp?V(moon.alt,moon.az):[0,0,-1],ca=dot(sv,mv),m1=nor(sv.map((x,i)=>x-mv[i]*ca)),m2=cross(mv,m1);for(const[n,v]of Object.entries({sv,gc,gp,ge,mv,m1,m2}))gl.uniform3fv(u(n),v);gl.uniform2f(u('mk'),mUp&&ph>.012?1:0,ca);gl.drawArrays(gl.TRIANGLES,0,3)}
/* ---------- sao ---------- */
let sd=20261216;const rnd=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296},gau=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.2832*rnd());
const small=[];if(starA>.02)for(let i=0;i<7600;i++){const un=rnd()<.34,l=(un?rnd()*360:rnd()<.5?gau()*34:rnd()*360)*D,b=(un?Math.asin(2*rnd()-1)/D:gau()*6)*D,cb=Math.cos(b),v=[0,1,2].map(k=>cb*Math.cos(l)*gc[k]+cb*Math.sin(l)*ge[k]+Math.sin(b)*gp[k]);if(v[2]>.03)small.push([Math.asin(v[2])/D,Math.atan2(v[0],v[1])/D,.12+.5*rnd()**3,rnd()])}
const big=starA>.02?SKY.stars.map(([ra,de,m])=>[...SKYV.altaz(ra,de,lat,lst),m]).filter(s=>s[0]>1):[],lns=starA>.02?SKY.west.map(l=>l.map(([ra,de])=>SKYV.altaz(ra,de,lat,lst))):[];
const PC={Venus:['255,255,255',3.4],Jupiter:['255,233,196',3.1],Saturn:['245,215,154',2.3],Mars:['255,154,102',2.3],Mercury:['222,214,204',1.9]},NM=o.names;
function stars(){const d=Math.min(2,devicePixelRatio||1),a=G.W*d|0,b=G.H*d|0;if(cq.width!==a||cq.height!==b){cq.width=a;cq.height=b}const x=cq.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,G.W,G.H);hits=[];tw40=[];const inb=q=>q&&q[0]>-30&&q[0]<G.W+30&&q[1]>-30&&q[1]<G.H+30,u=Math.max(.8,Math.min(1.25,G.F/900)),ml=(al,az)=>mUp&&Math.hypot(da(az,moon.az)*Math.cos(al*D),al-moon.alt)<2.6;
 if(starA>.02){for(const s of small){const q=P(s[0],s[1]);if(!inb(q)||ml(s[0],s[1]))continue;x.fillStyle=`rgba(${s[3]<.5?'214,224,255':'255,244,228'},${(s[2]*starA*Math.min(1,s[0]/12)).toFixed(3)})`;const r=(.7+.5*s[3])*u;x.fillRect(q[0],q[1],r,r)}
 if(lines){x.strokeStyle=`rgba(205,218,255,${.34*starA})`;x.lineWidth=1;x.beginPath();for(const l of lns){let pen=false;for(const p of l){const q=p[0]>-2&&P(p[0],p[1]);if(!q){pen=false;continue}pen?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]);pen=true}}x.stroke()}
 for(const s of big){const q=P(s[0],s[1]);if(!inb(q)||ml(s[0],s[1]))continue;const al=Math.min(1,10**(-.4*(s[2]-2.4))*.8+.22)*starA*Math.min(1,s[0]/9),r=Math.max(.55,2-.33*s[2])*u;if(s[2]<1.8){const g=x.createRadialGradient(q[0],q[1],0,q[0],q[1],r*6);g.addColorStop(0,`rgba(255,255,255,${.42*al})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(q[0]-r*6,q[1]-r*6,r*12,r*12)}x.fillStyle=`rgba(255,252,244,${al.toFixed(3)})`;x.beginPath();x.arc(q[0],q[1],r,0,7);x.fill();if(s[2]<2.3&&s[0]>7)tw40.push(q)}}
 x.font='600 13px Inter,system-ui,sans-serif';x.lineJoin='round';const lab=(t,a,b,c)=>{const w=x.measureText(t).width;if(c?(a-w/2<6||a+w/2>G.W-6):a+w>G.W-8)a=c?Math.min(G.W-8-w/2,Math.max(8+w/2,a)):a-w-24;x.textAlign=c?'center':'left';x.lineWidth=3;x.strokeStyle=ngay>.5?'rgba(20,50,110,.55)':'rgba(6,10,36,.7)';x.strokeText(t,a,b);x.fillStyle='#FFF6E4';x.fillText(t,a,b)};
 for(const p of up){if(p.alt<1.5)continue;const q=P(p.alt,p.az);if(!inb(q))continue;if(p.b==='Moon'){if(ph<.012)continue;const r=2.1*D*G.F;hits.push({b:p.b,x:q[0],y:q[1],r:r+8});lab(NM.Moon,q[0],q[1]+r+20,true);continue}if(starA<.12)continue;const c=PC[p.b];if(!c)continue;const r=c[1]*u;for(const[R,A]of[[r*11,.12],[r*4,.34]]){const g=x.createRadialGradient(q[0],q[1],0,q[0],q[1],R);g.addColorStop(0,`rgba(${c[0]},${A*Math.max(.5,starA)})`);g.addColorStop(1,`rgba(${c[0]},0)`);x.fillStyle=g;x.fillRect(q[0]-R,q[1]-R,R*2,R*2)}x.fillStyle=`rgb(${c[0]})`;x.beginPath();x.arc(q[0],q[1],r,0,7);x.fill();hits.push({b:p.b,x:q[0],y:q[1],r:26});lab(NM[p.b],q[0]+12,q[1]+4)}}
/* ---------- nối với CANH ---------- */
let lt=0,key='';
const nen={el:cf,wind(t){const dt=Math.min(100,t-lt);lt=t;if(look!==want){const s=dt/1500;look=want>look?Math.min(want,look+s):Math.max(want,look-s);dirty=true}const L=look;look=ss(0,1,L);geo();look=L;const k=G.W+'x'+G.H+(devicePixelRatio||1);if(k!==key){key=k;dirty=true;loadCo()}
  if(dirty){dirty=false;sky();stars();o.onMove&&o.onMove(hits)}
  if(gf&&okF){size(cf,1.5);const gl=gf.gl,u=gf.u;gl.viewport(0,0,cf.width,cf.height);gl.uniform1i(u('A'),0);gl.uniform1i(u('B'),1);gl.uniform1i(u('M'),2);gl.uniform4f(u('cv'),-G.x0/G.w,1-G.H/G.h,G.W/G.w,G.H/G.h);gl.uniform1f(u('t'),t/1000%3600);gl.uniform1f(u('asp'),G.w/G.h);gl.uniform1f(u('hz'),G.t?.735:.775);gl.uniform1f(u('k'),pl[2]);gl.uniform1f(u('dy'),G.dy/G.h);gl.uniform1f(u('br'),1-.36*dem*(1-mlight));gl.drawArrays(gl.TRIANGLES,0,3)}else if(!gf)cf.style.transform=`translateY(${G.dy}px)`},
 dy:()=>G.dy||0,night:()=>Math.max(dem,.6*chang),tint:()=>ngay>.5?'rgba(150,165,255,.20)':chang>.4?'rgba(255,150,100,.10)':mlight<.3?'rgba(5,8,30,.20)':null,
 over(cx,t){if(starA>.3)tw40.forEach((q,i)=>{const b=starA*(.2+.3*Math.sin(t/700+i*2.3));if(b<=0||q[1]>G.H*.74+G.dy)return;const g=cx.createRadialGradient(q[0],q[1],0,q[0],q[1],9);g.addColorStop(0,`rgba(225,232,255,${b})`);g.addColorStop(1,'rgba(200,214,255,0)');cx.fillStyle=g;cx.fillRect(q[0]-9,q[1]-9,18,18)})},
 onTap(x,y){const h=hits.find(p=>Math.hypot(p.x-x,p.y-y)<p.r&&p.y<G.H*.78+G.dy);const r=o.onPlanet(h||null);return !!h&&r!==false}};
chon();geo();look=.92;want=0;
const C=CANH(st,{nen,back:true});
return{up(v){want=v?1:0;o.onPlanet(null)},lines(v){lines=v;dirty=true},get day(){return ngay>.5||sa>3},night:starA>.3,high:hi,stop(){C.stop();for(const g of[gs,gf])if(g){const e=g.gl.getExtension('WEBGL_lose_context');e&&e.loseContext()}}};
};
