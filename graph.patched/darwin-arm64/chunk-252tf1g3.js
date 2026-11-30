// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-7f9wwz2z.js";import{HS,_D}from"./chunk-fvcpr3mh.js";import{eN}from"./chunk-4ztb2xah.js";import{rA}from"./chunk-et4mkp84.js";function kK(e){let s=HS(),o=!!e.isAutoModeAvailable&&s;if(!o)t(`[auto-mode] canCycleToAuto=false: ctx.isAutoModeAvailable=${e.isAutoModeAvailable} isAutoModeGateEnabled=${s} reason=${_D()}`);return o}function Duo(e){return!!e.isBypassPermissionsModeAvailable&&!rA()}function W1t(e){switch(e.mode){case"default":return"acceptEdits";case"acceptEdits":return"plan";case"plan":if(Duo(e))return"bypassPermissions";if(kK(e))return"auto";return"default";case"bypassPermissions":if(kK(e))return"auto";return"default";case"dontAsk":return"default";default:return"default"}}function Lfi(e,s){let o=W1t(e);return{nextMode:o,context:eN(e.mode,o,e,s)}}
export{kK,Duo,W1t,Lfi};
