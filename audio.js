(()=>{'use strict';
const $=s=>document.querySelector(s),start=$('#start'),stop=$('#stop'),vol=$('#volume'),pct=$('#pct'),clock=$('#clock'),progress=$('#progress'),status=$('#status'),help=$('#mode-help'),pitch=$('#pitch'),channel=$('#channel');
if(!start)return;
const modes={
 water:{label:'Play water tone',duration:15,freq:[160,190,175,215],pulse:true,help:'A low, pulsing tone for a speaker that sounds muffled after a small splash.'},
 dust:{label:'Play comparison tone',duration:10,freq:[260,340,420,320],pulse:true,help:'Compare the sound at different pitches. This does not remove packed dust.'},
 test:{label:'Play speaker test',duration:5,freq:[330,495,660,495,330],pulse:false,help:'Five short notes make it easier to spot crackle or a missing pitch.'}};
const current=()=>{
 const key=$('input[name=mode]:checked')?.value||'test',m=modes[key]||modes.test;
 const single={low:260,mid:340,high:420}[pitch?.value];
 const side=key==='test'?({left:-1,right:1}[channel?.value]??0):0;
 return {...m,key,side,freq:key==='dust'&&single?[single]:m.freq,pulse:key==='dust'&&single?false:m.pulse};
};
const completeText=m=>m.key==='water'?'Done. Replay your original clip. If it still sounds muffled, stop and check the device maker’s advice.':m.key==='dust'?'Done. Compare the sound with a familiar voice clip.':'Done. Did the notes come from the speaker or channel you selected?';
const level=v=>Math.min(.36,Math.max(0,(Number(v)||0)/100*.36));
const fmt=n=>'0:'+String(n).padStart(2,'0');
let ctx,run=null,waiting=false,serial=0;
function resetDisplay(){const m=current();clock.textContent=fmt(m.duration);progress.max=m.duration;progress.value=0;start.textContent=m.label;if(pitch)$('#tone-option').hidden=m.key!=='dust';if(channel)$('#channel-option').hidden=m.key!=='test';if(help)help.textContent=m.help}
function finish(message,complete=false){$('#tool').classList.remove('is-playing');serial++;waiting=false;const p=run;run=null;if(p){cancelAnimationFrame(p.raf);if(!complete){const now=ctx.currentTime;try{p.g.gain.cancelScheduledValues(now);p.g.gain.setTargetAtTime(0,now,.008);p.osc.stop(now+.045)}catch{try{p.osc.disconnect()}catch{}}}}
 start.disabled=false;stop.disabled=true;resetDisplay();if(complete){clock.textContent='0:00';progress.value=progress.max}status.textContent=message}
function frame(){const p=run;if(!p)return;const elapsed=Math.max(0,ctx.currentTime-p.t);progress.value=Math.min(p.m.duration,elapsed);clock.textContent=fmt(Math.max(0,Math.ceil(p.m.duration-elapsed)));if(elapsed>=p.m.duration){finish(completeText(p.m),true);return}p.raf=requestAnimationFrame(frame)}
start.addEventListener('click',async()=>{
 if(run||waiting)return;const s=++serial,m=current();waiting=true;start.disabled=true;stop.disabled=false;progress.value=0;clock.textContent=fmt(m.duration);status.textContent='Starting audio…';
 try{const A=window.AudioContext||window.webkitAudioContext;if(!A)throw Error();if(!ctx||ctx.state==='closed')ctx=new A();await ctx.resume();if(s!==serial)return;if(ctx.state!=='running')throw Error();
   if(m.side&&typeof ctx.createStereoPanner!=='function'){finish('Stereo channel selection is not supported here. Choose Both channels.');return}
   const t=ctx.currentTime+.025,o=ctx.createOscillator(),shape=ctx.createGain(),g=ctx.createGain(),pan=m.side?ctx.createStereoPanner():null;
   o.type='sine';g.gain.setValueAtTime(level(vol.value),t);o.connect(shape).connect(g);if(pan){pan.pan.setValueAtTime(m.side,t);g.connect(pan).connect(ctx.destination)}else{g.connect(ctx.destination)}
   for(let i=0;i<m.duration;i++){const a=t+i,f=m.freq[i%m.freq.length];shape.gain.setValueAtTime(0,a);shape.gain.linearRampToValueAtTime(.73,a+.075);shape.gain.setValueAtTime(.73,a+.44);shape.gain.linearRampToValueAtTime(0,a+.69);o.frequency.setValueAtTime(f,a);if(m.pulse)o.frequency.linearRampToValueAtTime(f+14,a+.60)}
   run={osc:o,g,t,m,raf:0};o.onended=()=>{try{o.disconnect();shape.disconnect();g.disconnect();pan?.disconnect()}catch{}if(run?.osc===o)finish(completeText(m),true)};
   o.start(t);o.stop(t+m.duration);waiting=false;$('#tool').classList.add('is-playing');status.textContent='Playing tone';frame();
 }catch{if(s===serial)finish('Audio didn’t start. Check your browser or sound output.')}
});
stop.addEventListener('click',()=>finish('Stopped'));
[pitch,channel].forEach(el=>el?.addEventListener('change',()=>finish('Ready')));
vol.addEventListener('input',()=>{pct.textContent=vol.value+'%';if(run){const t=ctx.currentTime;run.g.gain.setTargetAtTime(level(vol.value),t,.02)}});
document.querySelectorAll('input[name=mode]').forEach(el=>el.addEventListener('change',()=>finish('Ready')));
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&(run||waiting))finish('Stopped')});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(run||waiting))finish('Stopped when you left this tab')});
addEventListener('pagehide',()=>{if(run||waiting)finish('Stopped')});
resetDisplay();
})();