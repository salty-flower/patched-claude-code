// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{t}from"./chunk-625sh1p3.js";import{MS,gL}from"./chunk-zqsqk5py.js";import{QH}from"./chunk-hx2efbf3.js";import{nC}from"./chunk-2bxdchvg.js";function mq(e){let s=MS(),o=!!e.isAutoModeAvailable&&s;if(!o)t(`[auto-mode] canCycleToAuto=false: ctx.isAutoModeAvailable=${e.isAutoModeAvailable} isAutoModeGateEnabled=${s} reason=${gL()}`);return o}function Jcr(e){return!!e.isBypassPermissionsModeAvailable&&!nC()}function _Bt(e){switch(e.mode){case"default":return"acceptEdits";case"acceptEdits":return"plan";case"plan":if(Jcr(e))return"bypassPermissions";if(mq(e))return"auto";return"default";case"bypassPermissions":if(mq(e))return"auto";return"default";case"dontAsk":return"default";default:return"default"}}function fui(e,s){let o=_Bt(e);return{nextMode:o,context:QH(e.mode,o,e,s)}}
export{mq,Jcr,_Bt,fui};
