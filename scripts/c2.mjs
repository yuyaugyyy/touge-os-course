// 用法: node c2.mjs eval <tabId|-> "<js>" | shot <tabId|-> out.png | click <tabId|-> <css>
const [cmd, targetArg, arg] = process.argv.slice(2);
const BASE = 'http://127.0.0.1:9222';
async function getTarget() {
  const list = await (await fetch(BASE + '/json/list')).json();
  const pages = list.filter(t => t.type === 'page');
  if (!targetArg || targetArg === '-') return pages[0];
  const t = pages.find(x => x.id === targetArg);
  if (!t) throw new Error('target not found: ' + targetArg + ' ; available: ' + pages.map(p => p.id + ' ' + p.url.slice(0, 60)).join(' | '));
  return t;
}
function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0; const pending = new Map();
    ws.onopen = () => resolve({
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const i = ++id; pending.set(i, { res, rej });
          ws.send(JSON.stringify({ id: i, method, params }));
        });
      },
      close() { try { ws.close(); } catch {} },
    });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
    };
    ws.onerror = () => reject(new Error('ws error'));
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const t = await getTarget();
  const c = await connect(t.webSocketDebuggerUrl);
  await c.send('Runtime.enable');
  if (cmd === 'eval') {
    const r = await c.send('Runtime.evaluate', { expression: arg, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) console.log('EXC:', r.exceptionDetails.text);
    else { const v = r.result?.value; console.log(typeof v === 'string' ? v : JSON.stringify(v)); }
  } else if (cmd === 'shot') {
    const r = await c.send('Page.captureScreenshot', { format: 'png' });
    (await import('node:fs')).writeFileSync(arg, Buffer.from(r.data, 'base64'));
    console.log('SHOT_OK', arg);
  } else if (cmd === 'click') {
    const r = await c.send('Runtime.evaluate', { expression: `(()=>{const e=document.querySelector(${JSON.stringify(arg)});if(!e)return 'NO_ELEMENT';const r=e.getBoundingClientRect();return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height});})()`, returnByValue: true });
    const info = r.result?.value;
    if (!info || info === 'NO_ELEMENT') console.log('NO_ELEMENT');
    else {
      const o = JSON.parse(info); const x = Math.round(o.x + o.w / 2), y = Math.round(o.y + o.h / 2);
      await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await sleep(60);
      await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      console.log('CLICKED', x, y);
    }
  }
  c.close();
} catch (e) { console.log('ERR:', e.message); process.exit(1); }
