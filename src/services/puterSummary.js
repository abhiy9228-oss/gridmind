export function extractTranscriptText(message) {

  if (!message) return "";

  if (message.type === "transcript") {
    return message.transcript || "";
  }

  return (
    message.transcript ||
    message.text ||
    message.content ||
    message.message ||
    ""
  );

}


export async function summarizeTranscript({
  transcript,
  studentName,
  className,
  period,
}) {

  if (!window.puter || !window.puter.ai) {
    console.log("Puter AI not loaded");

    return {
      reason: "Unknown",
      summary: "Puter not loaded",
    };
  }

  if (!transcript || transcript.trim().length < 30) {
    console.log("Transcript too short");

    return {
      reason: "No Reason",
      summary: "Conversation too short",
    };
  }

  const prompt = `
You are an AI assistant.

Extract ONLY the reason for absence.

Return ONLY JSON.

{
  "reason":"",
  "summary":""
}

Student: ${studentName}
Class: ${className}
Period: ${period}

Conversation:

${transcript}
`;

  try {

    const response = await window.puter.ai.chat(prompt);

    console.log("RAW PUTER RESPONSE");
    console.log(response);

    const text =
      response?.message?.content ||
      response?.text ||
      "";

    console.log("CONTENT");
    console.log(text);

    return JSON.parse(text);

  } catch (err) {

    console.error(err);

    return {
      reason: "Unknown",
      summary: "Failed",
    };

  }
}   