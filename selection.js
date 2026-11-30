export function readRange(values){
 const result={active:false,valid:true,xmin:-Infinity,xmax:Infinity,ymin:-Infinity,ymax:Infinity};
 for(const key of ['xmin','xmax','ymin','ymax']){
  const text=String(values[key]??'').trim();
  if(!text)continue;
  result.active=true;
  const value=Number(text);
  if(!Number.isFinite(value)){result.valid=false;continue;}
  result[key]=value;
 }
 if(result.xmin>result.xmax||result.ymin>result.ymax)result.valid=false;
 return result;
}
export function inRange(x,y,range){
 return range.active&&range.valid&&Number.isFinite(x)&&Number.isFinite(y)&&x>=range.xmin&&x<=range.xmax&&y>=range.ymin&&y<=range.ymax;
}
export function clippedRange(range,extent){
 if(!range.active||!range.valid)return null;
 const result={xmin:Math.max(range.xmin,extent.xmin),xmax:Math.min(range.xmax,extent.xmax),ymin:Math.max(range.ymin,extent.ymin),ymax:Math.min(range.ymax,extent.ymax)};
 return result.xmin<=result.xmax&&result.ymin<=result.ymax?result:null;
}
