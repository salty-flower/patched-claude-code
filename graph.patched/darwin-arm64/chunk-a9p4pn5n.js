// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{r}from"./chunk-3sgya0kt.js";import{UIo,rs,au,of,iy}from"./chunk-p6c67wxy.js";import{Dgn}from"./chunk-zcwbv349.js";import{vn}from"./chunk-r404fkn8.js";function o(){if(au()||iy())return null;if(vn()){let t=rs();if(t===void 0||!t.startsWith("remote")||UIo.has(t))return null;return Dgn()?null:"cloud"}if(r.CLAUDE_CODE_REMOTE)return null;return of()?"desktop":null}function Ads(){return r.CLAUDE_CODE_ARTIFACT_SHARE===!0&&o()!==null}
export{Ads};
