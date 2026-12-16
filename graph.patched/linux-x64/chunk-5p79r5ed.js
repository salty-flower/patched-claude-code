// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{dE,joc,v2e}from"./chunk-crkfqaak.js";import{r}from"./chunk-yqe5b9pc.js";import{Ct}from"./chunk-qzxj00db.js";import{Tys}from"./chunk-gdc5dppz.js";function xne(i){return r.CLAUDE_CODE_DISABLE_BUNDLED_SKILLS||(i??Ct()).disableBundledSkills===!0}var Jki="allow_bundled_skills";function c4t(){return!dE(Jki)}function t(){return joc()??Tys}function Sge(i){return c4t()&&!t().includes(i)}function yxe(i,e){return xne(e)||Sge(i)}function g2d(){return v2e(Jki,"Bundled skills","are")}function Lps(){let i=c4t();return`${xne()}:${i}:${i?t().join(","):""}`}function AGn(i,e){return i.type==="prompt"&&i.source==="builtin"&&yxe(i.name,e)}
export{xne,Jki,c4t,Sge,yxe,g2d,Lps,AGn};
