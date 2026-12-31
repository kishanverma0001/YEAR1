const clamp = t => Math.max(0,Math.min(1,t));
function ease(a,b,x) {
  const f=clamp((x-a)/(b-a));
  return f*f*(3-2*f);
}
function camera(t){
  const approach=ease(2.83,5.17,t), pullback=ease(17.35,21.05,t);
  const close=approach-pullback;
  const scale=.224+.285*close-.046*pullback+.007*sin(t*1.74)*close;
  const aim=.014+1.035*close-.08*pullback+.229*sin(PI*approach)**2+.024*sin(t*1.4)*close;
  const pitch=.086+.397*close+.412*pullback;
  const ramp=x=>x<=0 ? 0 : x<1 ? .5*x*x : x-.5;
  const turn=.16*(t-5.2)+.165*(ramp(t-3.59)-1.11)-.199*ramp(t-17.4);
  return {scale,aim,pitch,turn};
}

function flowerRenderer(canvas, photos){
  const gl = canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:false});
  if (!gl) return null;
  function program(vert,frag) {
    const id=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(id,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if(!gl.getProgramParameter(id,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
    const uniforms={};
    for(let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++){
      const {name}=gl.getActiveUniform(id,i);
      uniforms[name]=gl.getUniformLocation(id,name);
    }
    return {id,...uniforms};
  }
  const mesh=program(meshVertex,meshFragment), trails=program(trailVertex,trailFragment);
  const sky=program(skyVertex,skyFragment), screen=program(screenVertex,finishFragment);
  function dataArray(data,fields,divisor=0,indices=null) {
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    const stride=4*fields.reduce((a,b)=>a+b);
    let offset=0;
    fields.forEach((size,i)=>{
      gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride,offset);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i,divisor);
      offset+=size*4;
    });
    if(indices){
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return vao;
  }

  const [verts,indices]=buildFlower();
  const surface=dataArray(verts,[3,3,2,4],0,indices);
  const rand=randomSequence(7752);
  const numGlints=20500, points=new Float32Array(numGlints*16);
  for(let i=0;i<numGlints;i++){
    const k=Math.floor(rand()*(verts.length/12))*12;
    points.set(verts.subarray(k,k+12),i*16);
    points.set([rand(),rand(),rand(),rand()],i*16+12);
  }
  const sparks=dataArray(points,[3,3,2,4,4],1);
  const stars=dataArray(Float32Array.from({length:4*300},rand),[4]);

  // Pack one depth slice per surface style. Alpha is enough to store the lettering.
  function tiles(unit,w,h,depth,monochrome,paint){
    const target=gl.TEXTURE_2D_ARRAY, texture=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(target,texture);
    gl.texStorage3D(target,1+Math.floor(Math.log2(Math.max(w,h))),monochrome?gl.R8:gl.RGBA8,w,h,depth);
    const plate=document.createElement('canvas');
    plate.width=w; plate.height=h;
    const ctx=plate.getContext('2d',{willReadFrequently:true});
    const alpha=monochrome ? new Uint8Array(w*h) : null;
    for(let i=0;i<depth;i++){
      ctx.clearRect(0,0,w,h);
      ctx.save();
      paint(ctx,i,w,h);
      ctx.restore();
      if(monochrome){
        const data=ctx.getImageData(0,0,w,h).data;
        for(let j=0;j<alpha.length;j++) alpha[j]=data[j*4+3];
        gl.texSubImage3D(target,0,0,0,i,w,h,1,gl.RED,gl.UNSIGNED_BYTE,alpha);
      }else{
        gl.texSubImage3D(target,0,0,0,i,w,h,1,gl.RGBA,gl.UNSIGNED_BYTE,plate);
      }
    }
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(target);
  }
  tiles(1,1024,1536,layouts.length,true,(ctx,i,w,h)=>{
    const [,cols,rows]=layouts[i],cw=w/cols,rh=h/rows;
    ctx.fillStyle='white';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='600 '+Math.round(rh*.88)+'px Georgia, serif';
    for(let row=0;row<rows;row++) for(let col=0;col<cols;col++){
      const note=languages[(row*cols+col+i*13)%languages.length][1];
      ctx.globalAlpha=.58+.42*rand();
      ctx.fillText(note,(col+.5)*cw,(row+.5)*rh,.953*cw);
    }
  });
  // Position each face in the top half of the petal. The JPEG files remain unchanged.
  const crops=[
    [true,1092,270,411], [true,1120,330,628], [true,1068,386,424],
    [false,505,922,210], [false,536,928,425]
  ];
  tiles(2,512,512,photos.length,false,(ctx,i,w,h)=>{
    const [sideways,x,y,size]=crops[i];
    ctx.translate(w*.5,h*.423);
    ctx.scale(w/size,h/(size*1.045));
    ctx.translate(-x,-y);
    if(sideways){
      ctx.translate(0,photos[i].naturalWidth);
      ctx.rotate(-PI/2);
    }
    ctx.drawImage(photos[i],0,0);
  });
  gl.activeTexture(gl.TEXTURE0);
  const color=gl.createTexture(), fbo=gl.createFramebuffer(), depth=gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_2D,color);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  gl.useProgram(mesh.id);
  gl.uniform1i(mesh.writing,1);
  gl.uniform1i(mesh.portraits,2);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
  let width=0, height=0;
  return function render(t){
    const nextWidth=Math.min(1620,Math.round(canvas.clientWidth*Math.max(1.65,devicePixelRatio)));
    if(width!==nextWidth){
      width=canvas.width=nextWidth;
      height=canvas.height=Math.round(width*1.115);
      gl.viewport(0,0,width,height);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,width,height);
    }
    const {scale,turn,pitch,aim}=camera(t);
    function setCamera(prog){
      gl.useProgram(prog.id);
      gl.uniform4f(prog.frame,t,turn,scale,aim);
      gl.uniform2f(prog.view,pitch,width/height);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.useProgram(sky.id);
    gl.uniform1f(sky.time,t);
    gl.uniform1f(sky.width,width);
    gl.bindVertexArray(stars);
    gl.drawArrays(gl.POINTS,0,t>17.3 ? 300 : 284);

    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    setCamera(mesh);
    gl.uniform1f(mesh.time,t);
    gl.bindVertexArray(surface);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);

    gl.enable(gl.BLEND);
    gl.depthMask(false);
    setCamera(trails);
    gl.bindVertexArray(sparks);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,numGlints);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.bindVertexArray(null);

    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(screen.id);
    gl.uniform1f(screen.level,Math.log2(width)-4.4);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
