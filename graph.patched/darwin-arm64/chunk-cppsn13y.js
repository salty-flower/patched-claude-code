// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{t}from"./chunk-nr4akrds.js";import{cd}from"./chunk-zcwbv349.js";import{mS,uL}from"./chunk-e6tajm8b.js";import{tB}from"./chunk-aessmtnc.js";import{XH}from"./chunk-b6gwcx10.js";function _5(e){let s=mS(),o=!!e.isAutoModeAvailable&&s;if(!o)t(`[auto-mode] canCycleToAuto=false: ctx.isAutoModeAvailable=${e.isAutoModeAvailable} isAutoModeGateEnabled=${s} reason=${uL()}`);return o}function hWo(e){return!!e.isBypassPermissionsModeAvailable&&!XH()}function zEt(e){if(cd())return e.mode==="auto"||_5(e)?"auto":e.mode;switch(e.mode){case"default":return"acceptEdits";case"acceptEdits":return"plan";case"plan":if(hWo(e))return"bypassPermissions";if(_5(e))return"auto";return"default";case"bypassPermissions":if(_5(e))return"auto";return"default";case"dontAsk":return"default";default:return"default"}}function rra(e,s){let o=zEt(e);return{nextMode:o,context:tB(e.mode,o,e,s)}}
export{_5,hWo,zEt,rra};
