// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{s}from"./chunk-e49737k9.js";import{bto,cs,Gh,iu,bE}from"./chunk-d3eg5azc.js";import{wn}from"./chunk-fa9bfc1w.js";import{A8t}from"./chunk-0sar3p2s.js";function r(){if(Gh()||bE())return null;if(wn()){let t=cs();if(t===void 0||!t.startsWith("remote")||bto.has(t))return null;return A8t()?null:"cloud"}if(s.CLAUDE_CODE_REMOTE)return null;return iu()?"desktop":null}function oIr(){return s.CLAUDE_CODE_ARTIFACT_SHARE===!0&&r()!==null}
export{oIr};
