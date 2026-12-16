// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Vn}from"./chunk-69pe5ydg.js";import{xr}from"./chunk-e736sts6.js";import{T3t,SC}from"./chunk-j1gjxsfk.js";var s="tengu_kind_bumblebee";function r(){return xr(s,!0)}var Jb={async get(e,t){return Vn.get(e,o(e,t))},async post(e,t,n){return Vn.post(e,t,o(e,n))},async put(e,t,n){return Vn.put(e,t,o(e,n))},async patch(e,t,n){return Vn.patch(e,t,o(e,n))},async delete(e,t){return Vn.delete(e,o(e,t))}};function o(e,t){return T3t()&&r()?{...t,...SC(e,t?.headers)}:t}
export{Jb};
