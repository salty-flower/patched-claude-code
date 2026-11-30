// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{E}from"./chunk-vp0h7dqq.js";var kn="SendMessage",q_t="ccd_session_mgmt",VQl="list_sessions",cot="send_message",sCn=200,nKs=["type","recipient","recipient_kind","content","request_id","approve"];function i_a(e){return"to"in e&&(("message"in e)||("notify_when_idle"in e))}function HQn(e){if(!E(e)||!i_a(e)||!nKs.some((n)=>(n in e)))return;let o={...e};for(let n of nKs)delete o[n];return o}
export{kn,q_t,VQl,cot,sCn,nKs,i_a,HQn};
