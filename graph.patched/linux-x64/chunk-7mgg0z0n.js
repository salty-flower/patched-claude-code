// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{Qte,u$}from"./chunk-89607rrd.js";import{AIe}from"./chunk-51bna2f6.js";import{Gc}from"./chunk-0e0s0ps8.js";function t(e){return AIe(e)&&Gc(e)}function s(e){return e.mode==="poll-event"&&e.pollEvent?.kind===Qte&&Gc(e)}function XMs(e){e.setPassive?.(t,!0),u$(e.removeByFilter(s),"a stop ended the scripts this status line describes")}export{XMs};
