// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ed,fd,eL,rm,oW}from"./chunk-40nd8vzk.js";function F1t(r){return r instanceof Error&&"code"in r&&r.code==="CLAUDEAI_BEARER_REJECTED"}function eKo(r){if(r instanceof oW)return!0;if(F1t(r))return!1;if(r instanceof eL&&(r.status===403||r.status===401))return r.code!==ed.ClientHttpAuthentication&&r.code!==ed.ClientHttpForbidden;if(r instanceof Error&&!(r instanceof rm)&&!(r instanceof fd)&&"code"in r&&(r.code===403||r.code===401))return!0;return!1}
export{F1t,eKo};
