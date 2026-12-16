// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Ee}from"./chunk-fq96j556.js";import{a2,IMt}from"./chunk-9kekh9m1.js";import{Ogn}from"./chunk-zcwbv349.js";import{eH}from"./chunk-551y3x85.js";function Ese(){let e=Ee(),r=Ogn();return IMt(e,r)&&(e||r||eH())}function DSd(){return!1}function dai(e){if(e===void 0||!("betas"in e)||!Ese())return;let r=String(e.betas??"").split(",").map((t)=>t.trim()).filter(Boolean);return r.includes(a2.header)?void 0:{betas:[...r,a2.header]}}
export{Ese,DSd,dai};
