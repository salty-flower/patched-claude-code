// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
function v0l(e){e.madeBy="model"}function qgn(e){return e.madeBy==="model"||e.madeBy===void 0||e.madeBy==="other"&&e.handedOff===!0}function T0l(e){return{...e.modWroteCall===!0&&{modWroteCall:!0},...e.handedOff===!0&&{handedOff:!0},...e.madeBy!==void 0&&{madeBy:e.madeBy}}}function _Ie(e){return e.handedOff===!0||e.madeBy==="input"}function A0l(e){return e.type==="assistant"?_Ie(e):e.type==="system"&&e.subtype==="local_command"&&e.madeBy==="input"}function C0l(e,s){return e.madeBy!=="input"&&e.handedOff===!0===(s.handedOff===!0)}function z6i(e){return e.type==="assistant"&&e.madeBy===void 0&&!("version"in e)&&!("sessionId"in e)?{madeBy:"other"}:void 0}
export{v0l,qgn,T0l,_Ie,A0l,C0l,z6i};
