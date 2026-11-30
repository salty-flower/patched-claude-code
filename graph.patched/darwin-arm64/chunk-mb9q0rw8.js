// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{i}from"./chunk-8k72f2yb.js";import{$ee}from"./chunk-4pcrqbsx.js";function z6a(o,t){try{o.toolState.get($ee).add(t,o.abortController)}catch(r){i(r)}}function Ves(o){try{o.toolState.get($ee).forget(o.abortController.signal)}catch(t){i(t)}}function Kes(o){try{let t=o.abortController.signal;if(!o.toolState.get($ee).endedTurns.has(t))return!1;if(!t.aborted)o.abortController.abort("end_conversation");return!0}catch(t){return i(t),!1}}function mZo(o,t){try{o.toolState.get($ee).declinedTurns.add(t)}catch(r){i(r)}}function Rli(o,t){try{if(!o.toolState.get($ee).declinedTurns.delete(t))return!1;return o.abortController.abort(),((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-4cezgtq8.js").holdQueuedReports(o.messageQueue),!0}catch(r){return i(r),!1}}
export{z6a,Ves,Kes,mZo,Rli};
