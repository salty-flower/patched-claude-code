// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Cn}from"./chunk-6yg56wxz.js";import{s0t,UO}from"./chunk-2wvh61a7.js";import{Fc}from"./chunk-gn5xsr42.js";var s="tengu_kind_bumblebee";function r(){return Fc(s,!0)}var Mw={async get(e,t){return Cn.get(e,o(e,t))},async post(e,t,n){return Cn.post(e,t,o(e,n))},async put(e,t,n){return Cn.put(e,t,o(e,n))},async patch(e,t,n){return Cn.patch(e,t,o(e,n))},async delete(e,t){return Cn.delete(e,o(e,t))}};function o(e,t){return s0t()&&r()?{...t,...UO(e,t?.headers)}:t}
export{Mw};
