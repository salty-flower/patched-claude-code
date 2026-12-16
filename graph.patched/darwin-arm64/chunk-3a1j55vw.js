// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{nfe}from"./chunk-rtq0zmjm.js";import{Oc}from"./chunk-sb0wg4hp.js";import{Oh}from"./chunk-qtezsymf.js";import{Aue,zw}from"./chunk-jj8th01w.js";import{Mg}from"./chunk-z991rxc2.js";function hen(e){return e.shouldQuery===!1&&e.queryHeldForNextTurn!==!0||zw(e)||e.pollEmptyDispatch===!0||e.passive===!0||e.waitsOutStop===!0}function _ql(e){return e.inboundOrigin===nfe&&e.isMeta===!0&&e.shouldQuery===!1&&e.queryHeldForNextTurn!==!0&&!Mg(e.value)}function yql(e){return e.every((t)=>(t.type!=="assistant"||Oh(t))&&(t.type!=="user"||t.queueTranscriptOnly===!0))}function kTe(e){return e.mode==="prompt"&&e.isMeta!==!0&&!hen(e)&&Oc(e.origin)}function PUt(e){return zw(e)&&e.pollEvent!==void 0&&!Aue(e.pollEvent.kind)}function lVs(e){return PUt(e)&&e.pollEvent?.provenance?.authority==="human-principal"}
export{hen,_ql,yql,kTe,PUt,lVs};
