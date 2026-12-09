const person =
  "(?:(?:a|an|the|your) )?(?:(?:real|live|support|human) )?(?:human(?! resources)|agent|representative|person|someone)\\b";
const request = new RegExp(
  [
    `\\b(?:talk|speak|chat) (?:to|with) ${person}`,
    `\\b(?:connect|transfer|escalate|put) (?:me )?(?:through )?(?:to|with) ${person}`,
    `\\b(?:need|want|get me|give me|contact|reach) ${person}`,
    // The whole message is the request, e.g. "agent please".
    "^(?:(?:real|live|human) )?(?:human|agent|representative)(?:,? please)?[.!?]*$",
  ].join("|"),
  "i",
);

// ponytail: English phrase matching; classify intent with the model if real requests slip through.
export const asksForHuman = (message: string): boolean => request.test(message.trim());

export const asksForManager = (message: string): boolean =>
  /\b(manager|supervisor)\b/i.test(message);
