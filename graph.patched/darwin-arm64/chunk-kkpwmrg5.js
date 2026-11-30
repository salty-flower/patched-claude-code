// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{aT}from"./chunk-6a3acvk6.js";import{ed}from"./chunk-3nd5efcd.js";function t(r){return"isApiErrorMessage"in r&&r.isApiErrorMessage===!0}function Opo(r){return t(r)&&r.error==null&&r.api_error_status==null}function _rr(r){return r.is_api_error_message===!0||t(r)}function Z8e(r){return aT(ed(r))}function yrr(r){return r.map((e)=>e.type==="text"&&("text"in e)&&typeof e.text==="string"?{...e,text:Z8e(e.text)}:e)}
export{Opo,_rr,Z8e,yrr};
