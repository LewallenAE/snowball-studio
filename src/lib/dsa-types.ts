export const difficulties = ["Intro","Easy","Medium","Hard","Nightmare","Wizard"] as const;
export type Difficulty = typeof difficulties[number];
export type Challenge = {
  title:string; problem:string; constraints:string; difficulty:Difficulty;
  cases:[unknown,unknown][]; token:string;
};
