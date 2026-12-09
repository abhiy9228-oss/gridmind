import vapi from "./vapi";

export function registerVapiEvents({

    onStart,

    onEnd,

    onMessage,

    onError

}) {

    vapi.removeAllListeners();

    vapi.on("call-start", () => {

        console.log("Call Started");

        onStart && onStart();

    });

    vapi.on("call-end", () => {

        console.log("Call Ended");

        onEnd && onEnd();

    });

    vapi.on("message", (message) => {

        console.log(message);

        onMessage && onMessage(message);

    });

    vapi.on("error", (error) => {

        console.log(error);

        onError && onError(error);

    });

}