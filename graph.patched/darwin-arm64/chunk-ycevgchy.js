// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{gEo}from"./chunk-qfwp294j.js";var Un="Skill",qj="skill__",cRi="This list is shortened to save room: a description that ends in \u2026 is cut there. The skills themselves are not cut. When a request fits a skill's name or the shown part of its description, use the skill.",OZa=["Base directory for this skill: ",'This skill is served by MCP server "'],uRi=`${OZa[0]}none given on this line

`,szn="(Reload of /";function Kys(e){return typeof e==="string"&&e.startsWith(uRi)?e.slice(uRi.length):e}function h8e(e){return qj+e.replaceAll(":","__").replace(/[^a-zA-Z0-9_-]/g,"_")}function qys(e){let i=[...e.aliases??[],...e.shedAliases??[],...e.unqualifiedName!=null?[e.unqualifiedName]:[],...gEo(e),...e.directoryListingName!==void 0?[e.directoryListingName]:[]];return i.length?i.map(h8e):void 0}
export{Un,qj,cRi,OZa,uRi,szn,Kys,h8e,qys};
