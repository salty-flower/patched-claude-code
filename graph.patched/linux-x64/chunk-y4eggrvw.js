// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Cn,U7}from"./chunk-6yg56wxz.js";import{Znt}from"./chunk-37zf56fk.js";var n=/^([a-z][a-z\d+\-.]*:)?\/\//i;function r(o,e){let s=e?.baseURL,i=n.test(o),t=null;if(i&&!U7(o))t=o;else if(s!=null&&!U7(s))t=s;else if(!i&&s==null)t=o;if(t!==null)throw Error(`downloads: request (url="${o}"`+(s!=null?`, baseURL="${s}"`:"")+") does not resolve to the public CDN (downloads.claude.ai). Use firstPartyApi for api.anthropic.com (residency-gated) or externalHttp for non-Anthropic hosts.")}var g9={get(o,e){return r(o,e),Znt(),Cn.get(o,e)}};
export{g9};
