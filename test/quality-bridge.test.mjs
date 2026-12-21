import test from 'node:test';
import assert from 'node:assert/strict';
import {attachQuality} from '../lib/quality-bridge.js';
const make = () => ({withFetchRoute:(route,report,fn)=>fn(),fetch:async action=>action()});
test('refuses incompatible provider without replacing it',()=>{
 const p={fetch(){}};const original=p.fetch; assert.throws(()=>attachQuality(p),/Free Search/);assert.equal(p.fetch,original);
});
test('cancellation and failures leave provider recoverable',async()=>{
 const p=make(),original=p.fetch,off=attachQuality(p,()=>'',()=>{});
 await assert.rejects(p.fetch(()=>assert.fail(),AbortSignal.abort()),{name:'AbortError'});
 await assert.rejects(p.fetch(()=>{throw Error('failed')}),/failed/);
 assert.equal(await p.fetch(()=>42),42);off();assert.equal(p.fetch,original);
});
test('does not undo a foreign replacement',()=>{
 const p=make(),off=attachQuality(p,()=>'',()=>{}); const other=()=>{};p.fetch=other;assert.equal(off.current(),false);off();assert.equal(p.fetch,other);
});
test('companion: 100 concurrent calls, shared setter changes, NO_PROXY and cleanup',{skip:!process.env.QUALITY_COMPANION},async()=>{
 const {pathToFileURL}=await import('node:url'); const {resolve}=await import('node:path');
 const load=name=>import(pathToFileURL(resolve(process.env.QUALITY_COMPANION,'lib',name+'.js')));
 const api=await load('proxy');const {createFetchProvider}=await load('fetch_provider');
 let index=0,active=0,peak=0;const url='https://example.org';const proxy='http://127.0.0.1:7890';
 const p=createFetchProvider({validateUrl:async raw=>{
   const id=Number(new URL(raw).pathname.slice(1));peak=Math.max(peak,++active);
   await new Promise(r=>setImmediate(r));api.setConfiguredFetchProxy('http://127.0.0.1:9999');
   assert.equal(api.readFetchProxy({HTTPS_PROXY:'http://ignored'}).https,id%2?proxy:'');
   assert.equal(api.proxyForTarget(url,api.readFetchProxy({NO_PROXY:'example.org'})),'');
   active--;throw Error('verified before network');
 }});
 const off=attachQuality(p,()=>index++%2?proxy:'',()=>{});
 try {await Promise.all(Array.from({length:100},(_,i)=>assert.rejects(p.fetch({url:url+'/'+i}),/verified before network/)));
 assert.equal(peak,100);assert.equal(api.getConfiguredFetchProxy(),'http://127.0.0.1:9999');}
 finally{off();api.setConfiguredFetchProxy('');}
});
