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
// A star collapses, ejects a pair of jets and sheds a turbulent shell.
vec4 stellar(vec2 p){
 float t=age;
 float r=length(p);
 float a=atan(p.y,p.x+.00001);
 float shock=1.-pow(1.-sat((t-.085)*1.44),3.);
 float ignition=smoothstep(.06,.18,t);
 float fade=1.-smoothstep(.52,1.,t);
 float radius=.184-.12*smoothstep(0.,.098,t)+shock*.49;
 vec2 axis=turn(.39)*p;
 float flare=exp(-abs(axis.y)*42.)+exp(-abs(axis.x)*121.)*.81;
 float jetAngle=abs(axis.y+.026*sin(19.*axis.x-27.*t)*abs(axis.x));
 float jets=exp(-jetAngle*18./(.23+abs(axis.x)))*smoothstep(.09,.3,r);
 float corona=polarNoise(a,r*.77-t*.62,t*.04);
 float column=polarNoise(a,0.,.12);
 float warp=.06+shock*.4;
 float grain=turbulence(turn(t*.72)*p*1.46+vec2(t*.38,corona*.52));
 float dist=r-radius+warp*(.42-grain)+warp*(.42-corona)*.86;
 float rim=exp(-abs(dist)*17.);
 float shell=exp(-abs(dist)*5.)*fade;
 float rays=pow(sat((column-.26)*1.66),4.)*line(dist-.1,.44);
 float star=1.-smoothstep(-.035,.02,dist);
 float interior=star*(1.-smoothstep(.19,.49,t));
 float surface=texture2D(atlas,p*1.32+vec2(grain*.27,t*.32)).g;
 float magma=(.3+grain*grain*2.7+surface*.48)*interior;
 float heat=magma+rim*(.23+corona*1.32)+shell*(.17+grain*.35)+rays;
 float flash=line(t-.158,.149);
 float after=exp(-r*9.)*fade;
 float filaments=pow(sat(1.7*polarNoise(a,.06*r-t*.1,.18)-.43),4.);
 float streamers=filaments*line(r-radius-.14,.31)*(.46+corona);
 vec3 col=plasma(heat*.68)*heat*.81*fade;
 col+=vec3(1.86,.24,.026)*streamers*fade;
 col+=vec3(1.35,.19,.035)*shell*(surface*.52+grain)*ignition;
 col+=vec3(.62,.16,1.)*max(0.,shell-rim)*.52;
 col+=vec3(.63,.85,1.)*(after*1.9+flare*(.26+flash*1.4)+jets*(1.+1.9*grain))*fade;
 col+=vec3(2.,.63,.2)*exp(-abs(r-.92*shock)*88.)*ignition*fade;
 col+=vec3(.54,.82,1.8)*exp(-abs(axis.y)*153.)*ignition*fade;
 return vec4(col,sat(star*.71+shell*.45)*fade);
}

// Split the plane along a jagged fault. Stars and the inner iris live behind the seam.
vec4 eclipse(vec2 p){
 float t=age;
 vec2 q=turn(-.99)*p;
 float x=q.x;
 float lengthwise=1.-smoothstep(.0,1.,abs(x));
 float shatter=smoothstep(.29,.43,t);
 float close=1.-smoothstep(.66,.94,t);
 float open=shatter*close;
 float buildup=smoothstep(.0,.34,t);
 float fissure=(cloud(vec2(x*.56,.36))-.5)*.088+(cloud(vec2(x*2.6,.69))-.5)*.038;
 float y=q.y-fissure;
 float cut=smoothstep(-.03,.11,x+1.-(1.-buildup)*2.);
 float halfWidth=(.008+open*(.23+.23*lengthwise))*lengthwise;
 float distanceToEdge=abs(y)-halfWidth;
 float voidMask=(1.-smoothstep(-.012,.006,distanceToEdge))*cut;
 float grain=turbulence(vec2(x*1.23,abs(y)*1.7+t*.45));
 float bright=exp(-abs(distanceToEdge)*99.)*cut;
 float haze=exp(-abs(distanceToEdge)*14.)*cut;
 float veins=texture2D(atlas,q*.6+vec2(0.,.03*grain)).g;
 float cracks=veins*exp(-max(0.,distanceToEdge)*5.)*step(0.,distanceToEdge)*shatter;
 vec2 inside=vec2(x*.62,y)*vec2(1.,1.2);
 float d=length(inside);
 float angle=atan(inside.y,inside.x+.0001);
 float iris=polarNoise(angle,d*.83+t*.87,0.);
 float threads=pow(sat(iris*1.73-.2),4.)*line(d-.17,.155);
 float pupil=exp(-abs(d-.098)*145.);
 float stars=pow(sat(texture2D(atlas,p*1.1+t*.02).a),26.);
 vec3 abyss=vec3(.13,.008,.35)*threads+vec3(1.,.04,.4)*(pupil+threads*.63);
 abyss+=vec3(.7,.6,.99)*stars;
 float snap=line(t-.36,.114)+.73*line(t-.89,.097);
 vec3 col=abyss*voidMask*open+vec3(2.,.14,.67)*(bright+cracks);
 col+=vec3(.68,.04,1.)*haze*(.44+grain);
 col+=vec3(2.7,1.7,2.8)*bright*(.38+snap);
 col+=vec3(.6,.05,1.1)*cracks*grain*3.;
 float endFade=1.-smoothstep(.86,1.,t);
 return vec4(col*endFade,sat(voidMask+cracks*.34)*endFade);
}

