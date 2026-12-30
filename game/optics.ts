// RGB carries emitted linear light. Alpha controls how much light from the world is blocked.
export const vertex = `
varying vec2 st;
void main(){
 st=uv;
 gl_Position=vec4(position.xy,0.,1.);
}`
export const fieldVertex = `
varying vec2 st;
void main(){
 st=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
export const field = `
varying vec2 st;
uniform sampler2D atlas;
uniform sampler2D depthMap;
uniform vec2 resolution;
uniform vec2 planes;
uniform float age;
uniform float seconds;
uniform float kind;
uniform float reduced;

float sat(float x){return clamp(x,0.,1.);}
float line(float d,float w){return 1.-smoothstep(.0,w,abs(d));}
float cloud(vec2 p){return texture2D(atlas,p).r;}
float turbulence(vec2 p){
 return .58*cloud(p)+.29*cloud(p*2.13+vec2(.36,.22))+.13*cloud(p*5.31);
}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float viewDistance(float z){return planes.x*planes.y/(planes.y-z*(planes.y-planes.x));}
float polarNoise(float theta,float r,float speed){
 vec2 q=vec2(theta*.15915494+speed,r);
 return cloud(q)*.61+cloud(q*vec2(3.,2.))*.39;
}
vec3 plasma(float v){
 return mix(vec3(1.,.095,.018),vec3(1.,.54,.15),sat(v*1.3))
       +vec3(.54,.85,1.04)*smoothstep(.53,1.34,v);
}
// A thin, differentially rotating disk with a bent far side and a secondary image below the shadow.
vec4 horizon(vec2 p){
 float k=smoothstep(0.,.053,age)*(1.-smoothstep(.895,1.,age));
 vec2 q=turn(.136)*p/max(.045,k);
 float r=length(q);
 if(r>1.08)return vec4(0.);
 float shadow=.264;
 float theta=atan(q.y,q.x+.00001);
 float outside=smoothstep(shadow-.003,shadow+.007,r);
 float edge=1.-smoothstep(.74,1.,r);
 float time=seconds*.16;
 float lens=sat(1.-abs(q.x)/.65);
 float front=q.y+.036+.051*exp(-q.x*q.x*12.);
 float diskR=length(vec2(q.x,front*4.7));
 float phi=atan(front*4.7,q.x+.00001);
 float spin=time/(.13+diskR*diskR);
 float dust=polarNoise(phi,diskR*1.2,spin);
 float lanes=polarNoise(phi,diskR*3.4,spin*.7);
 float disk=smoothstep(.16,.33,diskR)*(1.-smoothstep(.46,.98,diskR));
 float frontMask=1.-smoothstep(-.045,.028,front);
 float broad=disk*(.18+1.65*pow(dust,2.))*(.42+lanes);
 float wisps=pow(max(0.,sin(diskR*155.+7.*dust+lanes*4.)),4.)*dust;
 float band=(broad+wisps*disk*.62)*mix(outside,1.,frontMask);
 // Strongly lensed light takes the long path around the upper and lower rim.
 float arcR=length(vec2(q.x,q.y*(q.y>0.?.87:1.08)));
 float width=.058+.048*lens;
 float path=(arcR-.315)/width;
 float silk=polarNoise(theta,arcR*4.7,time*2.2);
 float veins=.55+.45*cos(arcR*224.+silk*8.+theta*2.);
 float arcs=exp(-abs(path)*1.62)*(.21+silk*.78+veins*.58);
 arcs*=outside*(q.y>0.?1.:.61)*(.32+.68*lens);
 float beam=exp(-abs(front)*115.)*edge*(.26+dust);
 float rim=line(r-shadow,.011)*1.7+line(r-.282,.005)*.5;
 float heat=(band*1.03+arcs*.92+beam*.82+rim)*clamp(1.12-q.x*.93,.45,1.8);
 float corona=exp(-abs(r-shadow)*9.)*outside;
 float haze=polarNoise(theta,r*.9,time*.5)*.62;
 vec3 col=plasma(heat)*heat+vec3(.32,.055,.022)*corona+vec3(.14,.055,.27)*haze*haze*outside;
 col+=vec3(.38,.12,.02)*exp(-abs(front)*26.)*edge;
 col*=max(outside,1.-smoothstep(.0,.072,front));
 float occult=max(1.-outside,edge*(.38+corona*.35));
 return vec4(col*edge,occult)*k;
}
vec4 detonate(vec2 p){
 float t=age;
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 float fade=1.-smoothstep(.48,1.,t);
 float motion=1.-pow(1.-t,3.);
 float limit=.05+motion*.85;
 float n=turbulence(p*1.6+vec2(.0,-t*.47));
 float v=polarNoise(a,r*.63-t*.54,t*.11);
 float tongues=polarNoise(a,1.55*r-t*.94,.017);
 float warped=r+(n-.5)*.51+(v-.5)*.32+(tongues-.5)*.29;
 float energy=sat(1.-warped/max(limit,.04));
 float ash=smoothstep(.04,.28,energy)*(1.-smoothstep(.22,.49,energy));
 float rolling=cloud(p*3.4+vec2(n,v)*.55-vec2(.0,t));
 float fire=smoothstep(.07,.48,energy+.47*(rolling-.54))*(1.-smoothstep(.14,.84,t));
 float bore=smoothstep(.09,.55,t)*(1.-smoothstep(.03,.58,r));
 fire*=1.-bore;
 float cells=texture2D(atlas,p*.87+vec2(n*.12,t*.14)).g;
 float cracks=cells*fire*(1.-t);
 float ring=line(r-.95*motion,.014+.073*(1.-motion));
 float rays=pow(sat(1.75*polarNoise(a,0.,0.)-.42),6.)*energy;
 float ray=exp(-abs(p.y)*64.)*exp(-abs(p.x)*2.)*(1.-smoothstep(.05,.4,t));
 float hot=fire*(.19+1.1*pow(rolling,2.)+cracks*.46+.73*pow(tongues,2.))+rays*.84+ray*1.12;
 hot+=pow(energy,6.)*(1.-smoothstep(.04,.28,t));
 vec3 col=plasma(hot)*hot+ring*vec3(1.9,.48,.079);
 col+=ash*vec3(.55,.085,.014)*(.28+v);
 return vec4(col*fade,(ash*.52+fire*.42)*fade);
}
// Thin angular ejecta outrun the broken, slower corona.
vec4 stellar(vec2 p){
 float r=length(p), a=atan(p.y,p.x+.00001);
 float t=sat((age-.11)/.89);
 float radius=.068+.81*(1.-pow(1.-t,2.5));
 float teeth=abs(fract(a*3.1831+.24*sin(7.*a))-.5);
 float d=r-radius*(.94+.12*teeth+.045*sin(13.*a)+.028*sin(27.*a));
 float shell=line(d,.023)+.48*line(d,.093);
 float grain=polarNoise(a,r*2.,age*.16);
 float flare=exp(-r*8.)*(1.-smoothstep(.13,.38,age));
 float rays=pow(max(0.,cos(a*19.+sin(a*7.)*3.)),12.);
 float burst=smoothstep(.09,.135,age)*(1.-smoothstep(.15,.41,age));
 vec3 col=vec3(1.,.32,.035)*shell*(.42+grain)*smoothstep(.09,.2,age);
 col+=vec3(1.,.74,.27)*(flare+burst*(rays+.12)*line(r,.84)*2.);
 col+=vec3(1.,.96,.78)*line(r,.14)*burst*2.;
 float fade=1.-smoothstep(.53,1.,age);
 return vec4(col,.24*shell)*fade;
}

