// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Kn}from"./chunk-b322c2na.js";import{Tr}from"./chunk-tts6s5nm.js";import{c8t,Av}from"./chunk-nde8x6v1.js";var s="tengu_kind_bumblebee";function r(){return Tr(s,!0)}var tk={async get(e,t){return Kn.get(e,o(e,t))},async post(e,t,n){return Kn.post(e,t,o(e,n))},async put(e,t,n){return Kn.put(e,t,o(e,n))},async patch(e,t,n){return Kn.patch(e,t,o(e,n))},async delete(e,t){return Kn.delete(e,o(e,t))}};function o(e,t){return c8t()&&r()?{...t,...Av(e,t?.headers)}:t}
export{tk};
