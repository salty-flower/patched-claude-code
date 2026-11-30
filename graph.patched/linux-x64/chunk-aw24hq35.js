// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ak,WXl,uLe}from"./chunk-v3w532z1.js";import{s}from"./chunk-xc5r471z.js";import{Rt}from"./chunk-xygbzv11.js";import{kUo}from"./chunk-v3tb7ca3.js";function f7(i){return s.CLAUDE_CODE_DISABLE_BUNDLED_SKILLS||(i??Rt()).disableBundledSkills===!0}var d1s="allow_bundled_skills";function hMt(){return!Ak(d1s)}function t(){return WXl()??kUo}function gae(i){return hMt()&&!t().includes(i)}function Gye(i,e){return f7(e)||gae(i)}function xVl(){return uLe(d1s,"Bundled skills","are")}function K$o(){let i=hMt();return`${f7()}:${i}:${i?t().join(","):""}`}function c1s(i,e){return i.type==="prompt"&&i.source==="builtin"&&Gye(i.name,e)}
export{f7,d1s,hMt,gae,Gye,xVl,K$o,c1s};
