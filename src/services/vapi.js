import VapiModule from "@vapi-ai/web";

console.log("Module:", VapiModule);
console.log("Module.default:", VapiModule?.default);

const Vapi = VapiModule?.default ?? VapiModule;

const publicKey = import.meta.env.VITE_VAPI_PUBLIC_KEY;

const vapi = publicKey ? new Vapi(publicKey) : null;

export const isVapiConfigured = Boolean(publicKey);

export default vapi;