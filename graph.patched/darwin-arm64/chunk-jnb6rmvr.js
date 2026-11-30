// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Ak,nZl,bDe}from"./chunk-e3hksk7s.js";import{s}from"./chunk-e49737k9.js";import{Rt}from"./chunk-bvxf13mq.js";import{x1r}from"./chunk-72hh81jg.js";function k7(i){return s.CLAUDE_CODE_DISABLE_BUNDLED_SKILLS||(i??Rt()).disableBundledSkills===!0}var IWs="allow_bundled_skills";function UMt(){return!Ak(IWs)}function t(){return nZl()??x1r}function Rae(i){return UMt()&&!t().includes(i)}function r9(i,e){return k7(e)||Rae(i)}function jql(){return bDe(IWs,"Bundled skills","are")}function ZUr(){let i=UMt();return`${k7()}:${i}:${i?t().join(","):""}`}function MWs(i,e){return i.type==="prompt"&&i.source==="builtin"&&r9(i.name,e)}
export{k7,IWs,UMt,Rae,r9,jql,ZUr,MWs};
