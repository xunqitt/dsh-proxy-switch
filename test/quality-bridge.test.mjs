import test from 'node:test';
import assert from 'node:assert/strict';
import {attachQuality} from '../lib/quality-bridge.js';
function setup() {
  let value='prior';
  const api={getConfiguredFetchProxy:()=>value,setConfiguredFetchProxy:v=>{value=v},readProxyEnv:()=>({}),fetchProxyProblem:()=>''};
  const provider={async fetch(action){await Promise.resolve();return action(api)}};
  const original=provider.fetch;
  const routes=['http://127.0.0.1:7890',''];
  const detach=attachQuality(provider,api,()=>routes.shift(),()=>{});
  return {api,provider,original,detach};
}
test('quality calls serialize routes and restore on disposal',async()=>{
 const {api,provider,original,detach}=setup(); const read=a=>a.getConfiguredFetchProxy();
 assert.deepEqual(await Promise.all([provider.fetch(read),provider.fetch(read)]),['http://127.0.0.1:7890','']);
 assert.equal(read(api),'prior'); detach(); assert.equal(provider.fetch,original);
});
test('restore on failure; preserve foreign changes',async()=>{
 const {api,provider,detach}=setup();
 await assert.rejects(provider.fetch(()=>{throw Error('failed')}),/failed/);
 assert.equal(api.getConfiguredFetchProxy(),'prior');
 await provider.fetch(a=>a.setConfiguredFetchProxy('other')); detach(); assert.equal(api.getConfiguredFetchProxy(),'other');
});
test('cancellation skips a request',async()=>{
 const {provider,detach}=setup(); await assert.rejects(provider.fetch(()=>assert.fail(),AbortSignal.abort()),{name:'AbortError'}); detach();
});
