// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{d}from"./chunk-dw4qt6hy.js";import{hce,r7,omt,b5e,s7,SFn}from"./chunk-5p0693yk.js";import{H}from"./chunk-z0nc8eya.js";async function xZt(g,r){let[n,l]=await Promise.allSettled([s7(void 0,g,r),SFn(void 0,r)]),s=n.status==="rejected"?d(n.reason):null,i=n.status==="fulfilled"?n.value:[],a=l.status==="fulfilled"?l.value:[],t=[...i,...a],e=b5e(),u=e.ignoredUntrustedPool??null;if(e.id!==void 0&&hce(e.id)&&!t.some((o)=>r7(o)===e.id))t.push({kind:"self_hosted_pool",pool_id:e.id,name:e.id,created_at:"",alive_runner_count:0});if(t.length===0)return{availableTargets:[],selectedTarget:null,selectedTargetSource:null,environmentsError:s,ignoredUntrustedPool:u};let c=omt(i,(o)=>o.kind!=="bridge")??a[0]??H(t,0),m=null;if(e.id!==void 0){let o=t.find((f)=>r7(f)===e.id);if(o)c=o,m=e.source??null}return{availableTargets:t,selectedTarget:c,selectedTargetSource:m,environmentsError:s,ignoredUntrustedPool:u}}
export{xZt};
