// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{KH}from"./chunk-n2htk17z.js";var Yno="usage limit",$Wr=` (after ${Yno})`;function Xno(e,t=!1){let n=KH(e,t);if(n===void 0)return;return/^\d/.test(n)?`resets at ${n}`:`resets ${n}`}function o(e){let t=Xno(e);return t===void 0?Yno:`${Yno} ${t}`}function r({resetsAt:e,isHeldForLogin:t}){return t?"login changed \xB7 send a prompt to continue":o(e)}function J7l(e){return`Paused \xB7 ${r(e)}`}function Q7l(e){if(e.isHeldForLogin)return"Paused \xB7 login changed \xB7 continue it from the terminal";let t=Xno(e.resetsAt,!0)??"resets";return`Paused \xB7 continues after the ${Yno} ${t}`}function Wla(e){return[["paused",r(e)],["paused",e.isHeldForLogin?"login changed":Yno],["paused"]]}
export{Yno,$Wr,Xno,J7l,Q7l,Wla};
