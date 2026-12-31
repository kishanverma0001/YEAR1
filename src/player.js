const el=s=>document.querySelector(s);
const canvas=el('#garden'), music=el('#music'), seek=el('input');
const stages=[...document.querySelectorAll('.timeline button')];
const tabs=[...document.querySelectorAll('nav button')];
const files=[...el('#files').children];
const duration=23.4;
const exporting=new URLSearchParams(location.search).has('render');
if(exporting) document.body.classList.add('export');

function codeLines(file,source){
  return source.map((text,i)=>{
    const row=document.createElement('div');
    row.className='line';
    row.dataset.n=i+1;
    row.textContent=text;
    file.append(row);
    return row;
  });
}
const source=['[',...languages.map(([lang,phrase],i)=>
  '  { "lang": "'+lang+'", "text": "'+phrase+'" }'+(i===59?'':',')),']','','// 60 languages — 50,524 words — one flower'];
const lines=codeLines(files[0],source);
function typeLine(i,count){
  const line=lines[i];
  if(i===0 || i>=61) {
    line.textContent=source[i].slice(0,count);
    return;
  }
  const text=source[i].slice(0,count);
  const [language]=languages[i-1];
  const p=13+language.length, endQuote=source[i].indexOf('" }');
  line.replaceChildren();
  // Keep the text value as its own run for connected scripts and right-to-left text.
  for(const [start,end,tag] of [[0,13],[13,p,'span'],[p,p+12],[p+12,endQuote,'b'],[endQuote,source[i].length]]){
    const part=text.slice(start,end);
    if(!part) continue;
    if(!tag) line.append(part);
    else{
      const run=document.createElement(tag);
      run.textContent=part;
      line.append(run);
    }
  }
}
codeLines(files[1],[
  'const rose = {',
  '  stem: 1, leaves: 4,',
  '  petals: 57,',
  '  languages: 60,',
  '  loveNotes: 50524',
  '};',
  '',
  'bloom(rose, herPictures);',
  '// a flower that never fades'
]);
codeLines(files[2],[
  'const herPictures = [',
  '  "hearts.jpg",',
  '  "sun.jpg",',
  '  "blue.jpg",',
  '  "blush.jpg",',
  '  "pose.jpg"',
  '];',
  '',
  'herPictures.forEach(wrapInPetal);'
]);
for(const [i,tab] of tabs.entries()) tab.onclick=()=>{
  tabs.forEach((button,k)=>{
    button.setAttribute('aria-pressed',i===k);
    files[k].hidden=i!==k;
  });
  el('#format').textContent=i?'JavaScript':'JSON';
  if(i===0) files[0].scrollTop=files[0].scrollHeight;
};

let lastLine=-1, lastChar=-1;
function editor(t) {
  const pos=t<19.1?t*60/19.1+1:61+(t-19.1)*1.45;
  const active=Math.min(63,Math.floor(pos));
  const ch=Math.min(source[active].length, Math.floor((pos-active)*source[active].length)+1);
  if(active===lastLine && ch===lastChar) return;
  if(active!==lastLine) {
    for(let i=0;i<lines.length;i++){
      const row=lines[i];
      row.style.display=i<=active?'flex':'none';
      row.classList.toggle('current',i===active);
      if(i<active && (i>=lastLine || lastLine<0)) typeLine(i,source[i].length);
    }
    lastLine=active;
    files[0].scrollTop=files[0].scrollHeight;
  }
  typeLine(active,ch);
  el('#location').textContent='Ln '+(active+1)+', Col '+(ch+1);
  lastChar=ch;
}

let drawFlower, t=0, paused=true, audible=false, origin=0, raf=0;
const title=el('#dedication'), wordCount=el('#words'), languageCount=el('#langs');
const timer=el('time'), progress=el('#progress div');
function draw(at){
  t=at;
  drawFlower(t);
  const arrived=1-(1-clamp(t/2.22))**1.64;
  wordCount.textContent=Math.round(numberOfNotes*arrived).toLocaleString('en-US');
  languageCount.textContent=Math.min(60,1+Math.floor(t*60/19.1));
  const opacity=ease(19.12,20.48,t);
  title.style.opacity=opacity;
  title.style.transform='translateY('+((1-opacity)*2)+'cqw)';
  timer.textContent='00:'+String(Math.floor(t)).padStart(2,'0');
  stages.forEach((button,i)=>button.classList.toggle('lit',t>=[0,1.39,2.58,4.04][i]));
  progress.style.transform='scaleX('+t/duration+')';
  seek.value=t;
  editor(t);
}

