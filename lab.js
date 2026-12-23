import {build,fly} from './scene.js'
const $=id=>document.getElementById(id)
const defaults={size:4,wing:4,paper:80,clips:1,height:3}
let setup={...defaults}, rows=JSON.parse(localStorage.rotorRows||'[]')
// Keep existing size IDs so previously saved trials still group correctly.
const cm=id=>Math.round(id*254)/100
const vi=n=>String(n).replace('.',',')
const sheet=n=>vi(cm(n))+' × '+vi(cm(2*n))+' cm'
const fields=[
 ['size','Khổ giấy',[2,4,8]],['wing','Tỉ lệ chiều dài cánh',3,5,1,'/8'],
 ['paper','Định lượng giấy',60,140,10,' g/m²'],['clips','Số kẹp giấy',0,3,1,''],
 ['height','Độ cao thả',1,6,.5,' m']]
for(const [key,label,min,max,step] of fields){
 $('controls').insertAdjacentHTML('beforeend',`<label>${label}${max?
 `<output id="v${key}"></output><input type="range" id="${key}" min="${min}" max="${max}" step="${step}">`:
 `<select id="size">${min.map(n=>`<option value="${n}">${sheet(n)}</option>`).join('')}</select>`}</label>`)
 $(key).oninput=()=>{setup[key]=+$(key).value;reset()}
}
function metrics(t,h,v){
 $('needle').style.top=100*(1-h/setup.height)+'%'
 document.querySelector('footer').innerHTML=['Thời gian bay','Độ cao','Tốc độ rơi'].map((name,i)=>
 `<div>${name}<b>${vi([t,h,v][i].toFixed(2))} ${['s','m','m/s'][i]}</b></div>`).join('')
}
function reset(){
 fields.forEach(([key,,,,,unit])=>{
  $(key).value=setup[key]
  if(unit!==undefined)$('v'+key).value=vi(setup[key])+unit
 })
 $('scale').innerHTML=Array.from({length:5},(_,i)=>`<div style="top:${25*i}%">— ${vi(+(setup.height*(1-i/4)).toFixed(2))} m</div>`).join('')+'<i id="needle"></i>'
 $('status').textContent='Sẵn sàng'
 build(setup)
 metrics(0,setup.height,0)
}
$('reset').onclick=()=>{setup={...defaults};reset()}
reset()

