// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{uA,Wic,M6e}from"./chunk-n8qepb3w.js";import{r}from"./chunk-3sgya0kt.js";import{vt}from"./chunk-whq6dad7.js";import{Sws}from"./chunk-gk6fy8v5.js";function Pne(i){return r.CLAUDE_CODE_DISABLE_BUNDLED_SKILLS||(i??vt()).disableBundledSkills===!0}var _Ei="allow_bundled_skills";function I4t(){return!uA(_Ei)}function t(){return Wic()??Sws}function Ege(i){return I4t()&&!t().includes(i)}function sZ(i,e){return Pne(e)||Ege(i)}function NVd(){return M6e(_Ei,"Bundled skills","are")}function Bms(){let i=I4t();return`${Pne()}:${i}:${i?t().join(","):""}`}function Y2n(i,e){return i.type==="prompt"&&i.source==="builtin"&&sZ(i.name,e)}
export{Pne,_Ei,I4t,Ege,sZ,NVd,Bms,Y2n};
