// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{N7n}from"./chunk-6bm6jz2w.js";import{me,ay}from"./chunk-xygbzv11.js";var r=["https://claude.fedstart.com/claude-downloads"];function e(){return me("policySettings")?.downloadsMirrorUrl??ay()?.downloadsMirrorUrl}function bco(){return r.includes(e()??"")}function ytl(){let o=e();if(o!==void 0&&!r.includes(o))throw Error("Your organization's downloadsMirrorUrl setting must be https://claude.fedstart.com/claude-downloads. Ask your admin to correct it.");return o}function ilt(o){return N7n(o&&bco())}
export{bco,ytl,ilt};
