import { alignedPower, visibleValue, csvText } from './model.js';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Number.isFinite(n) ? n.toFixed(2) : '—';
const colors={cn24:'#708d9c',cn25:'#347d70',cn26:'#bc6840',tour26:'#776894'};
const cohortNames={cn24:'CN 2024 · 重新加權',cn25:'CN 2025',cn26:'CN 2026 · 各測試日',tour26:'TOUR 2026 · 同批'};
let data, selected='reacto', sort='aligned', direction=1;
let lock=false;
async function start(){
 const response=await fetch('./data.json'); if(!response.ok) throw new Error('資料載入失敗');
 data=await response.json();
 $('source-list').innerHTML=data.sources.map(s=>`<article class="source"><div><h3>${esc(s.title)}</h3><small>${esc(s.kind)}</small><a href="${esc(s.url)}" target="_blank" rel="noopener">原始來源 ↗</a></div><p>${esc(s.method)}</p></article>`).join('');
 $('coverage').innerHTML=data.coverage.map(s=>`<p><b>${esc(s.model)} · ${esc(s.status)}</b><br>${esc(s.detail)} <a href="${esc(s.url)}" target="_blank" rel="noopener">核對原文 ↗</a></p>`).join('');
 for(const id of ['dataset','metric','search','labels','errors','tw']) $(id).addEventListener(id==='search'?'input':'change',()=>{lock=false;render();});
 document.querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>{direction=sort===b.dataset.sort?-direction:1;sort=b.dataset.sort;renderTable(records());}));
 $('download').addEventListener('click',download);
 render();
}
function metric(){return $('metric').value;}
function mode(){return $('dataset').value;}
function records(){const q=$('search').value.trim().toLocaleLowerCase();return data.records.filter(d=>(mode()==='aligned'?d.cohort!=='tour26':d.cohort===mode())&&`${d.model} ${d.spec}`.toLocaleLowerCase().includes(q));}
function value(d){return visibleValue(d,metric(),mode(),data.baseline2025);}
function source(id){return data.sources.find(s=>s.id===id);}
function select(d,shouldLock=false){if(shouldLock)lock=!lock||selected!==d.id;selected=d.id;detail(d);document.querySelectorAll('[data-point]').forEach(p=>p.querySelector('.halo')?.setAttribute('opacity',p.dataset.point===selected?'1':'0'));document.querySelectorAll('#rows tr').forEach(tr=>tr.classList.toggle('selected',tr.dataset.id===selected));}
function detail(d){
 const m=metric(),raw=d.raw[m],saving=d.saving[m],aligned=alignedPower(d,m,data.baseline2025),src=source(d.source);
 $('detail').innerHTML=`<span class="eyebrow">${esc(d.cohort==='tour26'?'TOUR / 45 KM/H':`CYCLINGNEWS / ${d.year} / 40 KM/H`)}</span><h3>${esc(d.model)}</h3><p>${esc(d.spec)}</p><div class="detail-values"><div><small>整車重量</small><strong>${fmt(d.weight)}</strong> <span>kg</span></div><div><small>${mode()==='aligned'?'校正等效':'原始風阻'}</small><strong>${fmt(mode()==='aligned'?aligned:raw)}</strong> <span>W</span></div><div><small>原始風阻</small><strong>${fmt(raw)}</strong> <span>W</span></div><div><small>加權省瓦</small><strong>${fmt(saving)}</strong> <span>W</span></div></div><p><b>${esc(d.weightKind)}</b><br>${esc(d.weightNote)}</p><p>${esc(d.rawProvenance)}</p>${d.note?`<p><b>核對註記</b><br>${esc(d.note)}</p>`:''}${mode()==='aligned'&&aligned!==null?`<p>等效值 = ${fmt(data.baseline2025[m])} − ${fmt(saving)} W。基準只固定比較座標；不是這輛車當日實測絕對瓦數。</p>`:''}<p>本配置重複性：${Number.isFinite(d.error[m])?'±'+fmt(d.error[m])+' W':'未錄入；不沿用別次測試'}。跨日差值的整體不確定性可能更大。</p><div class="mini"><a href="${esc(src.url)}" target="_blank" rel="noopener">風洞原文 ↗</a>　<a href="${esc(d.weightSource)}" target="_blank" rel="noopener">重量來源 ↗</a>${d.savingSource[m]?`　<a href="${esc(source(d.savingSource[m]).url)}" target="_blank" rel="noopener">省瓦來源 ↗</a>`:''}</div>`;
}
function render(){
 const ds=records(), m=metric(), currentMode=mode();
 const notes={aligned:'有條件跨年比較 · 以 2025 基準表示等效功率。2024 採原作者重新加權資料；2026 採各次測試相對基準省瓦。不同顏色為不同批次，校正仍有姿勢與測試日限制。重量保留原始口徑，並不統一。',cn24:'2024 原始測試 · 七偏航角等權平均。車重含踏板、水壺架；此圖功率不可直接與 2025 原始瓦數比較。加權省瓦欄則來自 2025 重新處理的合併圖，兩者口徑不同。',cn25:'2025 同批測試 · 40 km/h、偏航角加權。統一輪組只有純車配置，ENVE SES 4.5＋28 mm GP5000 S TR；基準 Émonda 未裝過這組輪子。',cn26:'2026 每次測試日分開。未取得可核對的當日絕對瓦數，原始圖保留空缺；改選「跨年基準校正」可看已核實省瓦的等效座標。表格仍列原文省瓦與重量，不捏造原始風阻。',tour26:'TOUR 同批 · 45 km/h、活動腿部模型（不含上半身）。僅含原裝四車，與 Cyclingnews 無直接瓦數可比性。Factor 採正文 202.3 W，摘要表的 198.2 W 為改裝數值衝突，已另註。'};
 $('cohort-note').textContent=notes[currentMode];
 const groups=[...new Set(ds.map(d=>d.cohort))];
 $('legend').innerHTML=groups.map(g=>`<span><i style="background:${colors[g]}"></i>${esc(currentMode==='cn24'?'CN 2024 · 原始等權':cohortNames[g])}</span>`).join('')+($('tw').checked?'<span>○ 使用者指定重量情境，非另一筆風洞實測</span>':'');
 const pts=ds.filter(d=>Number.isFinite(value(d))&&Number.isFinite(d.weight));
 $('count').textContent=`${ds.length} 筆紀錄 / ${pts.length} 個座標`;
 $('charts').innerHTML='';
 if(currentMode==='cn26'){
  for(const d of ds) chart([d],`${d.model} · 獨立測試日`);
 }else chart(ds,'');
 $('empty').hidden=ds.some(d=>Number.isFinite(d.raw[m])||Number.isFinite(d.saving[m]));
 renderTable(ds);
 const d=ds.find(d=>d.id===selected)||ds[0];if(d)select(d);else $('detail').innerHTML='<h3>沒有符合的紀錄</h3><p>請清除搜尋或選擇其他資料組。</p>';
}
function chart(ds,title){
 const plotted=ds.filter(d=>Number.isFinite(value(d))&&Number.isFinite(d.weight));
 const panel=document.createElement('div');panel.className='chart-panel';
 if(title){const h=document.createElement('h3');h.textContent=title;panel.append(h);}
 if(!plotted.length){const p=document.createElement('p');p.className='notice';p.textContent='尚無這個配置可核實的原始風阻 × 重量座標。已核實的省瓦請見表格或跨年校正圖。';panel.append(p);$('charts').append(panel);return;}
 const W=820,H=520,L=64,R=25,T=38,B=59,pw=W-L-R,ph=H-T-B;
 const scenario=$('tw').checked&&plotted.find(d=>d.id==='reacto');
 let xs=plotted.map(d=>d.weight);if(scenario)xs.push(7.5);
 const errs=plotted.map(d=>$('errors').checked?(d.error[metric()]||0):0);
 const ys=plotted.map(value),xmin=Math.floor((Math.min(...xs)-.14)*10)/10,xmax=Math.ceil((Math.max(...xs)+.14)*10)/10;
 let ymin=Math.min(...ys.map((y,i)=>y-errs[i])),ymax=Math.max(...ys.map((y,i)=>y+errs[i]));const pad=Math.max((ymax-ymin)*.18,1.5);ymin-=pad;ymax+=pad;
 const X=x=>L+(x-xmin)/(xmax-xmin)*pw,Y=y=>T+(ymax-y)/(ymax-ymin)*ph;
 let html=`<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(title||'整車重量與空氣阻力散點圖')}" xmlns="http://www.w3.org/2000/svg"><text x="${L}" y="17">${mode()==='aligned'?'校正等效風阻':'原始風阻'} W · ${mode()==='tour26'?'45':'40'} km/h</text>`;
 for(let i=0;i<=5;i++){let x=xmin+(xmax-xmin)*i/5;html+=`<line x1="${X(x)}" x2="${X(x)}" y1="${T}" y2="${H-B}" stroke="#dce2d8" stroke-dasharray="3 5"/><text x="${X(x)}" y="${H-B+23}" text-anchor="middle">${x.toFixed(2)}</text>`;}
 for(let i=0;i<=5;i++){let y=ymin+(ymax-ymin)*i/5;html+=`<line x1="${L}" x2="${W-R}" y1="${Y(y)}" y2="${Y(y)}" stroke="#dce2d8" stroke-dasharray="3 5"/><text x="${L-12}" y="${Y(y)+4}" text-anchor="end">${y.toFixed(1)}</text>`;}
 html+=`<path d="M${L} ${T}V${H-B}H${W-R}" fill="none" stroke="#7e9486"/><text x="${W/2}" y="${H-7}" text-anchor="middle">整車重量 kg · 越輕越靠左</text><text x="${L+14}" y="${H-B-15}" style="font-size:12px;fill:#32786d">↙ 輕 / 低風阻</text>`;
 const occupied=[];
 plotted.forEach((d,i)=>{
  const x=X(d.weight),y=Y(value(d)),c=colors[d.cohort],err=errs[i];
  if(err)html+=`<path d="M${x} ${Y(value(d)-err)}V${Y(value(d)+err)}m-4 0h8M${x-4} ${Y(value(d)-err)}h8" stroke="${c}" fill="none" opacity=".55"/>`;
  html+=`<g class="point" data-point="${esc(d.id)}" tabindex="0" role="button" aria-label="${esc(d.model)}，${fmt(d.weight)} kg，${fmt(value(d))} W"><title>${esc(d.model)} | ${esc(d.spec)} | ${fmt(d.weight)} kg | ${fmt(value(d))} W | ${esc(d.weightNote)}</title><circle class="halo" cx="${x}" cy="${y}" r="11" fill="none" stroke="${c}" opacity="${d.id===selected?1:0}"/><circle cx="${x}" cy="${y}" r="6" fill="${c}" stroke="#fffef9" stroke-width="1.5"/></g>`;
  if($('labels').checked){const tw=d.short.length*6.3;let candidates=[[10,-11],[10,19],[-tw-10,-11],[-tw-10,20],[10,-27],[-tw-10,-27],[10,34]];const pos=candidates.find(([dx,dy])=>x+dx>=L&&x+dx+tw<W-R&&y+dy>T&&y+dy<H-B-5&&!occupied.some(o=>x+dx<o.x+o.w+3&&x+dx+tw>o.x-3&&y+dy-11<o.y+3&&y+dy>o.y-11));if(pos){const[dx,dy]=pos;occupied.push({x:x+dx,y:y+dy,w:tw});html+=`<text x="${x+dx}" y="${y+dy}" pointer-events="none" style="font-size:11px;fill:${c}">${esc(d.short)}</text>`;}}
 });
 if(scenario)html+=`<g><title>Reacto 台灣 7.50 kg 情境；沿用另一配置風阻，不是實測點</title><path d="M${X(7.5)} ${Y(value(scenario))}H${X(scenario.weight)}" stroke="${colors.cn25}" stroke-dasharray="3 3"/><circle cx="${X(7.5)}" cy="${Y(value(scenario))}" r="7" fill="#fffef9" stroke="${colors.cn25}" stroke-width="2"/><text x="${X(7.5)+10}" y="${Y(value(scenario))+26}" style="fill:${colors.cn25}">Reacto 7.50 kg 情境</text></g>`;
 panel.innerHTML+=html+'</svg>';$('charts').append(panel);
 panel.querySelectorAll('[data-point]').forEach(p=>{const d=plotted.find(d=>d.id===p.dataset.point);p.addEventListener('pointerenter',()=>{if(!lock)select(d);});p.addEventListener('focus',()=>select(d));p.addEventListener('click',()=>select(d,true));p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(d,true);}});});
}
function sorted(ds){const m=metric();return [...ds].sort((a,b)=>{const get=d=>sort==='raw'?d.raw[m]:sort==='saving'?d.saving[m]:sort==='aligned'?alignedPower(d,m,data.baseline2025):d[sort];let av=get(a),bv=get(b);if(av==null)return bv==null?0:1;if(bv==null)return -1;return (typeof av==='string'?av.localeCompare(bv):(av-bv))*direction;});}
function renderTable(ds){const m=metric();$('rows').innerHTML=sorted(ds).map(d=>`<tr data-id="${esc(d.id)}" class="${d.id===selected?'selected':''}"><td><button class="row-select" style="border:0;background:none;padding:0;text-align:left;font-size:inherit;font-weight:600">${esc(d.model)}</button><span class="row-sub">${esc(cohortNames[d.cohort])}</span></td><td>${fmt(d.weight)}</td><td>${fmt(d.raw[m])}</td><td>${fmt(d.saving[m])}</td><td>${fmt(alignedPower(d,m,data.baseline2025))}</td><td>${esc(d.spec)}<span class="row-sub">${esc(d.weightNote)}</span></td><td><a href="${esc(source(d.source).url)}" target="_blank" rel="noopener">測試 ↗</a><br><a href="${esc(d.weightSource)}" target="_blank" rel="noopener">重量 ↗</a></td></tr>`).join('');$('rows').querySelectorAll('tr').forEach(tr=>tr.addEventListener('click',e=>{if(e.target.closest('a'))return;lock=true;select(ds.find(d=>d.id===tr.dataset.id));}));}
function download(){const m=metric(),rows=sorted(records()).map(d=>({id:d.id,model:d.model,cohort:d.cohort,metric:m,speed_kmh:d.cohort==='tour26'?45:40,weight_kg:d.weight,weight_note:d.weightNote,weight_source:d.weightSource,raw_W:d.raw[m],weighted_saving_W:d.saving[m],aligned_equivalent_W:alignedPower(d,m,data.baseline2025),spec:d.spec,source:source(d.source).url,saving_source:d.savingSource[m]?source(d.savingSource[m]).url:'',note:d.note}));if(!rows.length)return;const blob=new Blob(['\uFEFF'+csvText(rows)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`bike-performance-${mode()}-${m}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
start().catch(error=>{$('cohort-note').textContent='無法載入資料。請重新整理，或由 GitHub 下載完整資料。';console.error(error);});
