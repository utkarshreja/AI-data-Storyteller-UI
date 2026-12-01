import Papa from 'papaparse';
import type { Dataset } from './models';
import { validateFile } from '@/components/analyzer/types';
export function parseCSV(text:string):Dataset {
 const result=Papa.parse<Record<string,string>>(text,{header:true,skipEmptyLines:'greedy'});
 if(result.errors.some(e=>e.type==='Quotes'))throw new Error('CSV contains an unclosed quoted value.');
 const columns=result.meta.fields ?? []; if(!columns.length)throw new Error('No columns found.');
 return {columns,rows:result.data.map(row=>Object.fromEntries(columns.map(c=>[c,row[c]?.trim()??null])))};
}
export function numberValue(value:unknown):number|null { if(value===null||value===undefined||String(value).trim()==='')return null;const n=Number(String(value).replace(/,/g,''));return Number.isFinite(n)?n:null; }
export function profile(dataset:Dataset){
 const {rows,columns}=dataset;
 const duplicates=rows.length-new Set(rows.map(r=>JSON.stringify(columns.map(c=>r[c]??null)))).size;
 const fields=columns.map(name=>{const values=rows.map(r=>r[name]); const present=values.filter(v=>v!==null&&v!==undefined&&String(v).trim()!=='');const numbers=present.map(numberValue).filter((n):n is number=>n!==null); const numeric=present.length>0&&numbers.length===present.length;const mean=numbers.length?numbers.reduce((a,b)=>a+b,0)/numbers.length:0;const deviation=numbers.length?Math.sqrt(numbers.reduce((a,b)=>a+(b-mean)**2,0)/numbers.length):0;
 return {name,type:numeric?'number':present.length&&present.every(v=>!Number.isNaN(Date.parse(String(v)))&&/[-/]/.test(String(v)))?'date':'text',missing:rows.length-present.length,unique:new Set(present).size,min:numeric?Math.min(...numbers):null,max:numeric?Math.max(...numbers):null,mean:numeric?mean:null,anomalies:numeric&&deviation>0?rows.flatMap((row,i)=>{const n=numberValue(row[name]);return n!==null&&Math.abs(n-mean)>3*deviation?[{row:i+1,value:n}]:[]}):[],inconsistent:present.filter(v=>typeof v==='string'&&v!==v.trim()).length};});
 return {rows:rows.length,columns:columns.length,duplicates,fields,missing:fields.reduce((sum,f)=>sum+f.missing,0),anomalies:fields.reduce((sum,f)=>sum+f.anomalies.length,0)};
}
export function cleanDataset(dataset:Dataset,{duplicates,trim,emptyRows}:{duplicates:boolean;trim:boolean;emptyRows:boolean}):Dataset {
 const seen=new Set<string>();return {columns:dataset.columns,rows:dataset.rows.map(row=>Object.fromEntries(dataset.columns.map(c=>[c,trim&&typeof row[c]==='string'?row[c].trim():row[c]??null]))).filter(row=>{if(emptyRows&&Object.values(row).every(v=>v===null||String(v).trim()===''))return false;const key=JSON.stringify(row);if(duplicates&&seen.has(key))return false;seen.add(key);return true;})};
}
export function recommendChart(dataset:Dataset){const p=profile(dataset);const numeric=p.fields.filter(f=>f.type==='number');const date=p.fields.find(f=>f.type==='date');return date&&numeric.length?{type:'line',x:date.name,y:numeric[0]?.name??'',reason:'A date column and numeric measure suit a time-series line chart.'}:numeric.length>1?{type:'scatter',x:numeric[0]?.name??'',y:numeric[1]?.name??'',reason:'Two numeric columns suit a scatter plot for exploring relationships.'}:{type:'bar',x:dataset.columns.find(c=>c!==numeric[0]?.name)??dataset.columns[0]??'',y:numeric[0]?.name??'',reason:'A categorical column and numeric measure suit a bar chart.'};}
export function csvText(dataset:Dataset){return Papa.unparse({fields:dataset.columns,data:dataset.rows.map(r=>dataset.columns.map(c=>r[c]??''))});}
export function compareDatasets(a:Dataset,b:Dataset){const pa=profile(a),pb=profile(b);return {rowsA:pa.rows,rowsB:pb.rows,rowChange:pb.rows-pa.rows,missingA:pa.missing,missingB:pb.missing,commonColumns:a.columns.filter(c=>b.columns.includes(c)),statistics:pa.fields.filter(f=>f.mean!==null).flatMap(f=>{const other=pb.fields.find(g=>g.name===f.name&&g.mean!==null);return other?[{column:f.name,meanA:f.mean,meanB:other.mean,change:(other.mean??0)-(f.mean??0)}]:[]})};}
export async function parseFile(file:File){
 const err=validateFile(file);if(err)throw new Error(err);const ext=file.name.split('.').pop()?.toLowerCase();let text='';let dataset:Dataset|undefined;
 if(ext==='csv'){text=await file.text();dataset=parseCSV(text);}
 else if(ext==='txt')text=await file.text();
 else if(ext==='xlsx'){const XLSX=await import('xlsx');const workbook=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});const first=workbook.SheetNames[0];const sheet=first?workbook.Sheets[first]:undefined;if(!sheet)throw new Error('Workbook has no sheet.');text=XLSX.utils.sheet_to_csv(sheet);dataset=parseCSV(text);}
 else if(ext==='docx'){const mammoth=await import('mammoth/mammoth.browser');text=(await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value;}
 else if(ext==='pdf'){const pdfjs=await import('pdfjs-dist');const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');pdfjs.GlobalWorkerOptions.workerSrc=worker.default;const task=pdfjs.getDocument({data:await file.arrayBuffer()});const pdf=await task.promise;try{for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const content=await page.getTextContent();text+=content.items.map(item=>'str' in item?item.str:'').join(' ')+'\n';}}finally{await task.destroy();}}
 if(!text.trim())throw new Error('No readable text found. Scanned PDFs need OCR before analysis.');return {text,...(dataset?{dataset}:{}),size:file.size,type:ext??'txt'};
}
