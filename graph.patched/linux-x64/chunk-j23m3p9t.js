// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var _=["BUN_GC_TIMER_INTERVAL","MIMALLOC_PURGE_HOLES_MIN_INTERVAL","BUN_IDLE_GC_SECONDS","MIMALLOC_PURGE_DELAY","BUN_JSC_useFTLJIT","BUN_JSC_percentCPUPerMBForEdenTimer","BUN_JSC_percentCPUPerMBForFullTimer"],u=new Set(["","0","false","no","off"]),n={isNoted:!1,namesSet:void 0,purgeDelayMs:void 0,isCollectionTimerOff:void 0};function d(e){return e!==void 0&&!u.has(e.toLowerCase())}function _0c(){if(n.isNoted)return;n.isNoted=!0;try{let e=process.env,r=0;for(let[s,f]of _.entries())if(e[f])r|=1<<s;let t=e.MIMALLOC_PURGE_DELAY,o=t!==void 0&&/^\d{1,7}$/.test(t)?Number(t):void 0,i=d(e.BUN_GC_TIMER_DISABLE);if(n.purgeDelayMs=o,n.isCollectionTimerOff=i,n.namesSet=r,e.CLAUDE_CODE_GC_TIMER_FOR_THIS_PROCESS)delete e.BUN_GC_TIMER_INTERVAL,delete e.CLAUDE_CODE_GC_TIMER_FOR_THIS_PROCESS}catch{}}function q_r(){return n.namesSet}function Y_r(){return n.purgeDelayMs}function mAs(){return n.isCollectionTimerOff}
export{_0c,q_r,Y_r,mAs};
