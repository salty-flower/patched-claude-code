// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{An,X7}from"./chunk-qz4127sa.js";import{mot}from"./chunk-6w677cqk.js";var n=/^([a-z][a-z\d+\-.]*:)?\/\//i;function r(o,e){let s=e?.baseURL,i=n.test(o),t=null;if(i&&!X7(o))t=o;else if(s!=null&&!X7(s))t=s;else if(!i&&s==null)t=o;if(t!==null)throw Error(`downloads: request (url="${o}"`+(s!=null?`, baseURL="${s}"`:"")+") does not resolve to the public CDN (downloads.claude.ai). Use firstPartyApi for api.anthropic.com (residency-gated) or externalHttp for non-Anthropic hosts.")}var CY={get(o,e){return r(o,e),mot(),An.get(o,e)}};
export{CY};
