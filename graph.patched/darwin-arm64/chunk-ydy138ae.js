// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{um}from"./chunk-2zpkqm46.js";import{J,_t}from"./chunk-xq602sdx.js";var d=J(function(i){Object.defineProperty(i,"__esModule",{value:!0});i.getMachineId=void 0;var t=_t("fs"),r=um();async function s(){let c=["/etc/machine-id","/var/lib/dbus/machine-id"];for(let a of c)try{return(await t.promises.readFile(a,{encoding:"utf8"})).trim()}catch(e){r.diag.debug(`error reading machine id: ${e}`)}return}i.getMachineId=s});export default d();