// Red pinlight under the 3D cage. The final spark stays local to the target.
vec4 extinction(vec2 p){
 float r=length(p);
 float flash=line(age-.37,.12)+line(age-.77,.09);
 float crossLight=line(p.x,.014)*line(p.y,.44)+line(p.y,.014)*line(p.x,.44);
 float glow=exp(-r*9.)*(.4+flash*2.);
 vec3 col=vec3(1.,.026,.045)*glow+vec3(1.,.76,.65)*flash*(crossLight+line(r,.098));
 return vec4(col,.6*line(r,.54))*(1.-smoothstep(.74,.96,age));
}

// Two semicircular lobes meet at the centre. Their eyes carry the opposite tint.
vec4 equilibrium(vec2 p){
 float open=smoothstep(0.,.43,age);
 float end=smoothstep(.64,.95,age);
 vec2 q=turn((.46-age)*2.8)*p/(.46+.36*open+.08*end);
 float r=length(q), a=atan(q.y,q.x+.00001);
 float upper=length(q-vec2(0.,.5)), lower=length(q+vec2(0.,.5));
 float seam=q.y>0.? .5-upper : lower-.5;
 // Select the exterior half by x, retaining the curved internal S boundary.
 float side=q.y>0.?max(q.x,seam):min(q.x,seam);
 float ends=min(r,length(vec2(q.x,abs(q.y)-1.)));
 float edge=min(q.x<0.?abs(upper-.5):ends,q.x>0.?abs(lower-.5):ends);
 vec3 gold=vec3(1.,.41,.045), jade=vec3(.045,.85,.79);
 vec3 tint=mix(gold,jade,smoothstep(-.01,.01,side));
 float inside=1.-smoothstep(.99,1.,r);
 float eye=min(upper,lower);
 float fill=smoothstep(.22,.44,age)*(1.-end)*inside;
 float ribbon=exp(-abs(edge)*14.)+exp(-abs(r-1.)*18.);
 float grain=turbulence(q*1.7+vec2(ribbon*.32,age*.32));
 float threads=pow(.5+.5*cos(edge*89.+grain*6.+age*12.),5.);
 float reveal=smoothstep(0.,.17,age)*(1.-end);
 vec3 col=tint*(.11+.18*grain)*fill;
 col+=tint*ribbon*(.31+.38*threads)*reveal;
 col+=mix(tint,vec3(1.),.54)*(line(edge,.017)+line(r-1.,.012))*reveal;
 vec3 iris=q.y>0.?gold:jade;
 col+=(iris*line(eye,.125)*1.7+vec3(.9)*line(eye-.096,.014))*fill;
 float arcs=line(r-1.065,.009)*smoothstep(-.4,.6,sin(6.*a-age*15.));
 col+=tint*arcs*smoothstep(0.,.23,age)*(1.-smoothstep(.83,1.,age));
 return vec4(col,.32*fill+.14*ribbon*reveal);
}
void main(){
 vec2 p=st*2.-1.;
 float r=length(p);
 if(r>=1.)discard;
 vec4 f;
 if(kind<.5) f=horizon(p);
 else if(kind<1.5) f=stellar(p);
 else if(kind<2.5) f=equilibrium(p);
 else if(kind<3.5) f=extinction(p);
 else f=detonate(p);
 float z=texture2D(depthMap,gl_FragCoord.xy/resolution).x;
 float above=viewDistance(gl_FragCoord.z)-viewDistance(z);
 float visibility=1.-smoothstep(5.,33.,above);
 float mask=(1.-smoothstep(.86,1.,r))*visibility;
 gl_FragColor=vec4(f.rgb*mask*(1.-.3*reduced),sat(f.a)*mask);
}`
export const blur = `
varying vec2 st;
uniform sampler2D inputMap;
uniform vec2 stepUV;
void main(){
 vec3 c=texture2D(inputMap,st).rgb*.227;
 c+=(texture2D(inputMap,st+stepUV*1.385).rgb+texture2D(inputMap,st-stepUV*1.385).rgb)*.316;
 c+=(texture2D(inputMap,st+stepUV*3.23).rgb+texture2D(inputMap,st-stepUV*3.23).rgb)*.0705;
 gl_FragColor=vec4(c,1.);
}`
export const finish = `
varying vec2 st;
uniform sampler2D worldMap;
uniform sampler2D effects;
uniform sampler2D bloom;
uniform vec4 lens;
uniform float mono;
uniform float reduced;
void main(){
 vec2 delta=(st-lens.xy)/max(lens.zw,vec2(.0001));
 float r=length(delta);
 vec4 fx=texture2D(effects,st);
 float distortion=.076*exp(-abs(r-.45)*6.)*(1.-smoothstep(.66,1.,r));
 vec2 shift=delta*lens.zw*distortion*min(1.,fx.a*4.)*(1.-reduced);
 vec3 scene=texture2D(worldMap,st-shift).rgb;
 vec3 glow=texture2D(bloom,st).rgb;
 vec3 emission=fx.rgb+glow*(.39*(1.-fx.a*.76));
 vec3 mapped=1.-exp(-emission*vec3(1.14,1.,.94));
 vec3 color=scene*(1.-fx.a)*(1.-mapped)+mapped;
 float Y=dot(color,vec3(.2126,.7152,.0722));
 float punch=smoothstep(.056,.58,Y);
 color=mix(color,vec3(.012+.92*punch),mono);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}`
