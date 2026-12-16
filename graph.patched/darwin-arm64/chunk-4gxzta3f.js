// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Wv}from"./chunk-6j2a8j3x.js";import{Zl}from"./chunk-fz8n8jaj.js";function t(r){return"isApiErrorMessage"in r&&r.isApiErrorMessage===!0}function k2o(r){return t(r)&&r.error==null&&r.api_error_status==null}function AWr(r){return r.is_api_error_message===!0||t(r)}function Tct(r){return Wv(Zl(r))}function EWr(r){return r.map((e)=>e.type==="text"&&("text"in e)&&typeof e.text==="string"?{...e,text:Tct(e.text)}:e)}
export{k2o,AWr,Tct,EWr};
