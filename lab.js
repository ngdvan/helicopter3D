import {build,fly} from './scene.js'
const $=id=>document.getElementById(id)
const defaults={size:4,wing:4,paper:80,clips:1,height:3}
let setup={...defaults}, rows=JSON.parse(localStorage.rotorRows||'[]')
const sheet=n=>n+' × '+2*n+' in'
const fields=[
 ['size','Sheet size',[2,4,8]],['wing','Wing fraction',3,5,1,'/8'],
 ['paper','Paper weight',60,140,10,' g/m²'],['clips','Paper clips',0,3,1,''],
 ['height','Drop height',1,6,.5,' m']]
for(const [key,label,min,max,step] of fields){
 $('controls').insertAdjacentHTML('beforeend',`<label>${label}${max?
 `<output id="v${key}"></output><input type="range" id="${key}" min="${min}" max="${max}" step="${step}">`:
 `<select id="size">${min.map(n=>`<option value="${n}">${sheet(n)}</option>`).join('')}</select>`}</label>`)
 $(key).oninput=()=>{setup[key]=+$(key).value;reset()}
}
function metrics(t,h,v){
 $('needle').style.top=100*(1-h/setup.height)+'%'
 document.querySelector('footer').innerHTML=['Flight time','Altitude','Descent speed'].map((name,i)=>
 `<div>${name}<b>${[t,h,v][i].toFixed(2)} ${['s','m','m/s'][i]}</b></div>`).join('')
}
function reset(){
 fields.forEach(([key,,,,,unit])=>{
  $(key).value=setup[key]
  if(unit!==undefined)$('v'+key).value=setup[key]+unit
 })
 $('scale').innerHTML=Array.from({length:5},(_,i)=>`<div style="top:${25*i}%">— ${+(setup.height*(1-i/4)).toFixed(2)} m</div>`).join('')+'<i id="needle"></i>'
 $('status').textContent='Ready'
 build(setup)
 metrics(0,setup.height,0)
}
$('reset').onclick=()=>{setup={...defaults};reset()}
reset()

