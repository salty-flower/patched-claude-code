// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{i}from"./chunk-tf0snzjn.js";import{Cee}from"./chunk-a0egm940.js";function qza(o,t){try{o.toolState.get(Cee).add(t,o.abortController)}catch(r){i(r)}}function FZo(o){try{o.toolState.get(Cee).forget(o.abortController.signal)}catch(t){i(t)}}function $Zo(o){try{let t=o.abortController.signal;if(!o.toolState.get(Cee).endedTurns.has(t))return!1;if(!t.aborted)o.abortController.abort("end_conversation");return!0}catch(t){return i(t),!1}}function SQr(o,t){try{o.toolState.get(Cee).declinedTurns.add(t)}catch(r){i(r)}}function aai(o,t){try{if(!o.toolState.get(Cee).declinedTurns.delete(t))return!1;return o.abortController.abort(),((...args)=>{const value=import.meta.require(...args);return typeof args[0]==="string"&&args[0].endsWith(".embedded.txt")?value.default:value})("./chunk-5qyavya5.js").holdQueuedReports(o.messageQueue),!0}catch(r){return i(r),!1}}
export{qza,FZo,$Zo,SQr,aai};
