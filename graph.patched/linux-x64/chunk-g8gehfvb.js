// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{Jko}from"./chunk-xx2hnkrr.js";var Un="Skill",jW="skill__",uTi="This list is shortened to save room: a description that ends in \u2026 is cut there. The skills themselves are not cut. When a request fits a skill's name or the shown part of its description, use the skill.",fXa=["Base directory for this skill: ",'This skill is served by MCP server "'],fTi=`${fXa[0]}none given on this line

`,t2n="(Reload of /";function jgs(e){return typeof e==="string"&&e.startsWith(fTi)?e.slice(fTi.length):e}function e8e(e){return jW+e.replaceAll(":","__").replace(/[^a-zA-Z0-9_-]/g,"_")}function Wgs(e){let i=[...e.aliases??[],...e.shedAliases??[],...e.unqualifiedName!=null?[e.unqualifiedName]:[],...Jko(e),...e.directoryListingName!==void 0?[e.directoryListingName]:[]];return i.length?i.map(e8e):void 0}
export{Un,jW,uTi,fXa,fTi,t2n,jgs,e8e,Wgs};
