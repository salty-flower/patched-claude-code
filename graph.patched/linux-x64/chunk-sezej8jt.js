// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-rrfbwyvc.js";var kn="SendMessage",VLt="ccd_session_mgmt",Ooc="list_sessions",ySt="send_message",m4n=200,HMi=["type","recipient","recipient_kind","content","request_id","approve"];function Jll(e){return"to"in e&&(("message"in e)||("notify_when_idle"in e))}function bCo(e){if(!b(e)||!Jll(e)||!HMi.some((n)=>(n in e)))return;let o={...e};for(let n of HMi)delete o[n];return o}
export{kn,VLt,Ooc,ySt,m4n,HMi,Jll,bCo};
