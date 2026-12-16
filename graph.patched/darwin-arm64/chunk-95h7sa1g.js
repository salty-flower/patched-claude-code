// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{WTo}from"./chunk-zcwbv349.js";import{fe,yy}from"./chunk-whq6dad7.js";var r=["https://claude.fedstart.com/claude-downloads"];function e(){return fe("policySettings")?.downloadsMirrorUrl??yy()?.downloadsMirrorUrl}function r4r(){return r.includes(e()??"")}function Msd(){let o=e();if(o!==void 0&&!r.includes(o))throw Error("Your organization's downloadsMirrorUrl setting must be https://claude.fedstart.com/claude-downloads. Ask your admin to correct it.");return o}function CTt(o){return WTo(o&&r4r())}
export{r4r,Msd,CTt};
