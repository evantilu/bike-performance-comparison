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
 for(const d of data.records){assert.ok(sources.has(d.source));assert.match(d.weightSource,/^https:\/\//);assert.ok(d.weight>5&&d.weight<12);for(const id of Object.values(d.savingSource))assert.ok(sources.has(id));for(const m of ['rider','bike','wheels']){assert.ok(d.raw[m]===null||d.raw[m]>0);if(d.error[m]!=null)assert.ok(d.error[m]>0);}}
 assert.equal(data.records.find(d=>d.id==='reacto').weight,7.8);
 assert.equal(data.records.find(d=>d.id==='tour-factor').raw.rider,202.3);
});
test('CSV preserves quotes, newlines, zeros and formula-like model names safely',()=>{
 assert.equal(csvText([{model:'A,"B"\nC',raw:0,missing:null}]),'"model","raw","missing"\r\n"A,""B""\nC","0",""');
 assert.ok(csvText([{model:'=1+1'}]).includes("'=1+1"));
});
