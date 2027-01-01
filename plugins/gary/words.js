// What Gary says. Short, dry and a little tired.
export const LINES = {
  hello: ["Oh. Hello.", "I live here now.", "Is this the office?"],
  pet: ["Hehe.", "Again.", "I was working.", "Left a bit.", "OK, one more.", "This is in my contract."],
  cookie: ["Crunchy.", "10 out of 10.", "So this is my salary.", "One more?", "I share with nobody."],
  full: ["I need to lie down."],
  thrown: ["Wheee!", "AGAIN!", "I can see my chat from here.", "Who taught you that?"],
  dizzy: ["Ow.", "Which way is up?", "I meant to do that."],
  done: ["Done! Did you test it?", "We did it. Well, they did it.", "Finished. I helped.", "Ship it. Or read it first.", "That was fast. For once."],
  failed: ["That was not me.", "Ow. Look at that one.", "It was like that when I got here."],
  asking: ["A chat has a question.", "Somebody needs you.", "They won't go on without you."],
  woken: ["I was resting my eyes.", "Five more minutes.", "Is it done?"],
};

let last = "";
export function pick(kind) {
  const lines = LINES[kind].filter((line) => line !== last);
  last = lines[Math.floor(Math.random() * lines.length)] ?? LINES[kind][0];
  return last;
}
