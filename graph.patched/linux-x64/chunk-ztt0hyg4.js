// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{L}from"./chunk-8wjf2a0h.js";import{i}from"./chunk-tf0snzjn.js";import{ae}from"./chunk-6bm6jz2w.js";import{B9}from"./chunk-w9a7qkz7.js";import{bet}from"./chunk-a25xy4js.js";import{$te}from"./chunk-22hfhse9.js";import{HPr}from"./chunk-v8v7m6j6.js";import{Jd}from"./chunk-q4qg42g7.js";function n(){try{return $te()&&HPr()}catch(r){return i(L(r)),!0}}function $2(r){try{let o=ae(),e=o.hookRegistrationEpoch!==r.epoch||o.loadedModules!==r.modules;return r.wasUnknown||n()||e&&B9()&&HPr()}catch(o){return i(L(o)),!0}}function P1t({isRunReached:r}){try{return n()||ae().loadedModules.some((o)=>!Jd(o)&&bet(o.args.pluginStorageId)&&(o.hooks("prompt.submit")||!r&&o.hooks("command.run")))}catch(o){return i(L(o)),!0}}function Tq(){let r=ae();return{wasUnknown:n(),epoch:r.hookRegistrationEpoch,modules:r.loadedModules}}
export{$2,P1t,Tq};
