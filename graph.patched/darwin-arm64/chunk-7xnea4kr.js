// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-7f9wwz2z.js";import{c,a}from"./chunk-ggw9fgdz.js";import{bOe,j3,A2}from"./chunk-yc52gktf.js";import{r1}from"./chunk-5gn1q3ep.js";import{cNe}from"./chunk-5vvdvhsf.js";async function nvt(){r1(),A2(),bOe(),j3.emit();try{await cNe.rehome(),c("skill_directory_reload")}catch(r){t(`directory change: re-targeting the skill watcher failed (continuing with the previous watch): ${r}`,{level:"error"}),a("skill_directory_reload","rehome_failed")}}
export{nvt};
