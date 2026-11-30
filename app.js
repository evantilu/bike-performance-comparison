import { readRange, inRange, clippedRange } from './selection.js?v=d6d541faf4b6';
import { alignedPower, visibleValue, csvText, plottedWeight, accessoryGrams } from './model.js?v=ccc35fff841b';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Number.isFinite(n) ? n.toFixed(2) : '—';
const colors={cn24:'var(--cohort-cn24)',cn25:'var(--cohort-cn25)',cn26:'var(--cohort-cn26)',tour26:'var(--cohort-tour26)',tour25:'var(--cohort-tour25)',tourArchive:'var(--cohort-tour26)'};
const cohortNames={cn24:'CN 2024 · 重新加權',cn25:'CN 2025',cn26:'CN 2026 · 各測試日',tour26:'TOUR 2026 · 同批',tour25:'TOUR 2025 · 13 車專題',tourArchive:'TOUR · 歷年個別測試'};
let data, selected='reacto', sort='aligned', direction=1;
let lock=false;
let selectionPainters=[], brushing=false;
const rangeKeys=['xmin','xmax','ymin','ymax'];
async function start(){
 const response=await fetch('./data.json',{cache:'no-cache'}); if(!response.ok) throw new Error('資料載入失敗');
 data=await response.json();
 $('coverage-count').textContent=`收錄 ${data.records.length} 筆受測配置，其中 ${data.records.filter(d=>Number.isFinite(d.weight)).length} 筆有重量可作散點。同款不同配置分列，非市場全部車款。`;
 $('source-list').innerHTML=data.sources.map(s=>`<article class="source"><div><h3>${esc(s.title)}</h3><small>${esc(s.kind)}</small><a class="source-url" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a></div><p>${esc(s.method)}</p></article>`).join('');
 $('coverage').innerHTML=data.coverage.map(s=>`<p><b>${esc(s.model)} · ${esc(s.status)}</b><br>${esc(s.detail)} <a href="${esc(s.url)}" target="_blank" rel="noopener">核對原文 ↗</a></p>`).join('');
 for(const id of ['dataset','metric','weight-mode','search','labels','errors','tw']) $(id).addEventListener(id==='search'?'input':'change',()=>{lock=false;if(id==='dataset'||id==='metric'||id==='weight-mode')clearRange(false);render();});
 document.querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>{direction=sort===b.dataset.sort?-direction:1;sort=b.dataset.sort;renderTable(records());updateRange();}));
 $('download').addEventListener('click',download);
 for(const key of rangeKeys)$('range-'+key).addEventListener('input',updateRange);
 $('clear-range').addEventListener('click',()=>clearRange());
 $('brush-toggle').checked=window.matchMedia('(pointer:fine)').matches;
 $('brush-toggle').addEventListener('change',()=>document.querySelectorAll('#charts svg').forEach(svg=>svg.classList.toggle('brush-enabled',$('brush-toggle').checked)));
 render();
}
function currentRange(){return readRange(Object.fromEntries(rangeKeys.map(key=>[key,$('range-'+key).value])));}
function clearRange(update=true){for(const key of rangeKeys)$('range-'+key).value='';if(update)updateRange();}
function updateRange(){
 const range=currentRange();
 for(const paint of selectionPainters)paint(range);
 const ds=records(),points=ds.filter(d=>Number.isFinite(weight(d))&&Number.isFinite(value(d)));
 const matched=points.filter(d=>inRange(weight(d),value(d),range));
 $('range-status').classList.toggle('range-error',!range.valid);
 $('range-status').textContent=!range.valid?'下限不得大於上限，且須為有效數字。':range.active?`範圍內 ${matched.length} / ${points.length} 筆受測紀錄（含邊界）。${$('tw').checked?'參考重量情境不計入筆數。':''}`:'可只設定其中一軸；空白表示不限。切換資料組、配置或重量模式會清除範圍。';
 document.querySelectorAll('#rows tr').forEach(row=>{const d=ds.find(d=>d.id===row.dataset.id);row.classList.toggle('range-match',!!d&&inRange(weight(d),value(d),range));});
}
function weight(d){return plottedWeight(d,$('weight-mode').value);}
function weightText(d){return ($('weight-mode').value==='normalized'&&accessoryGrams(d)>0?'≈':'')+fmt(weight(d));}
function testUrl(d){return d.testUrl||source(d.source).url;}
function savingUrl(d,m){const id=d.savingSource[m];return id?.startsWith('combined-')?source('cn25').url+'#section-2024-and-2025-tests-combined':id?source(id).url:'';}
function metric(){return $('metric').value;}
function mode(){return $('dataset').value;}
function records(){const q=$('search').value.trim().toLocaleLowerCase();return data.records.filter(d=>(mode()==='aligned'?!d.cohort.startsWith('tour'):d.cohort===mode())&&`${d.model} ${d.spec}`.toLocaleLowerCase().includes(q));}
function value(d){return visibleValue(d,metric(),mode(),data.baseline2025);}
function source(id){return data.sources.find(s=>s.id===id);}
function select(d,shouldLock=false){if(shouldLock)lock=!lock||selected!==d.id;selected=d.id;detail(d);document.querySelectorAll('[data-point]').forEach(p=>p.querySelector('.halo')?.setAttribute('opacity',p.dataset.point===selected?'1':'0'));document.querySelectorAll('#rows tr').forEach(tr=>tr.classList.toggle('selected',tr.dataset.id===selected));}
function detail(d){
 const m=metric(),raw=d.raw[m],saving=d.saving[m],aligned=alignedPower(d,m,data.baseline2025);
 $('detail').innerHTML=`<span class="eyebrow">${esc(d.cohort.startsWith('tour')?'TOUR / 45 KM/H':`CYCLINGNEWS / ${d.year} / 40 KM/H`)}</span><h3>${esc(d.model)}</h3><p>${esc(d.spec)}</p><div class="detail-values"><div><small>${$('weight-mode').value==='raw'?'原始重量':'標準化重量'}</small><strong>${weightText(d)}</strong> <span>kg</span></div><div><small>${mode()==='aligned'?'校正等效':'原始風阻'}</small><strong>${fmt(mode()==='aligned'?aligned:raw)}</strong> <span>W</span></div><div><small>原始風阻</small><strong>${fmt(raw)}</strong> <span>W</span></div><div><small>加權省瓦</small><strong>${fmt(saving)}</strong> <span>W</span></div></div>${Number.isFinite(d.weight)?`<p>原始 ${fmt(d.weight)} kg − 配件 ${accessoryGrams(d)} g = 標準化 ${fmt(plottedWeight(d))} kg。</p>`:'<p>同配置重量未核實；僅列出空力數據。</p>'}<p>${esc(d.weightAdjustment?.note||'')}</p>${d.weightAdjustment?.items?.length?`<p>${d.weightAdjustment.items.map(i=>`${esc(i.label)}：估 ${i.grams} g`).join('<br>')}</p><details class="deduction-details"><summary>扣重估計依據</summary>${d.weightAdjustment.items.map(i=>`<p>${esc(i.label)}：${esc(i.reason)}${i.reference?` <a href="${esc(i.reference)}" target="_blank" rel="noopener">參考規格 ↗</a>`:''}</p>`).join('')}</details>`:''}<p><b>${esc(d.weightKind)}</b><br>${esc(d.weightNote)}</p><p>${esc(d.rawProvenance)}</p>${d.savingProvenance?.[m]?'<p>本配置省瓦數為依原文原配值及換輪差值計算。</p>':''}${d.note?`<p><b>資料註記</b><br>${esc(d.note)}</p>`:''}${mode()==='aligned'&&aligned!==null?`<p>等效值 = ${fmt(data.baseline2025[m])} − ${fmt(saving)} W。此為基準校正等效值，非當日實測功率。</p>`:''}<p>本配置重複性：${Number.isFinite(d.error[m])?'±'+fmt(d.error[m])+' W':'未提供'}。跨日差值的整體不確定性可能更大。</p><div class="mini"><a href="${esc(testUrl(d))}" target="_blank" rel="noopener">對應測試文章 ↗</a>　<a href="${esc(d.weightSource)}" target="_blank" rel="noopener">重量來源 ↗</a>${d.savingSource[m]?`　<a href="${esc(savingUrl(d,m))}" target="_blank" rel="noopener">省瓦文章 ↗</a>`:''}</div>`;
}
function render(){
 const ds=records(), m=metric(), currentMode=mode();
 const notes={aligned:'以 2025 基準功率減各次測試的加權省瓦，表示跨年校正等效值。2024 採原作者重新加權資料；2026 採各次測試相對基準值。顏色區分測試批次。各筆重量的附件與配置條件不同。',cn24:'40 km/h，七個偏航角等權平均。重量含踏板及水壺架。加權省瓦欄採原作者 2025 重新加權結果，與本圖原始功率的計算口徑不同。',cn25:'40 km/h，偏航角加權。統一輪組測試為純車配置，使用 ENVE SES 4.5 與 28 mm GP5000 S TR；基準 Émonda 未接受該輪組測試。',cn26:'各次測試的當日絕對功率尚未核實，僅列出已核實的省瓦及重量。選擇「跨年基準校正」可查看等效功率。',tour26:'45 km/h，活動腿部模型、不含上半身。四車為同批原裝配置測試，與 Cyclingnews 的功率不直接比較。',tour25:'TOUR 2025 十三車比較專題，45 km/h、活動腿部模型。原裝配置不同，與 Cyclingnews 分組比較。',tourArchive:'TOUR 不同日期個別測試，45 km/h、活動腿部模型。保留來源功率，未校正跨日差異；配置與測試年份詳見逐筆資料。'};
 $('cohort-note').textContent=notes[currentMode];
 $('count').title=`全資料庫 ${data.records.length} 筆受測紀錄；非所有市售車款。`;
 $('weight-note').textContent=$('weight-mode').value==='raw'?'目前使用扣除前的原始重量；各筆附件口徑不同。':'目前使用標準化估計（≈）：未知型號踏板一對估 230 g、未知輕量碳架兩個估 30 g；原文指定 Vico Carbon 的架估兩個 50 g。配件是否包含不明者維持原重。重量缺值的空力紀錄僅列入表格。';
 const groups=[...new Set(ds.map(d=>d.cohort))];
 $('legend').innerHTML=groups.map(g=>`<span><i style="background:${colors[g]}"></i>${esc(currentMode==='cn24'?'CN 2024 · 原始等權':cohortNames[g])}</span>`).join('')+($('tw').checked?'<span>○ 參考重量情境（非實測）</span>':'');
 const pts=ds.filter(d=>Number.isFinite(value(d))&&Number.isFinite(weight(d)));
 $('count').textContent=`${ds.length} 筆紀錄 / ${pts.length} 筆圖表資料`;
 $('charts').innerHTML='';selectionPainters=[];
 if(currentMode==='cn26'){
  for(const d of ds) chart([d],`${d.model} · 獨立測試日`);
 }else chart(ds,'');
 $('empty').hidden=ds.some(d=>Number.isFinite(d.raw[m])||Number.isFinite(d.saving[m]));
 renderTable(ds);updateRange();
 const d=ds.find(d=>d.id===selected)||ds[0];if(d)select(d);else $('detail').innerHTML='<h3>無符合紀錄</h3><p>請清除搜尋或選擇其他資料組。</p>';
}
function chart(ds,title){
 const plotted=ds.filter(d=>Number.isFinite(value(d))&&Number.isFinite(weight(d)));
 const panel=document.createElement('div');panel.className='chart-panel';
 if(title){const h=document.createElement('h3');h.textContent=title;panel.append(h);}
 if(!plotted.length){const p=document.createElement('p');p.className='notice';p.textContent='此配置無已核實的原始功率。省瓦數據見表格或跨年校正圖；未核實同配置重量者暫不繪點。';panel.append(p);$('charts').append(panel);return;}
 const W=820,H=520,L=64,R=25,T=38,B=59,pw=W-L-R,ph=H-T-B;
 const scenario=$('tw').checked&&plotted.find(d=>d.id==='reacto');
 let xs=plotted.map(d=>weight(d));if(scenario)xs.push(7.5);
 const errs=plotted.map(d=>$('errors').checked?(d.error[metric()]||0):0);
 const ys=plotted.map(value),xmin=Math.floor((Math.min(...xs)-.14)*10)/10,xmax=Math.ceil((Math.max(...xs)+.14)*10)/10;
 let ymin=Math.min(...ys.map((y,i)=>y-errs[i])),ymax=Math.max(...ys.map((y,i)=>y+errs[i]));const pad=Math.max((ymax-ymin)*.18,1.5);ymin-=pad;ymax+=pad;
 const X=x=>L+(x-xmin)/(xmax-xmin)*pw,Y=y=>T+(ymax-y)/(ymax-ymin)*ph;
 let html=`<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(title||'整車重量與空氣阻力散點圖')}" xmlns="http://www.w3.org/2000/svg"><text x="${L}" y="17">${mode()==='aligned'?'校正等效風阻':'原始風阻'} W · ${mode().startsWith('tour')?'45':'40'} km/h</text>`;
 for(let i=0;i<=5;i++){let x=xmin+(xmax-xmin)*i/5;html+=`<line x1="${X(x)}" x2="${X(x)}" y1="${T}" y2="${H-B}" stroke="var(--grid)" stroke-dasharray="3 5"/><text x="${X(x)}" y="${H-B+23}" text-anchor="middle">${x.toFixed(2)}</text>`;}
 for(let i=0;i<=5;i++){let y=ymin+(ymax-ymin)*i/5;html+=`<line x1="${L}" x2="${W-R}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--grid)" stroke-dasharray="3 5"/><text x="${L-12}" y="${Y(y)+4}" text-anchor="end">${y.toFixed(1)}</text>`;}
 html+=`<path d="M${L} ${T}V${H-B}H${W-R}" fill="none" stroke="var(--axis)"/><text x="${W/2}" y="${H-7}" text-anchor="middle">${$('weight-mode').value==='raw'?'原始':'標準化估計'}重量 kg</text>`;
 html+=`<rect class="range-shade" pointer-events="none" visibility="hidden" fill="var(--range-color)" fill-opacity=".12" stroke="var(--range-color)" stroke-opacity=".8" stroke-width="1.2"/>`;
 const occupied=[];
 plotted.forEach((d,i)=>{
  const x=X(weight(d)),y=Y(value(d)),c=colors[d.cohort],err=errs[i];
  if(err)html+=`<path d="M${x} ${Y(value(d)-err)}V${Y(value(d)+err)}m-4 0h8M${x-4} ${Y(value(d)-err)}h8" stroke="${c}" fill="none" opacity=".8"/>`;
  html+=`<g class="point" data-point="${esc(d.id)}" tabindex="0" role="button" aria-label="${esc(d.model)}，${weightText(d)} kg，${fmt(value(d))} W"><title>${esc(d.model)} | ${esc(d.spec)} | ${weightText(d)} kg | ${fmt(value(d))} W | ${esc(d.weightNote)}</title><circle class="range-ring" cx="${x}" cy="${y}" r="9" fill="none" stroke="var(--range-color)" stroke-width="1.5" visibility="hidden"/><circle class="halo" cx="${x}" cy="${y}" r="11" fill="none" stroke="${c}" opacity="${d.id===selected?1:0}"/><circle cx="${x}" cy="${y}" r="6" fill="${c}" stroke="var(--paper)" stroke-width="1.5"/></g>`;
  if($('labels').checked){const tw=d.short.length*6.8;let candidates=[[10,-11],[10,19],[-tw-10,-11],[-tw-10,20],[10,-27],[-tw-10,-27],[10,34]];const pos=candidates.find(([dx,dy])=>x+dx>=L&&x+dx+tw<W-R&&y+dy>T&&y+dy<H-B-5&&!occupied.some(o=>x+dx<o.x+o.w+3&&x+dx+tw>o.x-3&&y+dy-11<o.y+3&&y+dy>o.y-11));if(pos){const[dx,dy]=pos;occupied.push({x:x+dx,y:y+dy,w:tw});html+=`<text x="${x+dx}" y="${y+dy}" pointer-events="none" style="font-size:12px;fill:${c}">${esc(d.short)}</text>`;}}
 });
 if(scenario)html+=`<g><title>Reacto 台灣 7.50 kg 情境；沿用另一配置風阻，不是實測點</title><path d="M${X(7.5)} ${Y(value(scenario))}H${X(weight(scenario))}" stroke="${colors.cn25}" stroke-dasharray="3 3"/><circle cx="${X(7.5)}" cy="${Y(value(scenario))}" r="7" fill="var(--paper)" stroke="${colors.cn25}" stroke-width="2"/><text x="${X(7.5)+10}" y="${Y(value(scenario))+26}" style="fill:${colors.cn25}">Reacto 7.50 kg 情境</text></g>`;
 panel.innerHTML+=html+'</svg>';$('charts').append(panel);
 const svg=panel.querySelector('svg');
 svg.classList.toggle('brush-enabled',$('brush-toggle').checked);
 const shade=svg.querySelector('.range-shade');
 selectionPainters.push(range=>{
  const area=clippedRange(range,{xmin,xmax,ymin,ymax});
  shade.setAttribute('visibility',area?'visible':'hidden');
  if(area){shade.setAttribute('x',X(area.xmin));shade.setAttribute('y',Y(area.ymax));shade.setAttribute('width',Math.max(.8,X(area.xmax)-X(area.xmin)));shade.setAttribute('height',Math.max(.8,Y(area.ymin)-Y(area.ymax)));}
  for(const point of svg.querySelectorAll('[data-point]')){const d=plotted.find(d=>d.id===point.dataset.point);point.querySelector('.range-ring').setAttribute('visibility',inRange(weight(d),value(d),range)?'visible':'hidden');}
 });
 let drag=null;
 const location=e=>{const matrix=svg.getScreenCTM();if(!matrix)return null;const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());return {x:Math.max(L,Math.min(W-R,point.x)),y:Math.max(T,Math.min(H-B,point.y)),inside:point.x>=L&&point.x<=W-R&&point.y>=T&&point.y<=H-B};};
 const dragRange=point=>{
  const x1=xmin+(drag.start.x-L)/pw*(xmax-xmin),x2=xmin+(point.x-L)/pw*(xmax-xmin);
  const y1=ymax-(drag.start.y-T)/ph*(ymax-ymin),y2=ymax-(point.y-T)/ph*(ymax-ymin);
  const bounds={xmin:Math.floor(Math.min(x1,x2)*100)/100,xmax:Math.ceil(Math.max(x1,x2)*100)/100,ymin:Math.floor(Math.min(y1,y2)*100)/100,ymax:Math.ceil(Math.max(y1,y2)*100)/100};
  for(const key of rangeKeys)$('range-'+key).value=bounds[key].toFixed(2);
  updateRange();
 };
 svg.addEventListener('pointerdown',e=>{
  if(!$('brush-toggle').checked||e.button!==0||e.target.closest('.point'))return;
  const start=location(e);if(!start?.inside)return;
  e.preventDefault();drag={start,id:e.pointerId,previous:rangeKeys.map(key=>$('range-'+key).value),moved:false};brushing=true;svg.setPointerCapture(e.pointerId);
 });
 svg.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const point=location(e);if(!point)return;if(Math.hypot(point.x-drag.start.x,point.y-drag.start.y)>4)drag.moved=true;if(drag.moved)dragRange(point);});
 svg.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const point=location(e);if(drag.moved&&point)dragRange(point);svg.releasePointerCapture(e.pointerId);drag=null;brushing=false;});
 const cancelDrag=()=>{if(!drag)return;rangeKeys.forEach((key,i)=>$('range-'+key).value=drag.previous[i]);drag=null;brushing=false;updateRange();};
 svg.addEventListener('pointercancel',cancelDrag);svg.addEventListener('lostpointercapture',cancelDrag);
 svg.addEventListener('keydown',e=>{if(e.key==='Escape')cancelDrag();});
 panel.querySelectorAll('[data-point]').forEach(p=>{const d=plotted.find(d=>d.id===p.dataset.point);p.addEventListener('pointerenter',()=>{if(!lock&&!brushing)select(d);});p.addEventListener('focus',()=>select(d));p.addEventListener('click',()=>select(d,true));p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(d,true);}});});
}
function sorted(ds){const m=metric();return [...ds].sort((a,b)=>{const get=d=>sort==='raw'?d.raw[m]:sort==='saving'?d.saving[m]:sort==='aligned'?alignedPower(d,m,data.baseline2025):sort==='weight'?weight(d):d[sort];let av=get(a),bv=get(b);if(av==null)return bv==null?0:1;if(bv==null)return -1;return (typeof av==='string'?av.localeCompare(bv):(av-bv))*direction;});}
function renderTable(ds){const m=metric();$('rows').innerHTML=sorted(ds).map(d=>`<tr data-id="${esc(d.id)}" class="${d.id===selected?'selected':''}"><td><button class="row-select" style="border:0;background:none;padding:0;text-align:left;font-size:inherit;font-weight:600">${esc(d.model)}</button><span class="row-sub">${esc(cohortNames[d.cohort])}</span></td><td>${weightText(d)}<span class="row-sub">${!Number.isFinite(d.weight)?'同配置重量未核實':d.weightAdjustment?.status==='unknown'?'附件不明・維持原重':accessoryGrams(d)>0?'估計扣 '+accessoryGrams(d)+' g':'無已知配件扣重'}</span></td><td>${fmt(d.weight)}</td><td>${fmt(d.raw[m])}</td><td>${fmt(d.saving[m])}</td><td>${fmt(alignedPower(d,m,data.baseline2025))}</td><td>${esc(d.spec)}<span class="row-sub">${esc(d.weightNote)}</span></td><td><a href="${esc(testUrl(d))}" target="_blank" rel="noopener">測試文章 ↗</a><br><a href="${esc(d.weightSource)}" target="_blank" rel="noopener">重量 ↗</a></td></tr>`).join('');$('rows').querySelectorAll('tr').forEach(tr=>tr.addEventListener('click',e=>{if(e.target.closest('a'))return;lock=true;select(ds.find(d=>d.id===tr.dataset.id));}));}
function download(){const m=metric(),rows=sorted(records()).map(d=>({id:d.id,model:d.model,cohort:d.cohort,metric:m,speed_kmh:d.cohort.startsWith('tour')?45:40,weight_mode:$('weight-mode').value,weight_kg:weight(d),raw_weight_kg:d.weight,accessory_estimate_g:accessoryGrams(d),weight_adjustment:d.weightAdjustment?.note,weight_note:d.weightNote,weight_source:d.weightSource,raw_W:d.raw[m],weighted_saving_W:d.saving[m],aligned_equivalent_W:alignedPower(d,m,data.baseline2025),spec:d.spec,source:testUrl(d),saving_source:savingUrl(d,m),note:d.note}));if(!rows.length)return;const blob=new Blob(['\uFEFF'+csvText(rows)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`bike-performance-${mode()}-${m}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
start().catch(error=>{$('cohort-note').textContent='無法載入資料。請重新整理，或由 GitHub 下載完整資料。';console.error(error);});
