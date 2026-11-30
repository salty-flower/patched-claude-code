// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Po}from"./chunk-1d3d84pg.js";import{Lu}from"./chunk-anbgp7xr.js";function xr(r,m){let{signalB:n,timeoutMs:i,refTimer:u,timeoutError:s,fewListeners:b}=m??{},t=b?new AbortController:Po();if(r?.aborted||n?.aborted)return t.abort(),{signal:t.signal,cleanup:()=>{}};let e,o=()=>{if(e!==void 0)clearTimeout(e);t.abort()};if(i!==void 0){let a=Math.min(i,Lu);if(e=s?setTimeout((d)=>d.abort(new DOMException("The operation timed out.","TimeoutError")),a,t):setTimeout(o,a),!u)e.unref?.()}r?.addEventListener("abort",o),n?.addEventListener("abort",o);let l=()=>{if(e!==void 0)clearTimeout(e);r?.removeEventListener("abort",o),n?.removeEventListener("abort",o)};return{signal:t.signal,cleanup:l}}
export{xr};
