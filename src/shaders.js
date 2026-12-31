const projection = `
uniform vec4 frame; // seconds, turn, scale, vertical aim
uniform vec2 view;  // pitch and aspect
vec4 project(vec3 p){
  float s=sin(view.x), c=cos(view.x);
  float y=p.y*c-p.z*s;
  float z=p.y*s+p.z*c;
  return vec4(2.*frame.z*vec2(p.x,(y-frame.w)*view.y),-.22*z,1.);
}
`;
const meshVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 closed;
layout(location=1) in vec3 opened;
layout(location=2) in vec2 st;
layout(location=3) in vec4 attr;
out vec2 uv;
out vec2 photoCoord;
out vec3 position;
flat out vec4 info;
flat out float visibility;
flat out float show;
${projection}
void main(){
  float t=frame.x, layer=attr.x;
  uv=st;
  float rotation=frame.y;
  float facing=-cos(attr.z+rotation);
  info=vec4(layer,attr.y,facing,attr.w);
  float delay=layer<4. ? layer*.385 : 1.24 + (layer-4.)*.065;
  float begin=2.18+delay+.19*attr.w;
  float k=smoothstep(begin,begin+1.17,t);
  vec3 p=mix(closed,opened,k);
  if(layer<9.){
    p.xz *= 1.+.38*sin(k*3.14159);
    p.y += (.014*sin(t*1.6+attr.z)+.007*cos(t*2.1+st.x*3.))*k*st.y*st.y;
    // The front petal lips turn down to show the rose's heart.
    p.y -= .20*k*smoothstep(0.,1.,-facing)*st.y*step(2.5,layer)*(1.-step(3.5,layer));
    p *= .1+.90*smoothstep(.46,2.03,t);
    show=smoothstep(1.02,2.06,t);
  }else{
    rotation=.067*frame.y;
    show=smoothstep(.27,1.14,t);
    if(layer==10.) p.xz*=smoothstep(.36,1.25,t);
    if(layer==11.){p.y+=.46*st.y*(1.-smoothstep(2.18,3.06,t));show*=smoothstep(1.25,1.90,t);}
  }
  float c=cos(rotation),s=sin(rotation);
  p.xz=mat2(c,-s,s,c)*p.xz;
  position=p;
  
  float theta=attr.z+rotation-.038;
  vec3 origin=vec3(.921*sin(theta),1.05+.022*cos(attr.y*5.),.921*cos(theta));
  vec3 d=p-origin;
  float dx=d.x, dy=d.y*cos(view.x)-d.z*sin(view.x);
  float tilt=.39*sin(theta);
  photoCoord=vec2(.5,.424)+vec2(dx-tilt*dy,-dy-tilt*dx)*vec2(1.13,1.12);
  visibility=smoothstep(.36,.94,k)*smoothstep(.15,.78,facing);
  gl_Position=project(p);
}`;

const meshFragment = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray writing;
uniform sampler2DArray portraits;
uniform float time;
in vec2 uv;
in vec2 photoCoord;
in vec3 position;
flat in vec4 info;
flat in float visibility;
flat in float show;
out vec4 frag;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
void main(){
  float layer=info.x, seed=info.w;
  float u=uv.x, v=uv.y, a=abs(u);
  vec2 coord=vec2(.5+.5*u,1.-v);
  float ink=texture(writing,vec3(coord,layer)).r;
  vec3 N=normalize(cross(dFdx(position),dFdy(position)));
  float highlight=abs(dot(N,normalize(vec3(-.36,.70,.60))));
  float edge=min(1.-v, .53*(1.-a));
  float w=max(fwidth(edge),.00065);
  float rim=1.-smoothstep(0.,.003+w,edge);
  float scatter=hash(floor(coord*vec2(480.,640.)+seed*97.));
  float grain=hash(floor(coord*vec2(150.,140.)+seed*31.));
  if (show<.999 && grain>show) discard;
  vec3 col;
  if (layer>=9.){
    float mid=layer==9.? .15 : .83*exp(-a*64.);
    float veins=pow(max(0.,cos(65.*v-9.*a+3.*sin(10.*v))),16.);
    col=vec3(.004,.073,.047)+vec3(.07,.58,.33)*
        (.01+.14*highlight+.11*veins+mid+.47*rim+ink*(.44+scatter*1.5));
    col+=vec3(.32,.63,.43)*pow(ink,2.)+vec3(.03,.15,.06)*exp(-edge*31.);
    col*=.55+show*.45;
  }else{
    float veins=.5+.5*sin(u*91.+9.*v+4.*sin(u*16.+v*5.));
    float crosshatch=pow(abs(sin(u*29.-3.*v+sin(v*4.)*2.)),18.);
    float shine=pow(highlight,3.);
    float light=.02+.125*v+.235*v*v+.099*shine+.05*info.w;
    light+=.055*veins*veins+.131*crosshatch+.048*grain+.089*scatter;
    light+=.18*exp(-edge*22.)+.09*sin(7.*u+v*5.+seed*17.);
    if (layer>=4.) light-=.10;
    col=mix(vec3(.085,.002,.034),vec3(.785,.079,.247),clamp(light,0.,1.));
    col+=vec3(.126,.087,.092)*pow(v,6.)*shine;
    col+=vec3(.75,.40,.53)*ink*(.21+1.45*scatter+.3*grain);
    col+=vec3(.22,.098,.103)*veins*exp(-edge*9.);
    if(layer==3.){
      float photo=mod(info.y,5.);
      if(info.y==7.) photo=4.;
      if(info.y==6.) photo=2.;
      if(info.y==5.) photo=1.;
      vec2 q=mix(photoCoord,vec2(.50+u*.565,(.994-v)*1.48),.072);
      vec3 portrait=texture( portraits,vec3(clamp(q,0.,1.),photo) ).rgb;
      float lum=dot(portrait,vec3(.30,.55,.15));
      if(photo==4.) lum=pow(lum,.53);
      if(photo==1.) lum=pow(lum,1.58)*.94;
      if(photo==3.) lum=max(0.,lum-.19)*1.17;
      vec3 dye=mix(vec3(.144,.009,.076),vec3(.843,.222,.416),smoothstep(.02,.70,lum));
      dye=mix(dye,vec3(1.,.689,.77),smoothstep(.48,1.,lum));
      vec3 printColor=mix(dye,portrait,.23)+ink*vec3(.128,.082,.084)+.018*scatter;
      float mask=smoothstep(.29,.53,v)*(1.-smoothstep(.58,.938,a))*smoothstep(.008,.128,1.-v)
                 *(1.-smoothstep(.39,.5,abs(q.x-.5)))*(1.-smoothstep(.38,.5,abs(q.y-.5)));
      col=mix(col,printColor,mask*visibility);
    }
    col+=vec3(.31,.105,.142)*exp(-edge*95.);
    col+=vec3(.61,.46,.48)*rim*(.58+grain*.65);
    col*=.61+.39*show;
  }
  frag=vec4(col,1.);
}`;

