// 用法: WB_TARGET=<tabId> node sendb64.mjs <localfile>
import fs from 'node:fs';
import { connectTarget } from './cdc.mjs';
const T = process.env.WB_TARGET;
if (!T) { console.log('need WB_TARGET'); process.exit(1); }
const b64 = fs.readFileSync(process.argv[2]).toString('base64');
const { ev, clickSel, close } = await connectTarget(T);
console.log('open:', await clickSel('a.file-item.action'));
await new Promise(r => setTimeout(r, 900));
const evalBody = `(()=>{const ta=document.querySelector('textarea.ant-input.clipboard');if(!ta)return 'NO_DIALOG';const s=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;s.call(ta,${JSON.stringify(b64)});ta.dispatchEvent(new Event('input',{bubbles:true}));return 'SET '+ta.value.length;})()`;
console.log('set:', await ev(evalBody));
console.log('save:', await clickSel('button.ant-btn-primary'));
await new Promise(r => setTimeout(r, 900));
close();
