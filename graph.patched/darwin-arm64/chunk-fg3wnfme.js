// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{br,rd}from"./chunk-872997pb.js";import{wh}from"./chunk-w1b43pq1.js";import{I,y,q}from"./chunk-1h3emvay.js";q();function Klt(f,{selfOpened:a,onCancelled:l,owedAtExit:h}){let[p,o]=y(!1),n=I(!1),[i,C]=y(!1),e=I(!1),r=wh(()=>{if(e.current)return;let t=n.current;n.current=!0;let d=l(t);if(d===void 0){e.current=!0;let c=h?.(t);if(c===void 0){rd(1);return}c.then((s)=>br(1,"other",s===void 0?void 0:{finalMessage:s}),()=>br(1));return}o(!0),u(d)},void 0,a&&!i);function x(){if(n.current)return!1;return n.current=!0,o(!0),!0}function u(t){if(e.current)return;e.current=!0,C(!0),f(t)}return{decided:p,take:x,settled:()=>e.current,handBack:u,exit:r,exitHintShowing:r.pending&&!i}}
export{Klt};
