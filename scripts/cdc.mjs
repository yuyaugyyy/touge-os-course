// 直连 Chrome 9222 的共享模块：attach 到指定 page target
export async function connectTarget(targetId) {
  const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  const cmd = (method, params = {}, sessionId) => new Promise(res => {
    const i = ++id; pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise(res => ws.onopen = res);
  const att = await cmd('Target.attachToTarget', { targetId, flatten: true });
  if (!att.result || !att.result.sessionId) throw new Error('attach failed: ' + JSON.stringify(att.error || att));
  const sid = att.result.sessionId;
  const ev = expr => cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sid).then(r => r.result?.result?.value);
  const clickSel = async sel => {
    const info = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return 'NO_ELEMENT';const r=e.getBoundingClientRect();return JSON.stringify({x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)});})()`);
    if (!info || info === 'NO_ELEMENT') return 'NO_ELEMENT';
    const { x, y } = JSON.parse(info);
    await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }, sid);
    await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }, sid);
    return 'CLICKED ' + x + ',' + y;
  };
  return { cmd, sid, ev, clickSel, close: () => ws.close() };
}
