// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
function Hrr(e){return typeof e==="string"&&e.startsWith("toolu_classifier_")}function Tjd(e){let{content:s}=e.message;e.madeBy=s.length>0&&s.every((t)=>t.type==="tool_use"&&Hrr(t.id))?"classifier":"model"}function Uun(e){return e.madeBy==="model"||e.madeBy==="classifier"||e.madeBy===void 0||e.madeBy==="other"&&e.handedOff===!0}function vjd(e){return{...e.modWroteCall===!0&&{modWroteCall:!0},...e.handedOff===!0&&{handedOff:!0},...e.madeBy!==void 0&&{madeBy:e.madeBy}}}function Rie(e){return e.handedOff===!0||e.madeBy==="input"}function Rjd(e){return e.type==="assistant"?Rie(e):e.type==="system"&&e.subtype==="local_command"&&e.madeBy==="input"}function Xcs(e,s){return e.madeBy!=="input"&&e.handedOff===!0===(s.handedOff===!0)}function j4a(e){return e.type==="assistant"&&e.madeBy===void 0&&!("version"in e)&&!("sessionId"in e)?{madeBy:"other"}:void 0}
export{Hrr,Tjd,Uun,vjd,Rie,Rjd,Xcs,j4a};
