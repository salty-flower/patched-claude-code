// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-xc5r471z.js";import{Mer,cs,Bh,ru,wE}from"./chunk-3h03n3jx.js";import{wn}from"./chunk-r1abt1gf.js";import{ZYt}from"./chunk-6bm6jz2w.js";function r(){if(Bh()||wE())return null;if(wn()){let t=cs();if(t===void 0||!t.startsWith("remote")||Mer.has(t))return null;return ZYt()?null:"cloud"}if(s.CLAUDE_CODE_REMOTE)return null;return ru()?"desktop":null}function XPo(){return s.CLAUDE_CODE_ARTIFACT_SHARE===!0&&r()!==null}
export{XPo};
