// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{basename as t,join as o}from"path";var Njt="bundles",ccs=3600000,r_r=o("claude.app","Contents","MacOS","claude"),n=String.raw`(\d[A-Za-z0-9._+-]*)@[0-9a-f]{12}\.[0-9a-f]{8}`,o_r=new RegExp(`^${n}$`),r=new RegExp(String.raw`[\\/]versions[\\/]bundles[\\/]${n}[\\/]claude\.app[\\/]Contents[\\/]MacOS[\\/]claude$`);function nce(e){return r.exec(e)?.[1]}function s_r(e){return nce(e)??t(e)}function Fjt(e){return e.uid===process.getuid?.()&&(e.mode&18)===0}
export{Njt,ccs,r_r,o_r,nce,s_r,Fjt};
