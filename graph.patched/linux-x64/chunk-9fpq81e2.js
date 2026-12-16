// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.337
import{L}from"./chunk-dw4qt6hy.js";import{i}from"./chunk-j9mjsar2.js";import{J}from"./chunk-09r5vyfa.js";import{q7}from"./chunk-6sqn551m.js";import{JGe}from"./chunk-xz5e0a73.js";import{NJo}from"./chunk-7m4h2daz.js";import{TQ}from"./chunk-c358ex7d.js";import{Sd}from"./chunk-ssj82m44.js";function iPn(){try{return TQ()&&NJo()}catch(r){return i(L(r)),!0}}function fY(r){try{let o=J(),n=o.hookRegistrationEpoch!==r.epoch||o.loadedModules!==r.modules;return r.wasUnknown||iPn()||n&&q7()&&NJo()}catch(o){return i(L(o)),!0}}function Qen({isRunReached:r}){try{return iPn()||J().loadedModules.some((o)=>!Sd(o)&&JGe(o.args.pluginStorageId)&&(o.hooks("prompt.submit")||!r&&o.hooks("command.run")))}catch(o){return i(L(o)),!0}}function y9(){let r=J();return{wasUnknown:iPn(),epoch:r.hookRegistrationEpoch,modules:r.loadedModules}}
export{iPn,fY,Qen,y9};
