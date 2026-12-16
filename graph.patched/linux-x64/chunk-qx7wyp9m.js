// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-rrfbwyvc.js";function Oqt(n){let t=n.trim();return t.startsWith("/")?t.substring(1):t}function Ous(n){let t=n.trim();return t.startsWith("/")?[t,t.substring(1)]:[t]}function zWd(n){if(!b(n)||typeof n.skill!=="string")return null;let t=Oqt(n.skill);if(t===n.skill)return null;return{input:{...n,skill:t},shapeClass:n.skill.trim().startsWith("/")?"leading_slash":"outer_blanks"}}
export{Oqt,Ous,zWd};
