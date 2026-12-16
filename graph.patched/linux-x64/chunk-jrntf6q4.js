// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Qe}from"./chunk-7p0wxkb1.js";import{Ja}from"./chunk-0k7v21qd.js";import{DO,Hte}from"./chunk-m7hjd6ca.js";var c={"select:accept":"Enter","select:cancel":"Esc","select:previous":"\u2191","select:next":"\u2193"};function qq(t,o=!1){let r=Qe(),n=Ja()?.bindings,e=c[t];if(o||r||!n)return e;let s=Hte(t,"Select",n).map(DO);return s.includes(e)?e:s.at(-1)??""}
export{qq};
