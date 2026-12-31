import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync, existsSync} from 'node:fs';
const files=['components/webrtc-qr-pairing.html','src/index.template.html'];
// test-all.mjs also runs before the CI build; check generated output when present.
if(existsSync('dist/index.html'))files.push('dist/index.html');
const all=files.map(f=>readFileSync(f,'utf8'));
const fragment=s=>{const a=s.indexOf('  const COPY = {'),e=s.indexOf('  window.AppWebRtcQrPairing = Object.freeze({ mount });',a);assert.ok(a>=0&&e>a);return s.slice(a,e+'  window.AppWebRtcQrPairing = Object.freeze({ mount });'.length)};
assert.equal(fragment(all[0]),fragment(all[1]));
if(all[2])assert.equal(fragment(all[0]),fragment(all[2]));
for(const s of all){
  for(const k of ['data-webrtc-troubleshoot="host"','data-webrtc-troubleshoot="join"','data-diag-details="${side}"','data-copy="androidPermission"','data-join-scan','どちらの端末で使いますか？','Which device are you using?','付近のデバイス','Nearby devices','scheduleJoinRegeneration'])assert.ok(s.includes(k),'missing '+k);
}
assert.ok(fragment(all[0]).includes("q('[data-join-scan]').hidden=true"));
assert.ok(fragment(all[0]).includes("q('[data-join-scan]').hidden=Boolean(state.join.pendingOffer)"));
assert.ok(fragment(all[0]).includes("setCoach('join','failed');setStatus('join',t('retryExhausted')"));
for(const s of all.slice(1)){assert.ok(s.includes('data-i18n="helpRtcNearby"'));assert.equal((s.match(/helpRtcNearby:/g)||[]).length,2);}
// Render the same localized connection labels used by the diagnostic panel.
{
  const source=fragment(all[0]);
  const copy=source.slice(0,source.indexOf('  const defaults ='));
  const translation=source.split('\n').filter(line=>/const t = key =>|function stateLabel\(/.test(line));
  const context={language:'en'};
  vm.runInNewContext([copy,...translation].join('\n'),context);
  for(const value of ['new','gathering','complete','checking','connected','completed','connecting','disconnected','failed','closed']){
    assert.notEqual(context.stateLabel(value),value,'do not show raw WebRTC state '+value);
    assert.match(context.stateLabel(value),/^[A-Z][a-z]/);
  }
  assert.equal(context.stateLabel('new'),'Not started');
  context.language='ja';
  assert.equal(context.stateLabel('new'),'未開始');
}
// The last failed attempt increments the generation before its finally block runs.
// Exercise that path with synthetic candidates, no network or actual timers.
{
  const source = fragment(all[0]);
  const nodes = new Map();
  const q = key => {
    if (!nodes.has(key)) nodes.set(key, {});
    return nodes.get(key);
  };
  const join = { attempt: 0, pendingOffer: { type: 'offer', sdp: 'ice' }, autoRetryCount: 0 };
  const button = q('[data-action="join-create-answer"]');
  const noOp = () => {};
  let nextRetry, resolveIce;
  const context = {
    q, state: { join, qr: {} }, options: { answerAutoRetryLimit: 3 },
    createPeer: () => ({
      remoteDescription: { sdp: 'ice' }, localDescription: { sdp: '' },
      addEventListener: noOp, setRemoteDescription: noOp, setLocalDescription: noOp, createAnswer: noOp,
    }),
    waitForIceComplete: () => Promise.resolve(),
    summarizeIce: sdp => ({ count: sdp ? 1 : 0 }),
    setTimeout: fn => { nextRetry = fn; return 1; }, clearTimeout: noOp,
    stopDiagnosticPolling: noOp, stopQr: noOp, stopScanner: noOp, renderQrPlaceholder: noOp,
    setStep: noOp, setCoach: noOp, setStatus: noOp, emitState: noOp, notify: noOp,
    updateDiagnostics: noOp, t: key => key,
    encodeSignal: () => 'fresh', makeTransferPages: () => [], showQr: noOp, startQrCycle: noOp,
  };
  const functions = source.split('\n').filter(line =>
    /^    (?:async )?function (iceError|isCurrentPc|closePc|resetJoin|scheduleJoinRegeneration)\(/.test(line));
  functions.push(source.slice(source.indexOf('    async function createJoinAnswer('), source.indexOf('    async function scheduleJoinRegeneration(')));
  vm.runInNewContext(functions.join('\n'), context);
  await context.createJoinAnswer();
  for (let n = 0; n < 3; ++n) {
    assert.equal(button.disabled, true, 'do not offer manual retry during an automatic retry');
    const retry = nextRetry;
    nextRetry = null;
    retry();
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.equal(nextRetry, null);
  assert.equal(q('[data-join-prepare]').hidden, false);
  assert.equal(button.disabled, false, 'manual retry is available after the third retry fails');
  context.waitForIceComplete = () => new Promise(resolve => { resolveIce = resolve; });
  const old = context.createJoinAnswer();
  await new Promise(resolve => setImmediate(resolve));
  const finishOld = resolveIce;
  context.resetJoin({ preserveOffer: true, keepView: true });
  const current = context.createJoinAnswer();
  await new Promise(resolve => setImmediate(resolve));
  finishOld();
  await old;
  assert.equal(button.disabled, true, 'stale completion must not enable the busy button');
  assert.equal(nextRetry, null);
  join.pc.localDescription.sdp = 'ice';
  resolveIce();
  await current;
  assert.equal(q('[data-join-answer-code]').value, 'fresh');
}

console.log('Pairing UX regression passed');
