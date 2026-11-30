// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Fs}from"./chunk-h1tys0q3.js";import{S,so}from"./chunk-50aq63vs.js";import{LP}from"./chunk-av44eafj.js";var e=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;function qVs(n){return LP(n)||typeof n==="string"&&e.test(n)}function Ce(n){if(n==null)return;return/^[A-Za-z0-9_-]{1,128}$/.test(n)&&(qVs(n)||Fs(n)===n)?so(n):S("nonconforming")}function DQn(n){return so(n.map((t)=>Ce(t)).join(","))}
export{qVs,Ce,DQn};
