// 用法: WB_TARGET=<tabId> node remote.mjs '<command>' [waitMs]
import { connectTarget } from './cdc.mjs';
const TARGET = process.env.WB_TARGET;
if (!TARGET) { console.log('need WB_TARGET'); process.exit(1); }
const command = process.argv[2];
const waitMs = Number(process.argv[3] || 1200);
if (!command) { console.log('need command'); process.exit(1); }
const { cmd, sid, ev, clickSel, close } = await connectTarget(TARGET);
const keyEvent = (type, k) => cmd('Input.dispatchKeyEvent', { type, ...k }, sid);
async function sendText(text) {
  for (const ch of text) {
    const code = ch === ' ' ? 'Space' : ch === '/' ? 'Slash' : ch === '-' ? 'Minus' : ch === '.' ? 'Period' : ch === '_' ? 'Minus' : ch === ':' ? 'Colon' : ch === '>' ? 'Period' : ch === '<' ? 'Comma' : ch === '=' ? 'Equal' : ch === '"' ? 'Quote' : ch === "'" ? 'Quote' : ch === ';' ? 'Semicolon' : ch === '|' ? 'Backslash' : ch === '*' ? 'Digit8' : ch === '+' ? 'Equal' : ch === '\n' ? 'Enter' : /[a-zA-Z]/.test(ch) ? 'Key' + ch.toUpperCase() : /[0-9]/.test(ch) ? 'Digit' + ch : 'Unidentified';
    const vk = ch === '\n' ? 13 : ch === ' ' ? 32 : /[a-zA-Z]/.test(ch) ? ch.toUpperCase().charCodeAt(0) : /[0-9]/.test(ch) ? ch.charCodeAt(0) : 0;
    const shift = /[A-Z_>:<"*+()|]/.test(ch);
    const modifiers = shift ? 8 : 0;
    await keyEvent('keyDown', { key: ch === '\n' ? 'Enter' : ch, code, windowsVirtualKeyCode: vk, modifiers });
    await keyEvent('keyUp',   { key: ch === '\n' ? 'Enter' : ch, code, windowsVirtualKeyCode: vk, modifiers });
  }
}
const vis = await ev('(()=>{const t=document.querySelector("textarea.ant-input.clipboard");if(!t)return false;const r=t.getBoundingClientRect();return r.width>10&&r.height>10;})()');
if (vis) { await clickSel('button.ant-btn-ghost'); await new Promise(r => setTimeout(r, 500)); }
await cmd('Input.dispatchMouseEvent', { type: 'mousePressed',  x: 1400, y: 300, button: 'left', clickCount: 1 }, sid);
await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 1400, y: 300, button: 'left', clickCount: 1 }, sid);
await sendText(command + ' 2>&1 | xclip -selection clipboard');
await keyEvent('keyDown', { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await keyEvent('keyUp',   { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
await new Promise(r => setTimeout(r, waitMs));
await clickSel('a.file-item.action');
await new Promise(r => setTimeout(r, 800));
const out = await ev('document.querySelector("textarea.ant-input.clipboard")?.value');
await clickSel('button.ant-btn-ghost');
console.log(out === undefined ? '<<no clipboard>>' : out);
close();