// Polar coordinates unwrap a swimming koi along its curved spine.
vec4 koi(vec2 q,vec3 tint,float t){
 float r=length(q);
 float a=atan(q.y,q.x+.00001);
 float s=(.5-a)*.54;
 float wave=sin(10.*s-t*19.);
 float y=r-.49-.062*sin(s*5.+t*7.)-wave*.083*s;
 float u=sat(s/.93);
 float w=.126*sqrt(max(0.,1.-pow(clamp((s-.1)/.25,-1.,0.),2.)))*(1.-.81*u*u);
 float body=step(-.15,s)*step(s,.93)*(1.-smoothstep(w-.009,w+.005,abs(y)));
 float v=sat((s-.8)/.43);
 float wing=abs(y-.08*wave*v)-.18*v;
 float fin=step(.8,s)*step(s,1.23)*line(wing,.031+.064*sin(v*3.14))*smoothstep(.0,.19,v);
 float fins=length(vec2((s-.35)*1.34,(abs(y)-.162-(s-.35)*.58)*2.));
 fin=max(fin,1.-smoothstep(.127,.142,fins));
 float eye=length(vec2(s+.031,abs(y)-.058));
 float pupil=1.-smoothstep(.018,.027,eye);
 float scale=pow(abs(cos(s*42.+cos(y*56.)*1.29)),7.);
 float edge=line(abs(y)-w,.014)*body;
 float stripe=pow(abs(cos(y*95.-s*14.)),5.);
 float detail=body*(.48+.39*scale+.48*line(y,.067)+edge)+fin*(.71+stripe*.85);
 vec3 color=tint*detail+vec3(.65,.62,.41)*edge+vec3(.95)*line(eye-.027,.007);
 color*=1.-pupil;
 float wake=smoothstep(.28,1.3,s)*line(y,.072+.12*u)*(.22+.08*cos(y*80.+s*9.));
 color+=tint*wake;
 return vec4(color,max(body,fin)*.93);
}
vec4 equilibrium(vec2 p){
 float t=age;
 float r=length(p);
 float bloom=smoothstep(0.,.21,t);
 float fade=1.-smoothstep(.73,1.,t);
 float orbit=t*4.72+.38*sin(t*6.);
 vec2 q=turn(orbit)*p/max(.09,bloom);
 vec3 sun=vec3(2.1,.73,.062);
 vec3 moon=vec3(.028,1.57,1.65);
 vec4 pair=koi(q,sun,t)+koi(-q,moon,t);
 float a=atan(q.y,q.x+.00001);
 float swirl=sin(a+3.8*r+sin(t*7.)*.34);
 vec3 ribbon=mix(moon,sun,smoothstep(-.21,.21,swirl));
 float veil=polarNoise(a,r*2.1+t*.4,0.);
 float current=exp(-abs(swirl)*6.)*line(r-.42,.5);
 float silk=exp(-abs(r-.69-.11*swirl)*23.)*(.16+veil*.63);
 float bead=line(length(q-vec2(.11,.16)),.074)+line(length(q+vec2(.11,.16)),.074);
 float meet=line(t-.44,.19);
 float ripples=exp(-abs(r-.88*smoothstep(.39,.81,t))*104.)*smoothstep(.38,.53,t);
 vec3 col=pair.rgb+ribbon*(silk+current*.74+bead*2.+ripples*.55)*(1.-sat(pair.a));
 col+=vec3(.93,.99,.81)*exp(-r*9.)*meet*3.;
 return vec4(col,sat(pair.a+.32*current))*fade*bloom;
}
void main(){
 vec2 p=st*2.-1.;
 float r=length(p);
 if(r>=1.)discard;
 vec4 f;
 if(kind<.5) f=horizon(p);
 else if(kind<1.5) f=stellar(p);
 else if(kind<2.5) f=equilibrium(p);
 else if(kind<3.5) f=eclipse(p);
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
