// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ao}from"./chunk-s83nsprv.js";import{zd}from"./chunk-am9xvwm5.js";function Cr(n,s){let{signalB:i,timeoutMs:o,refTimer:u,timeoutError:l,fewListeners:f,armTimer:m}=s??{},t=f?new AbortController:ao();if(n?.aborted||i?.aborted)return t.abort(),{signal:t.signal,cleanup:()=>{}};let e,a,r=()=>{if(e!==void 0)clearTimeout(e);a?.(),t.abort()};if(o!==void 0&&m!==void 0)a=m(r,o);else if(o!==void 0){let d=Math.min(o,zd);if(e=l?setTimeout((c)=>c.abort(new DOMException("The operation timed out.","TimeoutError")),d,t):setTimeout(r,d),!u)e.unref?.()}n?.addEventListener("abort",r),i?.addEventListener("abort",r);let b=()=>{if(e!==void 0)clearTimeout(e);a?.(),n?.removeEventListener("abort",r),i?.removeEventListener("abort",r)};return{signal:t.signal,cleanup:b}}
export{Cr};