// Text glints peel out of a spiral and settle onto the surfaces.
const trailVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 closed;
layout(location=1) in vec3 opened;
layout(location=2) in vec2 st;
layout(location=3) in vec4 attr;
layout(location=4) in vec4 rand;
out vec4 color;
out vec2 point;
${projection}
void main(){
  float t=frame.x, layer=attr.x;
  bool green=layer>8.5;
  float delay=layer<4. ? layer*.385 : 1.24 + (layer-4.)*.065;
  float begin=2.18+delay+.19*attr.w;
  float k=smoothstep(begin,begin+1.17,t);
  float flight=1.-smoothstep(.04,(green? .56 : 1.21)+rand.z*(green?.86:1.06),t);
  vec3 p=mix(closed,opened,k);
  if(!green){
    p.xz*=1.+.38*sin(k*3.14159);
    p*=.1+.9*smoothstep(.46,2.03,t);
  }
  float angle=green?.067*frame.y:frame.y;
  p.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p.xz;
  gl_Position=project(p);
  float r=(.015+rand.y*1.42)*flight;
  float a=floor(rand.x*11.)*.5712 + r*1.37 + rand.z*.92 + .86*t + .23*sin(rand.y*10.+t*1.35);
  vec2 dir=vec2(cos(a),sin(a));
  vec2 curve=normalize(dir+vec2(-dir.y,dir.x)*(r+.2));
  if(green) curve=vec2(sin(a+rand.w*6.),cos(a+rand.w*6.));
  vec2 bound=mix(gl_Position.xy,vec2(0.,green?-.48:.24)+2.*r*dir,flight);
  point=vec2((gl_VertexID%2)==0?-1.:1., gl_VertexID<2?-1.:1.);
  float fringe=smoothstep(.90,.996,max(abs(st.x),st.y));
  float length0=.006+fringe*.040*rand.x+(green?.038:.088)*flight;
  float shine=pow(rand.w,6.)*.8+.25;
  float width0=.0021+.0024*rand.w;
  float dirA=rand.y*6.28 + .26*sin(t*1.8+rand.w*33.);
  curve=mix(vec2(cos(dirA),sin(dirA)),curve,smoothstep(.0,.72,flight));
  gl_Position.xy=bound+(curve*point.x*length0 + vec2(-curve.y,curve.x)*point.y*width0)*vec2(1.,view.y);
  gl_Position.z -= .014;
  float alpha=mix(.48+1.13*fringe,1.17,smoothstep(.0,.24,flight));
  if(layer==3.) alpha*=1.-smoothstep(3.9,4.45,t)*(1.-fringe);
  if(green) alpha+=.56*flight;
  alpha*=.78+.22*cos(rand.y*787.+t*(2.+rand.x*4.));
  color=vec4(green?vec3(.35,.94,.66):vec3(1.,.49,.66),alpha*shine);
}`;
const trailFragment=`#version 300 es
precision mediump float;
in vec4 color;
in vec2 point;
out vec4 frag;
void main(){frag=vec4(color.rgb,color.a*(1.-abs(point.x))*(1.-abs(point.y)));}`;
const skyVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 rand;
uniform float width;
uniform float time;
out vec4 tint;
out vec3 drift;
void main(){
  drift=vec3(0.);
  if(gl_VertexID>=284){
    float t=time-17.3;
    float id=float(gl_VertexID-284);
    float y=1.+rand.y*.50-t*(.124+.079*rand.z);
    float x=mod(id,2.)==0.? .11+.30*rand.x : .58+.36*rand.x;
    float phi=id*16.43+t*1.29;
    x+=.053*sin(phi);
    gl_Position=vec4(vec2(x,y)*2.-1.,.51,1.);
    gl_PointSize=width*(.033+.058*rand.w);
    drift=vec3(cos(phi),sin(phi),.3+.7*abs(cos(phi*.56)));
    tint=vec4(1.,.39,.57,.42+.43*rand.z);
    return;
  }
  float z=rand.z*rand.z;
  float x=rand.x+.005*cos(time*.96+rand.y*32.)+time*.002*z;
  float y=rand.y+time*(.002+.018*z);
  gl_Position=vec4(fract(vec2(x,y))*2.-1.,.92,1.);
  gl_PointSize=max(1.5,width*(.003+.008*z+.038*pow(z,12.)));
  float pulse=.6+.4*sin(time*(1.1+z*2.)+rand.x*671.);
  tint=vec4(mix(vec3(.98,.30,.49),vec3(1.,.91,.67),rand.w),pulse*(.35+.67*rand.w));
}`;
const skyFragment = `#version 300 es
precision mediump float;
in vec4 tint;
in vec3 drift;
out vec4 frag;
void main(){
  vec2 p=gl_PointCoord-.5;
  if(drift.z>.0){
    vec2 st=mat2(drift.x,drift.y,-drift.y,drift.x)*p;
    st.y=(st.y+.82*st.x*st.x-.055)/drift.z;
    float v=st.y+.36;
    float size=.33*pow(max(.0,sin(3.96*v)),.62)*(.58+.72*v);
    float d=abs(st.x)-size;
    float edge=1.-smoothstep(.0,.027,abs(d));
    float thread=pow(abs(cos(st.x*59.+st.y*12.)),13.);
    float a=step(.0,v)*step(v,.78)*(edge+(.28+.38*thread)*(1.-smoothstep(-.08,0.,d)));
    frag=vec4(tint.rgb,tint.a*a);
    return;
  }
  float d=dot(p,p);
  frag=vec4(tint.rgb,tint.a*(exp(-d*81.)+.31*exp(-d*18.)));
}`;
const screenVertex=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID==1 ? 2.:0.,gl_VertexID==2 ? 2.:0.);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const finishFragment=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D scene;
uniform float level;
out vec4 frag;
vec3 blur(float l,float radius) {
  vec2 d=vec2(radius,radius*.9);
  return .25*(textureLod(scene,uv+d,l).rgb + textureLod(scene,uv-d,l).rgb +
           textureLod(scene,uv+vec2(d.x,-d.y),l).rgb + textureLod(scene,uv+vec2(-d.x,d.y),l).rgb);
}
void main(){
  vec3 base=textureLod(scene,uv,0.).rgb;
  vec3 nearGlow=blur(level-2.,.005);
  vec3 aura=blur(level,.021);
  vec3 haze=blur(level+1.5,.049);
  vec3 outc=base+.096*nearGlow+.15*aura+.21*haze;
  outc-=base*(.05+.30*base);
  outc+=vec3(.021,.000,.012)*(1.-smoothstep(.0,.68,length(uv-.5)));
  frag=vec4(outc,1.);
}`;
