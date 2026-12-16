// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qe}from"./chunk-nqete1ph.js";import{Qa}from"./chunk-dxqzvwzd.js";import{FO,Wte}from"./chunk-yr0ce8s4.js";var c={"select:accept":"Enter","select:cancel":"Esc","select:previous":"\u2191","select:next":"\u2193"};function o4(t,o=!1){let r=Qe(),n=Qa()?.bindings,e=c[t];if(o||r||!n)return e;let s=Wte(t,"Select",n).map(FO);return s.includes(e)?e:s.at(-1)??""}
export{o4};
