// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{aT}from"./chunk-hwytjczp.js";import{Ql}from"./chunk-k8atdt03.js";function t(r){return"isApiErrorMessage"in r&&r.isApiErrorMessage===!0}function Wfr(r){return t(r)&&r.error==null&&r.api_error_status==null}function wro(r){return r.is_api_error_message===!0||t(r)}function $8e(r){return aT(Ql(r))}function bro(r){return r.map((e)=>e.type==="text"&&("text"in e)&&typeof e.text==="string"?{...e,text:$8e(e.text)}:e)}
export{Wfr,wro,$8e,bro};
