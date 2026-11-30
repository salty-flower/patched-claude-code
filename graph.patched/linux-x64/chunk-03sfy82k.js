// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{E}from"./chunk-jy8bh45d.js";var kn="SendMessage",x_t="ccd_session_mgmt",MXl="list_sessions",Ynt="send_message",OTn=200,IKs=["type","recipient","recipient_kind","content","request_id","approve"];function gha(e){return"to"in e&&(("message"in e)||("notify_when_idle"in e))}function qJn(e){if(!E(e)||!gha(e)||!IKs.some((n)=>(n in e)))return;let o={...e};for(let n of IKs)delete o[n];return o}
export{kn,x_t,MXl,Ynt,OTn,IKs,gha,qJn};
