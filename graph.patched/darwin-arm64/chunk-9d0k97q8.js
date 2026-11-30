// @bun @bytecode
// (c) Anthropic PBC. All rights reserved. Use is subject to the Legal Agreements outlined here: https://code.claude.com/docs/en/legal-and-compliance.

// Version: 2.1.332
import{D}from"./chunk-kn4g4q73.js";import{i}from"./chunk-8k72f2yb.js";import{ae}from"./chunk-0sar3p2s.js";import{JY}from"./chunk-9ew7jhcn.js";import{Let}from"./chunk-jfetr62g.js";import{Jte}from"./chunk-t3ak17bp.js";import{RPo}from"./chunk-zjmra8kh.js";import{Qd}from"./chunk-21mty76x.js";function n(){try{return Jte()&&RPo()}catch(r){return i(D(r)),!0}}function Vz(r){try{let o=ae(),e=o.hookRegistrationEpoch!==r.epoch||o.loadedModules!==r.modules;return r.wasUnknown||n()||e&&JY()&&RPo()}catch(o){return i(D(o)),!0}}function YBt({isRunReached:r}){try{return n()||ae().loadedModules.some((o)=>!Qd(o)&&Let(o.args.pluginStorageId)&&(o.hooks("prompt.submit")||!r&&o.hooks("command.run")))}catch(o){return i(D(o)),!0}}function MK(){let r=ae();return{wasUnknown:n(),epoch:r.hookRegistrationEpoch,modules:r.loadedModules}}
export{Vz,YBt,MK};
