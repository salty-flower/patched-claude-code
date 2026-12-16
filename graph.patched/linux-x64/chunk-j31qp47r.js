// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{NC}from"./chunk-23db3yp4.js";import{Zl}from"./chunk-s0bvvp55.js";function t(r){return"isApiErrorMessage"in r&&r.isApiErrorMessage===!0}function kWo(r){return t(r)&&r.error==null&&r.api_error_status==null}function p1r(r){return r.is_api_error_message===!0||t(r)}function cct(r){return NC(Zl(r))}function m1r(r){return r.map((e)=>e.type==="text"&&("text"in e)&&typeof e.text==="string"?{...e,text:cct(e.text)}:e)}
export{kWo,p1r,cct,m1r};
