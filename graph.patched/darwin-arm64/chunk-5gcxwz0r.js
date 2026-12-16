// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{ed,fd,nM,sm,lj}from"./chunk-hfb00yyq.js";function fWt(r){return r instanceof Error&&"code"in r&&r.code==="CLAUDEAI_BEARER_REJECTED"}function Zzo(r){if(r instanceof lj)return!0;if(fWt(r))return!1;if(r instanceof nM&&(r.status===403||r.status===401))return r.code!==ed.ClientHttpAuthentication&&r.code!==ed.ClientHttpForbidden;if(r instanceof Error&&!(r instanceof sm)&&!(r instanceof fd)&&"code"in r&&(r.code===403||r.code===401))return!0;return!1}
export{fWt,Zzo};
