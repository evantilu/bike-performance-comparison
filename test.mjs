import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alignedPower,visibleValue,csvText } from './model.js';
const data=JSON.parse(readFileSync(new URL('./data.json',import.meta.url)));
test('LOOK correction preserves raw data and uses reweighted publisher savings',()=>{
 const look=data.records.find(d=>d.id==='look2');
 assert.equal(look.raw.rider,286.29);
 assert.equal(look.saving.rider,16.75);
 assert.equal(alignedPower(look,'rider',data.baseline2025),283.95);
 assert.equal(alignedPower(look,'bike',data.baseline2025),77.67);
 assert.notEqual(alignedPower(look,'rider',data.baseline2025),282.32);
 assert.equal(visibleValue(look,'rider','cn24',data.baseline2025),286.29);
});
test('incompatible cohorts and missing observations never become calibrated or zero',()=>{
 for(const d of data.records.filter(d=>d.cohort==='tour26'))for(const m of ['rider','bike','wheels'])assert.equal(alignedPower(d,m,data.baseline2025),null);
 const look3=data.records.find(d=>d.id==='look3');assert.equal(visibleValue(look3,'rider','cn26',data.baseline2025),null);
 assert.equal(alignedPower(look3,'wheels',data.baseline2025),null);
 assert.equal(alignedPower(data.records.find(d=>d.id==='melee2'),'rider',data.baseline2025),274.79);
});
test('records have unique ids, source provenance and plausible units',()=>{
 assert.equal(new Set(data.records.map(d=>d.id)).size,data.records.length);
 const sources=new Set(data.sources.map(s=>s.id));
 for(const d of data.records){assert.ok(sources.has(d.source));assert.match(d.weightSource,/^https:\/\//);assert.ok(d.weight===null||(d.weight>5&&d.weight<12));for(const id of Object.values(d.savingSource))assert.ok(sources.has(id));for(const m of ['rider','bike','wheels']){assert.ok(d.raw[m]===null||d.raw[m]>0);if(d.error[m]!=null)assert.ok(d.error[m]>0);}}
 assert.equal(data.records.find(d=>d.id==='reacto').weight,7.8);
 assert.equal(data.records.find(d=>d.id==='tour-factor').raw.rider,202.3);
});
test('CSV preserves quotes, newlines, zeros and formula-like model names safely',()=>{
 assert.equal(csvText([{model:'A,"B"\nC',raw:0,missing:null}]),'"model","raw","missing"\r\n"A,""B""\nC","0",""');
 assert.ok(csvText([{model:'=1+1'}]).includes("'=1+1"));
});

test('range selection supports each axis independently, inclusive boundaries and missing values',async()=>{
 const {readRange,inRange,clippedRange}=await import('./selection.js');
 const xOnly=readRange({xmin:'7.5',xmax:'7.8'});
 assert.equal(inRange(7.5,280,xOnly),true);
 assert.equal(inRange(7.8,999,xOnly),true);
 assert.equal(inRange(7.81,280,xOnly),false);
 assert.equal(inRange(null,280,xOnly),false);
 const both=readRange({xmin:'7.5',xmax:'7.8',ymin:'280',ymax:'282'});
 assert.equal(inRange(7.8,282,both),true);
 assert.equal(inRange(7.8,282.01,both),false);
 assert.equal(inRange(7.7,280,readRange({})),false);
 assert.deepEqual(clippedRange(xOnly,{xmin:6,xmax:9,ymin:270,ymax:290}),{xmin:7.5,xmax:7.8,ymin:270,ymax:290});
 assert.equal(clippedRange(readRange({xmin:10}),{xmin:6,xmax:9,ymin:270,ymax:290}),null);
});
test('invalid or reversed range has no selected points',async()=>{
 const {readRange,inRange,clippedRange}=await import('./selection.js');
 for(const values of [{xmin:8,xmax:7},{ymin:290,ymax:280},{xmin:'bad'},{ymax:Infinity}]){
  const range=readRange(values);assert.equal(range.valid,false);assert.equal(inRange(7.5,285,range),false);
  assert.equal(clippedRange(range,{xmin:6,xmax:9,ymin:270,ymax:290}),null);
 }
});

test('weight normalization preserves raw weight, deducts only listed accessories, and keeps unknowns',async()=>{
 const {plottedWeight,accessoryGrams}=await import('./model.js');
 const s5=data.records.find(d=>d.id==='s54');assert.equal(plottedWeight(s5,'raw'),8.5);assert.equal(accessoryGrams(s5),280);assert.equal(plottedWeight(s5),8.22);
 const ad9=data.records.find(d=>d.id==='ad9');assert.equal(accessoryGrams(ad9),300);assert.equal(plottedWeight(ad9),7.49);
 const unknown=data.records.find(d=>d.id==='reacto');assert.equal(plottedWeight(unknown),unknown.weight);
 const missing=data.records.find(d=>d.id==='melee1');assert.equal(plottedWeight(missing),null);
 for(const r of data.records){if(r.cohort.startsWith('tour'))assert.equal(alignedPower(r,'rider',data.baseline2025),null);if(r.weight!==null)assert.ok(plottedWeight(r)>5);}
});