// SI units. Integrate velocity, distance and rotor angle at fixed 5 ms intervals.
function simulate(s){
 const area=2*(s.size*.0254)**2
 const mass=(area*s.paper+.45*s.clips)/1000
 const blades=area*s.wing/8
 const cd=1.35*(.94+.12*Math.random())
 const dt=.005, frames=[[0,s.height,0,0]]
 let t=0,v=0,d=0,a=0
 const lag=.13+.05*Math.random()
 while(d<s.height){
  const spin=1-Math.exp(-t/lag)
  const drag=.5*1.225*cd*blades*v*v*(.35+.65*spin)
  const dv=(9.81-drag/mass)*dt
  const distance=(v+dv/2)*dt
  const f=Math.min(1,(s.height-d)/distance)
  t+=dt*f
  v+=dv*f
  d=f===1?d+distance:s.height
  a+=spin*v*dt*f/(s.size*.0508*s.wing/8)
  frames.push([t,s.height-d,v,a])
 }
 return {frames,time:+t.toFixed(4)}
}
function record(s,time,set=0){
 rows.push({...s,time,set})
 localStorage.rotorRows=JSON.stringify(rows)
 render()
}
async function run(n){
 if(innerWidth<=850) $('stage').scrollIntoView({block:'center'})
 const buttons=document.querySelectorAll('button,fieldset')
 buttons.forEach(b=>b.disabled=true)
 for(let i=1;i<=n;i++){
  reset()
  $('status').textContent='Flying · '+i+' / '+n
  const {frames,time}=simulate(setup)
  await new Promise(done=>{
   const start=performance.now()
   function step(now){
    const k=Math.min(frames.length-1,Math.max(0,Math.floor((now-start)/5)))
    const [t,h,v,a]=frames[k]
    metrics(t,h,v)
    fly(1-h/setup.height,a)
    if(k===frames.length-1)done()
    else requestAnimationFrame(step)
   }
   requestAnimationFrame(step)
  })
  record(setup,time)
 }
 $('status').textContent='Landed'
 buttons.forEach(b=>b.disabled=false)
 render()
}
$('drop').onclick=()=>run(1)
$('batch').onclick=()=>run(3)
$('plan').onclick=()=>{
 const queue=Array.from({length:3},()=>[[2,3],[2,5],[8,3],[8,5],[4,4]]).flat()
 const set=(rows.at(-1)?.set||rows.findLast(r=>r.set)?.set||0)+1
 while(queue.length){
  const [[size,wing]]=queue.splice(Math.floor(Math.random()*queue.length),1)
  const s={...setup,size,wing}
  rows.push({...s,time:simulate(s).time,set})
 }
 localStorage.rotorRows=JSON.stringify(rows)
 render()
 $('effects').scrollIntoView({block:'center'})
}
const mean=arr=>arr.reduce((a,b)=>a+b,0)/arr.length
function render(){
 $('count').textContent=rows.length
 $('clear').disabled=$('csv').disabled=!rows.length
 const groups=new Map()
 const body=rows.map((r,i)=>{
  const name=[sheet(r.size),r.wing+'/8',r.paper+' g/m²',r.clips+' clip(s)',r.height+' m']
  const key=name.join(' · ')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(r.time)
  return '<tr>'+[i+1,...name,r.time.toFixed(4)+' s',r.set||'Manual'].map(x=>'<td>'+x+'</td>').join('')+'</tr>'
 })
 const empty='<p>Run a drop to collect your first measurement.</p>'
 $('table').innerHTML=rows.length?'<table><tr><th>Trial</th><th>Sheet</th><th>Wing</th><th>Paper</th><th>Clips</th><th>Height</th><th>Time</th><th>Set</th></tr>'+body.reverse().join('')+'</table>':empty
 const max=Math.max(...Array.from(groups.values(),mean))
 $('chart').innerHTML=Array.from(groups,([key,t])=>{
  const m=mean(t),n=t.length
  const sd=n>1?Math.sqrt(t.reduce((a,x)=>a+(x-m)**2,0)/(n-1)).toFixed(3):'—'
  return `<div>${key}<b style="width:${100*m/max}%"></b>${m.toFixed(3)} s &nbsp; · &nbsp; SD ${sd} &nbsp; · &nbsp; n = ${n}</div>`
 }).join('')||empty
 const last=rows.findLast(r=>r.set)
 $('effects').innerHTML=''
 if(!last)return
 const data=rows.filter(r=>r.set===last.set)
 const [a,b,c,d,e]=[[2,3],[2,5],[8,3],[8,5],[4,4]].map(([s,w])=>mean(data.filter(r=>r.size===s&&r.wing===w).map(r=>r.time)))
 $('effects').innerHTML=`<h3>Set ${last.set} · ${last.paper} g/m² · ${last.clips} clip(s) · ${last.height} m</h3>
 <table><tr><th>Mean (s)</th><th>3/8</th><th>5/8</th><th>Wing change</th></tr>
 ${[[2,a,b],[8,c,d]].map(([s,x,y])=>`<tr><td>${sheet(s)}</td><td>${x.toFixed(3)}</td><td>${y.toFixed(3)}</td><td>${(y-x).toFixed(3)}</td></tr>`).join('')}</table>
 <p>Center mean ${e.toFixed(3)} s · Corner average ${mean([a,b,c,d]).toFixed(3)} s</p>
 <p>Does changing wing length have the same effect at both sheet sizes? How does the center compare with the corner average?</p>`
}
render()
function download(name,content){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type:'text/plain'}))
 a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('csv').onclick=()=>download('drops.csv',['trial,width_in,length_in,wing_eighths,paper_gsm,clips,height_m,time_s,set',...rows.map((r,i)=>[i+1,r.size,2*r.size,r.wing,r.paper,r.clips,r.height,r.time,r.set].join(','))].join('\n'))
$('clear').onclick=()=>{if(confirm('Delete all trials? Your notes will remain.')){rows=[];localStorage.removeItem('rotorRows');render()}}
const prompts=['Prediction — What change do you expect to increase flight time, and why?','Method — Which variables did you change and hold constant?','Evidence — Compare means and spread. Which trial numbers support your claim?','Conclusion — What did you learn? How would you test it with real paper?']
$('notes').innerHTML=prompts.map((p,i)=>`<label>${p}<textarea id="note${i}"></textarea></label>`).join('')+'<button class="primary" id="save">Download notebook</button>'
prompts.forEach((_,i)=>{
 const el=$('note'+i)
 el.value=localStorage[el.id]||''
 el.oninput=()=>localStorage[el.id]=el.value
})
$('save').onclick=()=>download('notebook.txt',prompts.map((p,i)=>p+'\n'+$('note'+i).value).join('\n\n'))
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{
 document.querySelectorAll('section').forEach((s,j)=>s.hidden=i!==j)
 document.querySelector('nav .active').classList.remove('active')
 b.classList.add('active')
})
$('help').onclick=()=>document.querySelector('dialog').showModal()
$('close').onclick=()=>document.querySelector('dialog').close()