// 用法: WB_TARGET=<tabId> node cdp-input.mjs '<json actions>'
// actions: [{type:'click',x,y},{type:'dblclick',x,y},{type:'rclick',x,y},{type:'key',key,code,vk,mods:['Shift']},{type:'text',text},{type:'enter'},{type:'wait',ms},{type:'shot',file}]
import fs from 'node:fs';
import { connectTarget } from './cdc.mjs';
const TARGET = process.env.WB_TARGET;
if (!TARGET) { console.log('need WB_TARGET'); process.exit(1); }
const actions = JSON.parse(process.argv[2] || '[]');
const { cmd, sid, close } = await connectTarget(TARGET);
const VK = { Enter: 13, Backspace: 8, Tab: 9, Escape: 27, ' ': 32, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
async function keyEvent(type, k) {
  const params = { type };
  if (k.key) params.key = k.key;
  if (k.code) params.code = k.code;
  if (k.vk) params.windowsVirtualKeyCode = k.vk;
  if (k.modifiers) params.modifiers = k.modifiers;
  return cmd('Input.dispatchKeyEvent', params, sid);
}
async function sendText(text) {
  for (const ch of text) {
    const code = ch === ' ' ? 'Space' : ch === '/' ? 'Slash' : ch === '-' ? 'Minus' : ch === '.' ? 'Period' : ch === '_' ? 'Minus' : ch === ':' ? 'Colon' : ch === '>' ? 'Period' : ch === '<' ? 'Comma' : ch === '=' ? 'Equal' : ch === '"' ? 'Quote' : ch === "'" ? 'Quote' : ch === ';' ? 'Semicolon' : ch === '(' ? 'Digit9' : ch === ')' ? 'Digit0' : ch === '*' ? 'Digit8' : ch === '+' ? 'Equal' : ch === '\n' ? 'Enter' : /[a-zA-Z]/.test(ch) ? 'Key' + ch.toUpperCase() : /[0-9]/.test(ch) ? 'Digit' + ch : 'Unidentified';
    const vk = ch === '\n' ? 13 : ch === ' ' ? 32 : /[a-zA-Z]/.test(ch) ? ch.toUpperCase().charCodeAt(0) : /[0-9]/.test(ch) ? ch.charCodeAt(0) : 0;
    const shift = /[A-Z_>:<"*+()]/.test(ch);
    const modifiers = shift ? 8 : 0;
    await keyEvent('keyDown', { key: ch === '\n' ? 'Enter' : ch, code, vk, modifiers });
    await keyEvent('keyUp', { key: ch === '\n' ? 'Enter' : ch, code, vk, modifiers });
  }
}
for (const a of actions) {
  if (a.type === 'click' || a.type === 'dblclick' || a.type === 'rclick') {
    const button = a.type === 'rclick' ? 'right' : 'left';
    const counts = a.type === 'dblclick' ? [1, 2] : [1];
    for (const cc of counts) {
      await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: a.x, y: a.y, button, clickCount: cc }, sid);
      await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: a.x, y: a.y, button, clickCount: cc }, sid);
    }
  } else if (a.type === 'key') {
    const modifiers = a.mods ? a.mods.reduce((s, m) => s + ({ Alt: 1, Ctrl: 2, Meta: 4, Shift: 8 }[m] || 0), 0) : 0;
    await keyEvent('keyDown', { key: a.key, code: a.code, vk: a.vk, modifiers });
    await keyEvent('keyUp', { key: a.key, code: a.code, vk: a.vk, modifiers });
  } else if (a.type === 'text') {
    await sendText(a.text);
  } else if (a.type === 'enter') {
    await keyEvent('keyDown', { key: 'Enter', code: 'Enter', vk: 13 });
    await keyEvent('keyUp', { key: 'Enter', code: 'Enter', vk: 13 });
  } else if (a.type === 'wait') {
    await new Promise(r => setTimeout(r, a.ms || 500));
  } else if (a.type === 'shot') {
    const r = await cmd('Page.captureScreenshot', { format: 'png' }, sid);
    fs.writeFileSync(a.file, Buffer.from(r.result.data, 'base64'));
    console.log('shot saved', a.file);
  }
}
close();
console.log('done');
