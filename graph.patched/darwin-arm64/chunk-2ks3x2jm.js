// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{gy,abe}from"./chunk-t2dc0fpd.js";import{ki}from"./chunk-93f0qkkf.js";import{v3t}from"./chunk-9gxfyswp.js";import{basename as l,dirname as t}from"path";function jPo(e){return`pr-${e}`}function Jgn(e){return v3t(e)}function GPo(e){return[Jgn(e)]}function wIe(e){let r=abe(e);return r===null?null:{checkout:r,home:v3t(r)}}function u(e){let r=/\d+$/.exec(e)?.[0];return r!==void 0&&e===jPo(Number(r))}function n(e,r){for(let o=e;;o=t(o)){if(o===r||u(l(o))&&abe(o)!==null)return!0;if(t(o)===o)return!1}}function uLl(e){let r=ki(),o=r?.hookBased===!0&&u(r.worktreeName)?gy(r.worktreePath)??r.worktreePath:null;return n(gy(e)??e,o)||n(e,o)}
export{jPo,Jgn,GPo,wIe,uLl};
