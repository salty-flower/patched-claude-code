// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{b}from"./chunk-qyjf3j8y.js";function w4t(n){let t=n.trim();return t.startsWith("/")?t.substring(1):t}function dms(n){let t=n.trim();return t.startsWith("/")?[t,t.substring(1)]:[t]}function iVd(n){if(!b(n)||typeof n.skill!=="string")return null;let t=w4t(n.skill);if(t===n.skill)return null;return{input:{...n,skill:t},shapeClass:n.skill.trim().startsWith("/")?"leading_slash":"outer_blanks"}}
export{w4t,dms,iVd};
