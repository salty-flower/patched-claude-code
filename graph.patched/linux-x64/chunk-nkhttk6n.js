// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{wCe,G7,n1}from"./chunk-xygbzv11.js";import{oya}from"./chunk-fwa49gns.js";var LNr="tengu_reflective_sundae";function Lye(){if(!wCe())throw Error("the MDM settings have not been read yet");if(n1())throw Error("an admin-owned settings document could not be read");if(oya()!==void 0)throw Error("the managed-settings path was overridden");let e=G7()[0]?.forceLoginOrgUUID;if(e===void 0)return;return typeof e==="string"?[e]:e}
export{LNr,Lye};