// SI units. Integrate velocity, distance and rotor angle at fixed 5 ms intervals.
function simulate(s){
 const area=2*(cm(s.size)/100)**2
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
  a+=spin*v*dt*f/(cm(s.size)*.02*s.wing/8)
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
  $('status').textContent='Đang bay · '+i+' / '+n
  const {frames,time}=simulate(setup)
  await new Promise(done=>{
   fly(0,0,0)
   const start=performance.now()+350
   function step(now){
    const k=Math.min(frames.length-1,Math.max(0,Math.floor((now-start)/5)))
    const [t,h,v,a]=frames[k]
    metrics(t,h,h===0?0:v)
    fly(1-h/setup.height,a,t)
    if(k===frames.length-1)done()
    else requestAnimationFrame(step)
   }
   requestAnimationFrame(step)
  })
  record(setup,time)
 }
 $('status').textContent='Đã chạm đất'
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
  const name=[sheet(r.size),r.wing+'/8',r.paper+' g/m²',r.clips+' kẹp',vi(r.height)+' m']
  const key=name.join(' · ')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(r.time)
  return '<tr>'+[i+1,...name,vi(r.time.toFixed(4))+' s',r.set||'Thả riêng'].map(x=>'<td>'+x+'</td>').join('')+'</tr>'
 })
 const empty='<p>Thả thử để ghi kết quả đầu tiên.</p>'
 $('table').innerHTML=rows.length?'<table><tr><th>Lần thả</th><th>Khổ giấy</th><th>Tỉ lệ cánh</th><th>Định lượng</th><th>Số kẹp</th><th>Độ cao</th><th>Thời gian</th><th>Bộ</th></tr>'+body.reverse().join('')+'</table>':empty
 const max=Math.max(...Array.from(groups.values(),mean))
 $('chart').innerHTML=Array.from(groups,([key,t])=>{
  const m=mean(t),n=t.length
  const sd=n>1?Math.sqrt(t.reduce((a,x)=>a+(x-m)**2,0)/(n-1)).toFixed(3):'—'
  return `<div>${key}<b style="width:${100*m/max}%"></b>${vi(m.toFixed(3))} s &nbsp; · &nbsp; SD ${vi(sd)} &nbsp; · &nbsp; n = ${n}</div>`
 }).join('')||empty
 const last=rows.findLast(r=>r.set)
 $('effects').innerHTML=''
 if(!last)return
 const data=rows.filter(r=>r.set===last.set)
 const [a,b,c,d,e]=[[2,3],[2,5],[8,3],[8,5],[4,4]].map(([s,w])=>mean(data.filter(r=>r.size===s&&r.wing===w).map(r=>r.time)))
 $('effects').innerHTML=`<h3>Bộ ${last.set} · ${last.paper} g/m² · ${last.clips} kẹp · ${vi(last.height)} m</h3>
 <table><tr><th>Trung bình (s)</th><th>3/8</th><th>5/8</th><th>Chênh lệch khi đổi tỉ lệ cánh</th></tr>
 ${[[2,a,b],[8,c,d]].map(([s,x,y])=>`<tr><td>${sheet(s)}</td><td>${vi(x.toFixed(3))}</td><td>${vi(y.toFixed(3))}</td><td>${vi((y-x).toFixed(3))}</td></tr>`).join('')}</table>
 <p>Trung bình tại tâm ${vi(e.toFixed(3))} s · Trung bình ở bốn góc ${vi(mean([a,b,c,d]).toFixed(3))} s</p>
 <p>Thay đổi chiều dài cánh có ảnh hưởng như nhau ở cả hai khổ giấy không? Giá trị tại tâm khác trung bình của bốn tổ hợp ở hai khổ giấy này như thế nào?</p>`
}
render()
function download(name,content){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/plain'}))
 a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('csv').onclick=()=>download('ket-qua.csv',['Lần thả,Rộng (cm),Dài (cm),Tỉ lệ cánh (phần tám),Định lượng (g/m²),Số kẹp,Độ cao (m),Thời gian (s),Bộ',...rows.map((r,i)=>[i+1,cm(r.size),cm(2*r.size),r.wing,r.paper,r.clips,r.height,r.time,r.set].join(','))].join('\n'))
$('clear').onclick=()=>{if(confirm('Xóa tất cả kết quả thả thử? Ghi chú vẫn được giữ lại.')){rows=[];localStorage.removeItem('rotorRows');render()}}
const prompts=['Dự đoán — Thay đổi nào sẽ giúp trực thăng bay lâu hơn? Vì sao?','Phương pháp — Bạn đã thay đổi và giữ nguyên những thông số nào?','Bằng chứng — So sánh giá trị trung bình và độ phân tán. Những lần thả nào củng cố nhận định của bạn?','Kết luận — Bạn rút ra điều gì? Bạn sẽ kiểm chứng bằng giấy thật như thế nào?']
$('notes').innerHTML=prompts.map((p,i)=>`<label>${p}<textarea id="note${i}"></textarea></label>`).join('')+'<button class="primary" id="save">Tải sổ tay</button>'
prompts.forEach((_,i)=>{
 const el=$('note'+i)
 el.value=localStorage[el.id]||''
 el.oninput=()=>localStorage[el.id]=el.value
})
$('save').onclick=()=>download('so-tay.txt',prompts.map((p,i)=>p+'\n'+$('note'+i).value).join('\n\n'))
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{
 document.querySelectorAll('section').forEach((s,j)=>s.hidden=i!==j)
 document.querySelector('nav .active').classList.remove('active')
 b.classList.add('active')
})
$('help').onclick=()=>document.querySelector('dialog').showModal()
$('close').onclick=()=>document.querySelector('dialog').close()