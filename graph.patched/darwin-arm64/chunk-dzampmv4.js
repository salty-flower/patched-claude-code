// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{_X}from"./chunk-hdqga7ne.js";import{ce}from"./chunk-9pm36188.js";import{nne,OIe}from"./chunk-km4qswn9.js";function dKe(){return ce()&&nne()&&!_X()}function wTd(t){return dKe()&&OIe(t)}var E=750,l=3000;function bTd(){return{debounceMs:E,maxWaitMs:l}}function kTd({news:t,subscribe:d,signal:o,settled:n,nothingToLingerFor:m,debounceMs:f,maxWaitMs:p}){return new Promise((c)=>{let r=!1,i,u,b=d(s);function e(){if(r)return;r=!0,clearTimeout(i),clearTimeout(u),b(),o.removeEventListener("abort",e),n?.removeEventListener("abort",a),c()}function a(){s()}function s(){if(r||t().length===0&&n?.aborted!==!0)return;if(n?.aborted===!0&&m?.()===!0){e();return}if(clearTimeout(i),i=setTimeout(e,f),u===void 0)u=setTimeout(e,p)}if(o.aborted){e();return}o.addEventListener("abort",e,{once:!0}),n?.addEventListener("abort",a,{once:!0}),s()})}
export{dKe,wTd,bTd,kTd};
