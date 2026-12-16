// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{abr}from"./chunk-0tke9r7c.js";import{ele,HEe,yy,F6,fx}from"./chunk-whq6dad7.js";var mgn="tengu_reflective_sundae",J_t=[""];function wws(e){return(typeof e==="string"?[e]:e??[]).flatMap((n)=>[n,n.trim().toLowerCase()])}function bws(){let e=yy()?.forceLoginOrgUUID;{let n=e===void 0?HEe():void 0;if(n!==void 0)return{name:"allowedAdminConsoleOrgUUIDs",orgs:n.length===0?"":n}}return{name:"forceLoginOrgUUID",orgs:e}}function tfe(){if(!ele())throw Error("the MDM settings have not been read yet");if(fx())throw Error("an admin-owned settings document could not be read");if(abr()!==void 0)throw Error("the managed-settings path was overridden");let e=F6()[0]?.forceLoginOrgUUID;if(e===void 0)return;return typeof e==="string"?[e]:e}
export{mgn,J_t,wws,bws,tfe};
