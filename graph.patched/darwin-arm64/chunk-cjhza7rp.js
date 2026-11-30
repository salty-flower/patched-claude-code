// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function NNl(e){e.madeBy="model"}function b_n(e){return e.madeBy==="model"||e.madeBy===void 0||e.madeBy==="other"&&e.handedOff===!0}function FNl(e){return{...e.modWroteCall===!0&&{modWroteCall:!0},...e.handedOff===!0&&{handedOff:!0},...e.madeBy!==void 0&&{madeBy:e.madeBy}}}function RIe(e){return e.handedOff===!0||e.madeBy==="input"}function $Nl(e){return e.type==="assistant"?RIe(e):e.type==="system"&&e.subtype==="local_command"&&e.madeBy==="input"}function UNl(e,s){return e.madeBy!=="input"&&e.handedOff===!0===(s.handedOff===!0)}function H5i(e){return e.type==="assistant"&&e.madeBy===void 0&&!("version"in e)&&!("sessionId"in e)?{madeBy:"other"}:void 0}
export{NNl,b_n,FNl,RIe,$Nl,UNl,H5i};
