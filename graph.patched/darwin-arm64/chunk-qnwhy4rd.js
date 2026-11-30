// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{HAe,eX,iB}from"./chunk-bvxf13mq.js";import{qSa}from"./chunk-ybcm27m2.js";var xFo="tengu_reflective_sundae";function Yye(){if(!HAe())throw Error("the MDM settings have not been read yet");if(iB())throw Error("an admin-owned settings document could not be read");if(qSa()!==void 0)throw Error("the managed-settings path was overridden");let e=eX()[0]?.forceLoginOrgUUID;if(e===void 0)return;return typeof e==="string"?[e]:e}
export{xFo,Yye};
