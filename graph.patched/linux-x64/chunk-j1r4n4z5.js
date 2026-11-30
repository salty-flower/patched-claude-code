// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{ZNr}from"./chunk-jtkg1tr4.js";import{lm}from"./chunk-xv20h9sv.js";import{J,_t}from"./chunk-5wansapc.js";var u=J(function(n){Object.defineProperty(n,"__esModule",{value:!0});n.getMachineId=void 0;var r=_t("fs"),i=ZNr(),t=lm();async function c(){try{return(await r.promises.readFile("/etc/hostid",{encoding:"utf8"})).trim()}catch(e){t.diag.debug(`error reading machine id: ${e}`)}try{return(await i.execAsync("kenv -q smbios.system.uuid")).stdout.trim()}catch(e){t.diag.debug(`error reading machine id: ${e}`)}return}n.getMachineId=c});export default u();
