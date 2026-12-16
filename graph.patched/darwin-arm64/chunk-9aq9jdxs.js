// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-gxs6n6hw.js";import{Tce,uY,kmt,Iqe,fY,f1n}from"./chunk-ahjsvctd.js";import{D}from"./chunk-pr6csj8w.js";async function ZZt(g,r){let[n,l]=await Promise.allSettled([fY(void 0,g,r),f1n(void 0,r)]),s=n.status==="rejected"?d(n.reason):null,i=n.status==="fulfilled"?n.value:[],a=l.status==="fulfilled"?l.value:[],t=[...i,...a],e=Iqe(),u=e.ignoredUntrustedPool??null;if(e.id!==void 0&&Tce(e.id)&&!t.some((o)=>uY(o)===e.id))t.push({kind:"self_hosted_pool",pool_id:e.id,name:e.id,created_at:"",alive_runner_count:0});if(t.length===0)return{availableTargets:[],selectedTarget:null,selectedTargetSource:null,environmentsError:s,ignoredUntrustedPool:u};let c=kmt(i,(o)=>o.kind!=="bridge")??a[0]??D(t,0),m=null;if(e.id!==void 0){let o=t.find((f)=>uY(f)===e.id);if(o)c=o,m=e.source??null}return{availableTargets:t,selectedTarget:c,selectedTargetSource:m,environmentsError:s,ignoredUntrustedPool:u}}
export{ZZt};
