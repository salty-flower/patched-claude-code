// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{basename as n,join as o}from"path";var Xpn="bundles",Bhs=27,jhs=3600000,Elr=o("claude.app","Contents","MacOS","claude"),t=String.raw`(\d[A-Za-z0-9._+-]*)@[0-9a-f]{12}\.[0-9a-f]{8}`,tko=new RegExp(`^${t}$`),fMt=".unlinked-",r=new RegExp(String.raw`[\\/]versions[\\/]bundles[\\/]${t}[\\/]claude\.app[\\/]Contents[\\/]MacOS[\\/]claude$`);function vue(e){return r.exec(e)?.[1]}function $4t(e){return vue(e)??n(e)}function Jpn(e){return Number(e.uid)===process.getuid?.()&&(Number(e.mode)&18)===0}
export{Xpn,Bhs,jhs,Elr,tko,fMt,vue,$4t,Jpn};
