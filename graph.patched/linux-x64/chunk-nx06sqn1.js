// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Br}from"./chunk-p8631b8r.js";var s=300,t=120000;function jel(n,o){let{servedDelivery:e}=Br().inbound;e.set(n,{at:Date.now(),word:e.has(n)?void 0:o==="PEER_DELIVERY_OWN_SESSION"?"own-session":o==="PEER_DELIVERY_OWN_SESSION_ALLOWED"?"own-session-allowed":void 0});let[r]=e.keys();if(e.size>s&&r!==void 0)e.delete(r)}function Wel(n){if(n===void 0)return;let{servedDelivery:o}=Br().inbound,e=o.get(n);return o.delete(n),e?.word&&Math.abs(Date.now()-e.at)>=t?"own-session":e?.word}
export{jel,Wel};
