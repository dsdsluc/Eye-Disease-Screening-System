// Greeting dictionary for the patient overview (/patient). `{name}` is the
// patient's full name; one is picked at random on every page load.
export const GREETINGS = [
  "Chào {name},",
  "Xin chào {name}!",
  "Chào mừng trở lại, {name}.",
  "Rất vui được gặp lại {name}.",
  "Chúc {name} một ngày tốt lành!",
  "Hôm nay đôi mắt của {name} thế nào?",
  "{name} ơi, cùng xem lại sổ khám mắt nhé.",
  "Chào {name}, mong mọi điều đều ổn.",
] as const;

/** A random greeting with the name filled in. Kept outside any component so
 * the randomness lives in a plain helper, not in render. */
export function pickGreeting(name: string): string {
  const template = GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
  return template.replace("{name}", name);
}
