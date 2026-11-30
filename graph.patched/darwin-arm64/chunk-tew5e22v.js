// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{basename as t,join as o}from"path";var cjt="bundles",Pus=3600000,K_o=o("claude.app","Contents","MacOS","claude"),n=String.raw`(\d[A-Za-z0-9._+-]*)@[0-9a-f]{12}\.[0-9a-f]{8}`,q_o=new RegExp(`^${n}$`),r=new RegExp(String.raw`[\\/]versions[\\/]bundles[\\/]${n}[\\/]claude\.app[\\/]Contents[\\/]MacOS[\\/]claude$`);function _ce(e){return r.exec(e)?.[1]}function Y_o(e){return _ce(e)??t(e)}function ujt(e){return e.uid===process.getuid?.()&&(e.mode&18)===0}
export{cjt,Pus,K_o,q_o,_ce,Y_o,ujt};
