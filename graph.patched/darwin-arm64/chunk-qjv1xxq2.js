// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{rt,kl,Fn}from"./chunk-bhankhfx.js";import{Es}from"./chunk-mv82w4aa.js";import{It,bn,io,aR,Yt}from"./chunk-0sar3p2s.js";import{nx,FA}from"./chunk-yc52gktf.js";import{Gtr}from"./chunk-ay6yrxat.js";import{randomUUID as o}from"crypto";var t="You can continue now. Continue the task you were working on when the usage limit was reached; do not repeat work that is already complete.";function N4a(e){return e===t}function Che(){return It()&&bn()?.billingType!=="usage_based"&&Es()&&kl()&&!Fn()&&!Yt()}function j1t(e){return Che()&&nx(e)&&e.rateLimitType==="five_hour"}var i=["five_hour","seven_day","seven_day_overage_included","seven_day_opus","seven_day_sonnet"];function Wuo(e){return Che()&&nx(e)&&e.rateLimitType!==void 0&&i.includes(e.rateLimitType)}function $8e(){return Gtr(io(),aR())}function U8e(){FA({agentId:rt(),mode:"prompt",priority:"later",value:t,uuid:o(),origin:{kind:"auto-continuation"},isMeta:!0,skipSlashCommands:!0})}
export{N4a,Che,j1t,Wuo,$8e,U8e};
