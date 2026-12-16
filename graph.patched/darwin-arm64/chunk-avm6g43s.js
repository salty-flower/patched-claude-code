// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Kn,Poe}from"./chunk-b322c2na.js";import{HSt}from"./chunk-qbsm5rkm.js";var n=/^([a-z][a-z\d+\-.]*:)?\/\//i;function r(o,t){let s=t?.baseURL,i=n.test(o),e=null;if(i&&!Poe(o))e=o;else if(s!=null&&!Poe(s))e=s;else if(!i&&s==null)e=o;if(e!==null)throw Error(`downloads: request (url="${o}"`+(s!=null?`, baseURL="${s}"`:"")+") does not resolve to the public CDN (downloads.claude.ai). Use firstPartyApi for api.anthropic.com (residency-gated) or externalHttp for non-Anthropic hosts.")}var kie={get(o,t){return r(o,t),HSt(),Kn.get(o,t)}};
export{kie};
