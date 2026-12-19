// Original WebGL 3D renderer: world-space meshes, perspective, procedural materials.
const RAD=Math.PI/180;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sub=(a,b)=>a.map((x,i)=>x-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)};
const lerp=(a,b,t)=>a+(b-a)*t;
export function mul(a,b){const r=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)r[i*4+j]+=a[k*4+j]*b[i*4+k];return r}
export function view(eye,target){const z=unit(sub(eye,target)),x=unit(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
export function perspective(fov,aspect,near=1,far=1800){const f=1/Math.tan(fov*RAD/2),d=near-far;return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/d,-1,0,0,2*far*near/d,0])}
export function transform(m,p){return [0,1,2,3].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i])}
export function model(x,y,z,sx=1,sy=1,sz=1,axis=[1,0,0],angle=0){const [a,b,c]=unit(axis),C=Math.cos(angle),S=Math.sin(angle),t=1-C;
return new Float32Array([(t*a*a+C)*sx,(t*a*b+S*c)*sx,(t*a*c-S*b)*sx,0,
(t*a*b-S*c)*sy,(t*b*b+C)*sy,(t*b*c+S*a)*sy,0,(t*a*c+S*b)*sz,(t*b*c-S*a)*sz,(t*c*c+C)*sz,0,x,y,z,1])}
export function lathe(profile,n=32){const p=[],norm=[],idx=[];for(let j=0;j<profile.length;j++){const [y,r]=profile[j],a=profile[Math.max(0,j-1)],b=profile[Math.min(profile.length-1,j+1)],normal=unit([b[0]-a[0],a[1]-b[1],0]);for(let i=0;i<=n;i++){const t=i/n*2*Math.PI;p.push(r*Math.cos(t),y,r*Math.sin(t));norm.push(normal[0]*Math.cos(t),normal[1],normal[0]*Math.sin(t));if(i<n&&j<profile.length-1){const k=j*(n+1)+i;idx.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}}}return{p,norm,idx}}
function box(){const p=[],norm=[],idx=[];for(const [n,u,v] of [[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]]){const k=p.length/3;for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.push(...n.map((x,i)=>(x+u[i]*a+v[i]*b)/2));norm.push(...n)}idx.push(k,k+1,k+2,k,k+2,k+3)}return{p,norm,idx}}
function sphere(){return lathe(Array.from({length:37},(_,i)=>{const a=Math.PI*i/36;return[-Math.cos(a),Math.sin(a)]}),48)}
function disc(n=36){const p=[0,0,0],norm=[0,1,0],idx=[];for(let i=0;i<=n;i++){const t=i/n*Math.PI*2;p.push(Math.cos(t),0,Math.sin(t));norm.push(0,1,0);if(i<n)idx.push(0,i+1,i+2)}return{p,norm,idx}}
const V=`attribute vec3 aPos,aNormal;uniform mat4 uModel,uVP;varying vec3 vWorld,vLocal,vNormal;
void main(){vec4 w=uModel*vec4(aPos,1.);vWorld=w.xyz;vLocal=aPos;vNormal=normalize(mat3(uModel)*aNormal);gl_Position=uVP*w;}`;
const F=`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vWorld,vLocal,vNormal;uniform vec3 uColor,uEye;uniform float uMat,uAlpha;
float hash(float n){return fract(sin(n)*43758.5453);}
void main(){vec3 N=normalize(vNormal),V=normalize(uEye-vWorld);vec3 L=normalize(vec3(-.38,.85,-.32));vec3 L2=normalize(vec3(.5,.62,.6));
vec3 c=uColor;float rough=22.,spec=.25;float a=uAlpha;
if(uMat<.5){ // lacquered maple boards, elongated wood grain
float board=floor((vWorld.x+400.)/10.4);float f=fract((vWorld.x+400.)/10.4);float seam=1.-smoothstep(.015,.052,min(f,1.-f));float segment=fract((vWorld.z+hash(board*3.154)*82.)/82.);float end=1.-smoothstep(.003,.012,min(segment,1.-segment));
float g=sin(vWorld.x*1.73+sin(vWorld.z*.043+board)*1.2)+.45*sin(vWorld.x*5.1+vWorld.z*.014+board);
c*=.88+hash(board+7.)*.22+g*.024;c*=1.-seam*.22-end*.13;rough=38.;spec=.35;
float light=exp(-pow(abs(vWorld.x-30.)/48.,2.))*(.10+.13*pow(.5+.5*sin(vWorld.z*.022),5.));c+=vec3(1.,.78,.46)*light*.65;
}else if(uMat<1.5){ // ivory pins, red enamel collars
float y=vLocal.y;float stripe=step(30.7,y)*step(y,33.3)+step(35.5,y)*step(y,38.1);c=mix(c,vec3(.72,.035,.055),stripe);rough=52.;spec=.55;
}else if(uMat<2.5){ // marbled resin with three grip holes
vec3 p=normalize(vLocal);float swirl=sin(p.x*12.+p.z*6.+sin(p.y*11.+p.z*5.)*2.2);float vein=smoothstep(.1,.85,swirl);c=mix(vec3(.025,.09,.22),vec3(.035,.57,.8),vein*.83);c=mix(c,vec3(.47,.82,1.),pow(max(0.,swirl),12.)*.32);
float h1=dot(p,normalize(vec3(-.23,.31,-.93))),h2=dot(p,normalize(vec3(.23,.31,-.93))),h3=dot(p,normalize(vec3(0.,-.14,-.99)));float h=max(max(h1,h2),h3);float rim=smoothstep(.981,.987,h);c=mix(c,vec3(.004,.008,.018),rim);rough=88.;spec=.85*(1.-rim);
}else if(uMat<3.5){ // dark painted metal / upholstery
rough=24.;spec=.3;
}else if(uMat<4.5){gl_FragColor=vec4(c,a);return;
}else if(uMat<5.5){float d=length(vLocal.xz);gl_FragColor=vec4(0.015,0.022,.035,(1.-smoothstep(.04,1.,d))*a);return;}
float diffuse=.62+.49*max(0.,dot(N,L))+.23*max(0.,dot(N,L2));vec3 light=c*diffuse;float s=pow(max(0.,dot(N,normalize(L+V))),rough)*spec;float s2=pow(max(0.,dot(N,normalize(L2+V))),rough*.65)*spec*.45;
light+=vec3(1.,.89,.71)*s+vec3(.51,.75,1.)*s2;float fog=smoothstep(.74,1.42,length((vWorld-uEye)*.001));light=mix(light,vec3(.055,.075,.115),fog*.25);gl_FragColor=vec4(light,a);}`;
export function bowlingGuide(ball,aim,spin,power=65){let x=ball.x,z=ball.y,vz=245+power*3.25,vx=aim*vz*.23,last=z;const points=[];for(let i=0;i<900&&z<545&&Math.abs(x)<113;i++){const h=1/240;vx+=spin*28*h*clamp((z-180)/370,0,1);const drag=Math.exp(-.115*h);vx*=drag;vz*=drag;x+=vx*h;z+=vz*h;if(z-last>20){points.push([x,z]);last=z}}return points}
export class BowlingRenderer{
 constructor(canvas){this.canvas=canvas;const gl=this.gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});if(!gl)throw Error('WebGL kullanılamıyor');const shader=(type,str)=>{const s=gl.createShader(type);gl.shaderSource(s,str);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const p=this.program=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,V));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,F));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 this.loc={};for(const k of ['uModel','uVP','uColor','uEye','uMat','uAlpha'])this.loc[k]=gl.getUniformLocation(p,k);for(const k of ['aPos','aNormal'])this.loc[k]=gl.getAttribLocation(p,k);
 const mesh=g=>{const v=[],num=g.p.length/3;for(let i=0;i<num;i++)v.push(...g.p.slice(i*3,i*3+3),...g.norm.slice(i*3,i*3+3));const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.idx),gl.STATIC_DRAW);return{buf,ib,n:g.idx.length}};
 this.meshes={box:mesh(box()),sphere:mesh(sphere()),disc:mesh(disc()),pin:mesh(lathe([[0,0],[0,6.5],[1,7.7],[3,9],[8,10.3],[13,10.4],[18,9.2],[23,7.5],[28,5.4],[31,4.5],[34,4.4],[37,4.8],[40,5.9],[43,6.9],[46,6.4],[49,4.9],[50.5,2.5],[51,0]],36))};
 this.camera=[0,143,-151];this.target=[0,8,202];this.bound=null;this.vp=null;this.static=[];this.build();gl.enable(gl.DEPTH_TEST);gl.clearColor(.035,.048,.075,1);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 }
 block(x,y,z,sx,sy,sz,color,mat=3){this.static.push(['box',model(x,y,z,sx,sy,sz),color,mat])}
 build(){const B=(...args)=>this.block(...args);
 // Wide approach, lacquered lane, side gutters, dark architectural hall.
 B(0,-10,350,232,20,820,[.73,.50,.32],0);
 B(0,-10,-88,380,20,56,[.67,.46,.27],0);
 for(const side of [-1,1]){
  B(side*129,-11,358,26,14,808,[.08,.105,.145]);B(side*144,-4,358,5,12,810,[.30,.36,.44]);
  B(side*148,.9,358,3,1.5,810,[.16,.60,.82],4);
  B(side*267,-10,358,232,20,808,[.51,.38,.25],0);
  B(side*388,-9,358,9,20,810,[.09,.13,.18]);
  B(side*402,73,358,12,166,860,[.09,.13,.2]);
  B(side*393,38,358,4,4,840,[.12,.41,.61],4);
  for(let z=15;z<760;z+=125){B(side*392,83,z,5,140,9,[.14,.19,.28]);B(side*392,118,z,7,8,62,[.24,.72,.93],4)}
 }
 // Backboard and dark pinsetter opening, warm light over the deck.
 B(0,85,778,810,172,36,[.10,.14,.22]);
 B(0,85,753,286,174,18,[.14,.19,.29]);B(0,43,741,259,88,9,[.025,.035,.065]);
 B(0,92,731,280,17,38,[.20,.29,.40]);
 B(0,82,717,228,3,7,[1.,.83,.55],4);
 B(0,126,738,280,45,20,[.075,.11,.18]);
 B(0,124,725,244,2,3,[.16,.66,.96],4);
 for(const s of [-1,1]){
  B(s*270,98,750,210,126,8,[.16,.22,.30]);
  B(s*270,112,744,196,60,5,[.09,.14,.22]);
  B(s*270,84,741,178,3,3,[.25,.55,.81],4);
  B(s*267,47,746,212,55,4,[.045,.068,.108]);
  B(s*266,29,743,195,2,3,[.24,.55,.68],4);
 }

 for(const s of [-1,1]){B(s*149,81,738,8,171,22,[.17,.22,.31]);B(s*149,81,724,2,119,2,[.18,.58,.94],4)}
 // Suspended overhead lighting; rails frame the scene without obscuring the pins.
 for(let z=40;z<=690;z+=155){B(0,205,z,800,12,14,[.075,.11,.17]);B(0,197,z,174,4,10,[.78,.92,1.],4)}
 // Inlaid foul line, targeting diamonds, pin-deck markings.
 B(0,.21,105,231,.4,2.5,[.33,.19,.105],4);
 for(let i=-3;i<=3;i++){const x=i*27,z=250+Math.abs(i)*9;B(x,.23,z,4,.4,10,[.30,.18,.10],4);B(x,.24,z+6,8,.4,2,[.30,.18,.10],4);B(i*26,.23,19,4,.4,4,[.25,.15,.09],4)}
 for(let r=0;r<4;r++)for(let i=0;i<=r;i++)B((i-r/2)*26,.24,545+r*24,12,.4,12,[.51,.33,.18],4)
 }
 drawMesh(name,m,color,mat=3,alpha=1){const gl=this.gl,g=this.meshes[name];if(this.bound!==g){gl.bindBuffer(gl.ARRAY_BUFFER,g.buf);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib);gl.enableVertexAttribArray(this.loc.aPos);gl.enableVertexAttribArray(this.loc.aNormal);gl.vertexAttribPointer(this.loc.aPos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(this.loc.aNormal,3,gl.FLOAT,false,24,12);this.bound=g}gl.uniformMatrix4fv(this.loc.uModel,false,m);gl.uniform3fv(this.loc.uColor,color);gl.uniform1f(this.loc.uMat,mat);gl.uniform1f(this.loc.uAlpha,alpha);gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_SHORT,0)}
 resize(){const r=this.canvas.getBoundingClientRect(),dpr=Math.min(1.65,window.devicePixelRatio||1);const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}this.gl.viewport(0,0,w,h);return w/h}
 resetCamera(){this.camera=[0,143,-151];this.target=[0,8,202];this.vp=null}
 project(p,w=530,h=650){if(!this.vp)return{x:w/2,y:h*.76};const q=transform(this.vp,p);return{x:(q[0]/q[3]+1)*w/2,y:(1-q[1]/q[3])*h/2,depth:q[3]}}
 render(state,dt=0){const gl=this.gl,aspect=this.resize(),{ball,pins,rolling,aim,spin,power,follow}=state;
 let eye=[0,143,-151],target=[0,8,202];if(rolling&&follow){const z=clamp(ball.y-178,-151,375),t=clamp((ball.y-70)/470,0,1);eye=[clamp(ball.x*.19,-23,23),143-34*t,z];target=[0,12+19*t,Math.min(z+353,595)]}
 const f=rolling?1-Math.exp(-dt*6):1;this.camera=this.camera.map((x,i)=>lerp(x,eye[i],f));this.target=this.target.map((x,i)=>lerp(x,target[i],f));
 const fov=aspect>1.2?47:48;this.vp=mul(perspective(fov,aspect),view(this.camera,this.target));gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);gl.uniformMatrix4fv(this.loc.uVP,false,this.vp);gl.uniform3fv(this.loc.uEye,this.camera);
 for(const s of this.static)this.drawMesh(...s);
 // Render soft contact shadows first, with no depth writing.
 gl.enable(gl.BLEND);gl.depthMask(false);for(const p of pins){if(p.y>740||Math.abs(p.x)>164)continue;this.drawMesh('disc',model(p.x,.4,p.y,15+14*(p.tilt||0),1,18+17*(p.tilt||0)),[0,0,0],5,.50)}
 if(!ball.past)this.drawMesh('disc',model(ball.x,.44,ball.y,18,1,23),[0,0,0],5,.64);
 gl.depthMask(true);gl.disable(gl.BLEND);
 // Aim-line is actual world-space geometry.
 if(!rolling){for(const [x,z] of bowlingGuide(ball,aim,spin,power)){this.drawMesh('disc',model(x,.66,z,2.6,1,4.1),[.94,.93,.69],4)}}
 for(const p of pins){if(p.y>749||Math.abs(p.x)>169)continue;const tilt=(p.tilt||0)*1.49,dir=p.dir||0,ax=[Math.cos(dir),0,-Math.sin(dir)];this.drawMesh('pin',model(p.x,p.tilt?10*p.tilt:0,p.y,1,1,1,ax,tilt),[.94,.94,.91],1)}
 if(!ball.past){const a=ball.rotation||0,axis=[1,0,-(ball.vx||0)/Math.max(1,Math.abs(ball.vy||0))];this.drawMesh('sphere',model(ball.x,ball.gutter?5:14,ball.y,14,14,14,axis,a+.32),[.12,.42,.9],2)}
 }
}

