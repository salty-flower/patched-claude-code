// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{cs}from"./chunk-fq96j556.js";import{zFd}from"./chunk-rpx12bx3.js";import{X3t}from"./chunk-k27b6jjp.js";var n=["PATH","HOME","USERPROFILE","SystemRoot","TMPDIR","TEMP","TMP","LANG","LC_ALL","TERM","NO_COLOR","FORCE_COLOR","USER_TYPE","CLAUDE_CONFIG_DIR",...zFd];function u6s(r){let o={};for(let t of n){let e=r[t];if(e!==void 0)o[t]=e}return{...o,...X3t()}}function cyc(r){return cs()===null?r:{...r,CLAUDE_CODE_DISABLE_FEATURE_FLAGS:"1"}}export{u6s,cyc};
