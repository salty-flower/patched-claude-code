// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Vn,koe}from"./chunk-69pe5ydg.js";import{lSt}from"./chunk-xr0khrjd.js";var n=/^([a-z][a-z\d+\-.]*:)?\/\//i;function r(o,t){let s=t?.baseURL,i=n.test(o),e=null;if(i&&!koe(o))e=o;else if(s!=null&&!koe(s))e=s;else if(!i&&s==null)e=o;if(e!==null)throw Error(`downloads: request (url="${o}"`+(s!=null?`, baseURL="${s}"`:"")+") does not resolve to the public CDN (downloads.claude.ai). Use firstPartyApi for api.anthropic.com (residency-gated) or externalHttp for non-Anthropic hosts.")}var mie={get(o,t){return r(o,t),lSt(),Vn.get(o,t)}};
export{mie};
