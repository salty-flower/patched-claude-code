// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-qyjf3j8y.js";var kn="SendMessage",yDt="ccd_session_mgmt",Oic="list_sessions",USt="send_message",eKn=200,OMi=["type","recipient","recipient_kind","content","request_id","approve"];function vul(e){return"to"in e&&(("message"in e)||("notify_when_idle"in e))}function CRo(e){if(!b(e)||!vul(e)||!OMi.some((n)=>(n in e)))return;let o={...e};for(let n of OMi)delete o[n];return o}
export{kn,yDt,Oic,USt,eKn,OMi,vul,CRo};
