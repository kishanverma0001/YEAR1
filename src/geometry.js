// One grid of phrases wraps each individual surface. Repeated petals share a texture.
const layouts = [
  // pieces, columns, rows, radius, rim height, phase
  [7,14,100, 1.80,.58, .36],
  [8,13, 96, 1.65,.84, .06],
  [9,11, 90, 1.50,1.11,.33],
  [8,11,100, 1.17,1.42,0],
  [7,8,  64, .53,.74,.12],
  [6,6,  60, .405,.80,.55],
  [5,6,  52, .30,.84,.34],
  [4,5,  44, .207,.87,.8],
  [3,4,  40, .12,.89,.1],
  [1,6, 161],    // stem
  [4,10,70],     // leaves
  [5,4, 30]      // sepals
];
const numberOfNotes = layouts.reduce((n, [count,w,h]) => n + count*w*h, 0);
const {sin,cos,pow,abs,PI,sqrt} = Math, tau = PI*2;
function randomSequence(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}
const polar = (a,r,h) => [r*sin(a), h, r*cos(a)];
const stemX = y => .048*sin(y*2) + .019*y;
const stemZ = y => .07*sin(y*3);
function petal(layer, n, seed, u, v) {
  const [count,,,radius,h,phase] = layouts[layer];
  const photo = layer === 3, inner = layer >= 4;
  const angle = PI + tau*n/count + phase;
  const side = u*u, tip = v**4;
  const fold = sin(u*4.22 + seed*13) + .34*sin(u*10 + seed*19) + .14*cos(u*23+seed);
  // A teardrop profile on the closed bud, with the edges curled over one another.
  const bAngle = angle + (v-1)*.81 - u*PI/count*1.58;
  const bR = (.08+.71*pow(sin(v*2.87),.82)+.053*fold*tip)*(1-.054*layer+.046*u);
  const bY = (.01 + 2.12*v - .17*side*v + .05*fold*tip)*(1.0-.017*abs(layer-3));
  const closed = polar(bAngle,bR,bY);

  let a, r, y;
  if (photo) {
    a = angle - u*(.500+.020*sin(v*PI)) + (v-1)*.13;
    r = .11 + radius*(.91*v + .058*sin(PI*v)) + v*(.035*u-.005*side+.029*fold*tip);
    y = .15 + (h-.15)*v - .216*side*side*v + tip*(.028*fold-.025*cos(u*6)) + .035*v*cos(n*5);
  } else if (!inner) {
    a = angle + (v-1)*.50 - u*PI/count*(1.51+.19*sin(PI*v));
    const flute = .052*sin(u*3+seed*5+v*3) + .048*fold;
    r = .09 + radius*(.84*v+.16*(1-cos(v*PI/2))) * (1+v*(.076*u-.145*side*side+flute*.54));
    y = .03 + h*(.92*v + .12*sin(v*PI) + .13*sin(v*v*PI)) + .045*v
      + tip*(flute-.2*side**2-.093*cos(4.9*u)+.13*(seed-.5)) + .084*u*v;
  } else {
    a = angle + (v-1)*.92 - u*PI/count*1.92;
    r = .018 + radius*(.79*v+.215*tip+.06*sin(PI*v)) * (1+.19*u-.22*side+.075*fold*tip);
    y = .10 + (h-.10)*(v+.165*sin(v*PI)) + v*(.04*u-.095*side*side) + .028*fold*tip;
  }
  return [...closed, ...polar(a,r,y), angle];
}

function greenery(layer, n, u, v) {
  let p;
  if (layer === 9) {
    const y = -3.4*(1-v), a = PI*u+v*4.6, r=.052+.042*v**13+.025*(1-v);
    p = [stemX(y)+sin(a)*r, y, stemZ(y)+cos(a)*r];
  } else if (layer === 10) {
    const start = [-.91,-1.26,-1.91,-2.36][n], a = [1.21,-1.53,2.1,-.99][n];
    const along = v*[1.04,1.46,1.23,1.05][n];
    const w = u*pow(sin(PI*v),.8)*(.286+.016*sin(v*80)*u*u);
    const y = start + v*.37 + (.235+.135*cos(n*2.8))*sin(v*PI) - .10*v**5 + w*(n===1 ? -.50 : .54) + .16*abs(w);
    p = [stemX(start) + sin(a)*along + cos(a)*w, y, stemZ(start)+cos(a)*along-sin(a)*w];
  } else {
    const a = tau*n/5 + u*.44*(1-v);
    p = polar(a, .069 + .70*v, -.10 + .43*v + .028*(1-u*u));
  }
  return [...p,...p,0];
}

function buildFlower() {
  const vertices = [], triangles = [], rand = randomSequence(45);
  for (let layer=0; layer<layouts.length; layer++) {
    const [count] = layouts[layer];
    const cols = layer < 4 ? 52 : 28, rows = layer < 4 ? 34 : layer===10 ? 50 : 22;
    for (let n=0;n<count;n++) {
      const seed = rand(), start = vertices.length/12;
      for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) {
        const u = i/cols*2-1, v=j/rows;
        const [x,y,z,X,Y,Z,angle] = layer < 9 ? petal(layer,n,seed,u,v) : greenery(layer,n,u,v);
        vertices.push(x,y,z,X,Y,Z,u,v,layer,n,angle,seed);
        const k = start+j*(cols+1)+i;
        if (i<cols && j<rows) triangles.push(k,k+1,k+cols+1,k+cols+1,k+1,k+cols+2);
      }
    }
  }
  return [new Float32Array(vertices),new Uint32Array(triangles)];
}
