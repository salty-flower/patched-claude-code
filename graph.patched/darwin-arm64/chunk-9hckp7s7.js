// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{sl,bl,SI,Cf,jF}from"./chunk-2ea38qz4.js";function mvt(r){return r instanceof Error&&"code"in r&&r.code==="CLAUDEAI_BEARER_REJECTED"}function Rgo(r){if(r instanceof jF)return!0;if(mvt(r))return!1;if(r instanceof SI&&(r.status===403||r.status===401))return r.code!==sl.ClientHttpAuthentication&&r.code!==sl.ClientHttpForbidden;if(r instanceof Error&&!(r instanceof Cf)&&!(r instanceof bl)&&"code"in r&&(r.code===403||r.code===401))return!0;return!1}
export{mvt,Rgo};
