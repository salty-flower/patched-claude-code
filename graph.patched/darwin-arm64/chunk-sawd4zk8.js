// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{An}from"./chunk-qz4127sa.js";import{PLt,UP}from"./chunk-cz3pknwd.js";import{pc}from"./chunk-ayh8s1r1.js";var s="tengu_kind_bumblebee";function r(){return pc(s,!0)}var Dw={async get(e,t){return An.get(e,o(e,t))},async post(e,t,n){return An.post(e,t,o(e,n))},async put(e,t,n){return An.put(e,t,o(e,n))},async patch(e,t,n){return An.patch(e,t,o(e,n))},async delete(e,t){return An.delete(e,o(e,t))}};function o(e,t){return PLt()&&r()?{...t,...UP(e,t?.headers)}:t}
export{Dw};
