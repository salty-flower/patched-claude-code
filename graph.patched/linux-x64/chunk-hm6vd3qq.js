// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{qSr}from"./chunk-e87mrgwm.js";import{Kae,hve,hy,M2,lP}from"./chunk-qzxj00db.js";var khn="tengu_reflective_sundae",R_t=[""];function Ays(e){return(typeof e==="string"?[e]:e??[]).flatMap((n)=>[n,n.trim().toLowerCase()])}function Cys(){let e=hy()?.forceLoginOrgUUID;{let n=e===void 0?hve():void 0;if(n!==void 0)return{name:"allowedAdminConsoleOrgUUIDs",orgs:n.length===0?"":n}}return{name:"forceLoginOrgUUID",orgs:e}}function jue(){if(!Kae())throw Error("the MDM settings have not been read yet");if(lP())throw Error("an admin-owned settings document could not be read");if(qSr()!==void 0)throw Error("the managed-settings path was overridden");let e=M2()[0]?.forceLoginOrgUUID;if(e===void 0)return;return typeof e==="string"?[e]:e}
export{khn,R_t,Ays,Cys,jue};