function tick(){
  if(paused) return;
  const now=performance.now();
  let elapsed=(now-origin)/1000;
  if(elapsed>=duration){
    elapsed%=duration;
    origin=now-elapsed*1000;
    if(audible) playMusic(elapsed);
  }
  if(audible && !music.paused && Math.abs(music.currentTime-elapsed)>.25) music.currentTime=elapsed;
  draw(elapsed);
  raf=requestAnimationFrame(tick);
}
function playMusic(at){
  music.currentTime=at;
  music.play().catch(err=>{if(err.name!=='AbortError') setSound(false)});
}
function setSound(enabled){
  audible=enabled;
  document.body.classList.toggle('audible',enabled);
  const button=el('#sound');
  button.title=enabled?'Mute':'Play with sound';
  button.setAttribute('aria-label',button.title);
  if(enabled && !paused) playMusic(t);
  else music.pause();
}
function play(active){
  paused=!active;
  cancelAnimationFrame(raf);
  document.body.classList.toggle('paused',paused);
  el('#toggle').setAttribute('aria-label',active?'Pause animation':'Play animation');
  if(paused){ music.pause(); return; }
  origin=performance.now()-t*1000;
  if(audible) playMusic(t);
  raf=requestAnimationFrame(tick);
}
function jump(at){
  origin=performance.now()-at*1000;
  draw(at);
  if(audible) music.currentTime=at;
}
function controls(){
  el('#sound').onclick=()=>{setSound(!audible);if(paused && audible) play(true)};
  el('#toggle').onclick=()=>play(paused);
  el('#restart').onclick=()=>{jump(0);play(true)};
  seek.oninput=()=>jump(Number(seek.value));
  stages.forEach(button=>button.onclick=()=>jump(Number(button.dataset.time)));
  document.addEventListener('keydown',event=>{
    if(event.target.matches('button,input') || event.altKey || event.metaKey || event.ctrlKey) return;
    if(event.code==='Space'){event.preventDefault();play(paused)}
    if(event.code==='KeyM') setSound(!audible);
    if(event.code==='ArrowLeft') jump(Math.max(0,t-1));
    if(event.code==='ArrowRight') jump(Math.min(t+1,duration-.01));
  });
  let resume=false;
  document.addEventListener('visibilitychange',()=>{
    if(!canvas.isConnected) return;
    if(document.hidden){ resume=!paused; play(false); }
    else if(resume) play(true);
  });
  addEventListener('resize',()=>{if(paused && canvas.isConnected) draw(t)});
}
// A compact recording also works offline on devices with WebGL disabled.
function useVideo(){
  const main=el('main');
  if(!main) return;
  play(false);
  const video=document.createElement('video');
  video.className='fallback';
  video.setAttribute('aria-label','Flower for Her');
  video.controls=video.loop=video.playsInline=true;
  video.muted=!audible;
  video.autoplay=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  video.src='assets/fallback.mp4';
  main.replaceWith(video);
  if(t>0) video.currentTime=t;
}
window.ready=(async()=>{
  const photos=await Promise.all(portraits.map(async url=>{
    const img=new Image();
    img.src=url;
    await img.decode();
    return img;
  }));
  await document.fonts.ready;
  if(!exporting) canvas.addEventListener('webglcontextlost',useVideo,{once:true});
  try{
    drawFlower=flowerRenderer(canvas,photos);
    if(!drawFlower) throw new Error('WebGL 2 unavailable');
    draw(0);
  }catch(error){
    if(exporting) throw error;
    return useVideo();
  }
  if(exporting) window.drawFrame=draw;
  else{
    controls();
    play(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
})();
