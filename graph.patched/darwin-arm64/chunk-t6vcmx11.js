// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{vXn}from"./chunk-0sar3p2s.js";import{he,cy}from"./chunk-bvxf13mq.js";var r=["https://claude.fedstart.com/claude-downloads"];function e(){return he("policySettings")?.downloadsMirrorUrl??cy()?.downloadsMirrorUrl}function Rur(){return r.includes(e()??"")}function Ool(){let o=e();if(o!==void 0&&!r.includes(o))throw Error("Your organization's downloadsMirrorUrl setting must be https://claude.fedstart.com/claude-downloads. Ask your admin to correct it.");return o}function Tlt(o){return vXn(o&&Rur())}
export{Rur,Ool,Tlt};
