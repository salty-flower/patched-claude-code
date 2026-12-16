// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
var e={isDiskless:()=>!1,isDisklessProcess:()=>!1,reportBuilt:()=>{}};function mpc(o){e=o}function CTe(){return e.isDiskless()}function EMs(){return e.isDisklessProcess()}var r="NoConfigHomeError";function v7t(o){try{return typeof o==="object"&&o!==null&&"name"in o&&o.name===r}catch{return!1}}
export{mpc,CTe,EMs,v7t};
