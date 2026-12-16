// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{sn}from"./chunk-gjwxd6ta.js";import{jTl}from"./chunk-fq96j556.js";import{r}from"./chunk-3sgya0kt.js";import{ne}from"./chunk-nr4akrds.js";import{realpathSync as i}from"fs";var n=78,d="Not starting: the folder picked for this session is no longer where it was when it was checked (moved, removed, or replaced with a link).",s={realCwd:()=>i.native(ne().cwd()),exit:(e)=>process.exit(e),writeError:(e)=>{process.stderr.write(e+`
`)}};function YCr(e=s){let o=r.CLAUDE_CODE_BRIDGE_CHILD_START_DIR;if(r.unset("CLAUDE_CODE_BRIDGE_CHILD_START_DIR"),o===void 0)return;jTl(!0);let t;try{t=e.realCwd()}catch{t=void 0}if(t===void 0||sn(t)!==sn(o))e.writeError(d),e.exit(n)}
export{YCr};
