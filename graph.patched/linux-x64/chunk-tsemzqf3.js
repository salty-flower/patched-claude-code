// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{UTo}from"./chunk-v1kyay09.js";import{fe,hy}from"./chunk-qzxj00db.js";var r=["https://claude.fedstart.com/claude-downloads"];function e(){return fe("policySettings")?.downloadsMirrorUrl??hy()?.downloadsMirrorUrl}function Wis(){return r.includes(e()??"")}function YNd(){let o=e();if(o!==void 0&&!r.includes(o))throw Error("Your organization's downloadsMirrorUrl setting must be https://claude.fedstart.com/claude-downloads. Ask your admin to correct it.");return o}function QPt(o){return UTo(o&&Wis())}
export{Wis,YNd,QPt};
