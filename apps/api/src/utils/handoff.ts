export const asksForManager = (message: string): boolean =>
  /\b(manager|supervisor)\b/i.test(message);