// CPU 3D fallback for browsers that disable WebGL. Uses the same world
// meshes, camera, perspective and game physics rather than a different game.
function polygons(g,kind){const faces=[];if(kind==='disc'){faces.push(Array.from({length:g.p.length/3-2},(_,i)=>i+1));return faces}
 for(let i=0;i<g.idx.length;i+=6){const a=g.idx.slice(i,i+6);faces.push(kind==='box'?[a[0],a[1],a[2],a[5]]:[a[0],a[1],a[5],a[2]])}return faces}
function clipped(vertices){let out=[];for(let i=0;i<vertices.length;i++){const a=vertices[i],b=vertices[(i+1)%vertices.length],ia=a[3]>=2,ib=b[3]>=2;if(ia)out.push(a);if(ia!==ib){const t=(2-a[3])/(b[3]-a[3]);out.push(a.map((v,j)=>lerp(v,b[j],t)))}}return out}
const rgb=(c,a=1)=>'rgba('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+','+a+')';
const normalToWorld=(m,n)=>unit([m[0]*n[0]+m[4]*n[1]+m[8]*n[2],m[1]*n[0]+m[5]*n[1]+m[9]*n[2],m[2]*n[0]+m[6]*n[1]+m[10]*n[2]]);
const LIGHT=unit([-.38,.85,-.32]),LIGHT2=unit([.5,.62,.6]);
export class BowlingSoftwareRenderer{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});if(!this.ctx)throw Error('Canvas 3D kullanılamıyor');this.camera=[0,143,-151];this.target=[0,8,202];this.vp=null;this.static=[];BowlingRenderer.prototype.build.call(this);
 const pin=lathe([[0,0],[0,6.5],[2,8.5],[8,10.3],[13,10.4],[23,7.5],[28,5.4],[30.7,4.55],[33.3,4.4],[35.5,4.6],[38.1,5.1],[43,6.9],[46,6.4],[49,4.9],[51,0]],16);
 const ball=lathe(Array.from({length:21},(_,i)=>{const a=Math.PI*i/20;return[-Math.cos(a),Math.sin(a)]}),28);
 this.meshes={};for(const [kind,g] of Object.entries({box:box(),sphere:ball,disc:disc(28),pin})){this.meshes[kind]={...g,faces:polygons(g,kind)}}
 this.commands=[];this.gl={COLOR_BUFFER_BIT:1,DEPTH_BUFFER_BIT:2,BLEND:3,clear(){},useProgram(){},uniformMatrix4fv(){},uniform3fv(){},enable(){},disable(){},depthMask(){}};this.loc={};this.program={};
 }
 block(...args){BowlingRenderer.prototype.block.apply(this,args)}
 resetCamera(){BowlingRenderer.prototype.resetCamera.call(this)}
 project(...args){return BowlingRenderer.prototype.project.apply(this,args)}
 resize(){const r=this.canvas.getBoundingClientRect(),dpr=Math.min(1.15,window.devicePixelRatio||1);const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}return w/h}
 drawMesh(...c){this.commands.push(c)}
 facePath(vertices){const ctx=this.ctx,w=this.canvas.width,h=this.canvas.height,poly=clipped(vertices);if(poly.length<3)return false;ctx.beginPath();for(let i=0;i<poly.length;i++){const q=poly[i],x=(q[0]/q[3]+1)*w/2,y=(1-q[1]/q[3])*h/2;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)}ctx.closePath();return true}
 shading(m,p,n,c,mat,alpha){if(mat===4)return rgb(c,alpha);if(mat===5)return rgb([.018,.027,.04],alpha*.52);const local=p,normal=normalToWorld(m,n),W=transform(m,p),V=unit(sub(this.camera,W.slice(0,3)));let color=c.slice(),spec=.22,rough=24;
 if(mat===1){if((local[1]>=30.7&&local[1]<=33.3)||(local[1]>=35.5&&local[1]<=38.1))color=[.72,.035,.055];spec=.44;rough=38}
 if(mat===2){const q=unit(local),swirl=Math.sin(q[0]*5+q[2]*3+Math.sin(q[1]*5+q[2]*3)*1.7),k=(.5+.5*swirl)*.83;color=[lerp(.025,.035,k),lerp(.12,.50,k),lerp(.25,.72,k)];const hole=Math.max(...[[-.23,.31,-.93],[.23,.31,-.93],[0,-.14,-.99]].map(h=>dot(q,unit(h))));if(hole>.979)color=[.005,.009,.017];spec=hole>.979?0:.72;rough=58}
 const diffuse=.62+.49*Math.max(0,dot(normal,LIGHT))+.23*Math.max(0,dot(normal,LIGHT2)),shine=Math.pow(Math.max(0,dot(normal,unit(LIGHT.map((v,i)=>v+V[i])))),rough)*spec;
 return rgb(color.map((v,i)=>v*diffuse+shine*[1,.89,.71][i]),alpha)
 }
 facesFor(command,shadows=false){const [kind,m,color,mat,alpha=1]=command,g=this.meshes[kind],v=[],world=[],out=[];for(let i=0;i<g.p.length;i+=3){const q=transform(m,g.p.slice(i,i+3));world.push(q);v.push(transform(this.vp,q))}
 for(const f of g.faces){const loc=[0,0,0],norm=[0,0,0];let depth=0;for(const i of f){for(let k=0;k<3;k++){loc[k]+=g.p[i*3+k]/f.length;norm[k]+=g.norm[i*3+k]/f.length}depth+=v[i][3]/f.length}const W=transform(m,loc),N=normalToWorld(m,norm);if(kind!=='disc'&&dot(N,sub(this.camera,W.slice(0,3)))<0)continue;
 if(f.every(i=>v[i][3]<2))continue;out.push({depth,points:f.map(i=>v[i]),color:this.shading(m,loc,norm,color,mat,alpha),stroke:kind==='pin'||kind==='sphere'})}return out}
 drawFaces(faces){const c=this.ctx;faces.sort((a,b)=>b.depth-a.depth);for(const f of faces){if(!this.facePath(f.points))continue;c.fillStyle=f.color;c.fill();if(f.stroke){c.strokeStyle=f.color;c.lineWidth=.65;c.stroke()}}}
 wood(){const c=this.ctx;const line=(x1,z1,x2,z2,color,width)=>{const a=transform(this.vp,[x1,.26,z1]),b=transform(this.vp,[x2,.26,z2]);if(a[3]<2&&b[3]<2)return;let p=a,q=b;if(a[3]<2||b[3]<2){const t=(2-a[3])/(b[3]-a[3]),k=a.map((v,i)=>lerp(v,b[i],t));if(a[3]<2)p=k;else q=k}const w=this.canvas.width,h=this.canvas.height;c.beginPath();c.moveTo((p[0]/p[3]+1)*w/2,(1-p[1]/p[3])*h/2);c.lineTo((q[0]/q[3]+1)*w/2,(1-q[1]/q[3])*h/2);c.strokeStyle=color;c.lineWidth=width;c.stroke()};
 for(let i=-11;i<=11;i++){const x=i*10.4;line(x,-60,x,720,'rgba(86,47,19,.25)',.75);line(x+2,-60,x+2,720,'rgba(255,224,172,.16)',.75);for(let z=-40+(i*37%80);z<730;z+=82)line(x,z,x+10.4,z,'rgba(91,51,18,.22)',.65)}
 }
 render(state,dt=0){this.commands=[];BowlingRenderer.prototype.render.call(this,state,dt);const c=this.ctx,w=this.canvas.width,h=this.canvas.height;c.fillStyle='#0b1422';c.fillRect(0,0,w,h);const main=this.commands.slice(0,this.static.length),dynamic=this.commands.slice(this.static.length);this.drawFaces(main.flatMap(a=>this.facesFor(a)));this.wood();
 const shadows=dynamic.filter(a=>a[3]===5),guide=dynamic.filter(a=>a[3]===4),models=dynamic.filter(a=>a[3]===1||a[3]===2);for(const a of shadows){for(let i=0;i<3;i++){const m=new Float32Array(a[1]),k=1-i*.25;m[0]*=k;m[2]*=k;m[8]*=k;m[10]*=k;this.drawFaces(this.facesFor([a[0],m,a[2],a[3],a[4]*.46]))}}this.drawFaces(guide.flatMap(a=>this.facesFor(a)));this.drawFaces(models.flatMap(a=>this.facesFor(a)));}
}
