export function alignedPower(record,metric,baseline){
 if(record.cohort.startsWith('tour')||!Number.isFinite(record.saving[metric])) return null;
 return Math.round((baseline[metric]-record.saving[metric])*100)/100;
}
export function visibleValue(record,metric,mode,baseline){
 return mode==='aligned'?alignedPower(record,metric,baseline):(record.raw[metric]??null);
}
export function csvText(rows){
 if(!rows.length)return '';
 const keys=Object.keys(rows[0]);
 // Neutralize spreadsheet formula interpretation in exported text cells.
 const quote=value=>{let s=String(value??'');if(typeof value==='string'&&/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return [keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(quote).join(',')).join('\r\n');
}
export function accessoryGrams(record){
 return (record.weightAdjustment?.items??[]).reduce((sum,item)=>sum+item.grams,0);
}
export function plottedWeight(record,mode='normalized'){
 if(!Number.isFinite(record.weight))return null;
 return mode==='raw'?record.weight:Math.round((record.weight-accessoryGrams(record)/1000)*10000)/10000;
}
