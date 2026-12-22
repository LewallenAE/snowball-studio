import type { Track, Unit } from "../types";
import ai from "./ai";
import backend from "./backend";
import go from "./go";
import platform from "./platform";
import postgres from "./postgres";
import python from "./python";
import raven from "./raven";
import lease from "./lease";
import setup from "./setup";

export const interviewDefenseByLesson: NonNullable<Unit["interviewDefense"]> = {
  ...setup,
  ...go,
  ...postgres,
  ...backend,
  ...python,
  ...ai,
  ...platform,
  ...raven,
  ...lease,
};

export function withInterviewDefense(track: Track): Track {
  return {
    ...track,
    units: track.units.map((unit) => {
      const interviewDefense: NonNullable<Unit["interviewDefense"]> = {};
      for (const { id } of unit.chunks) {
        const entries = interviewDefenseByLesson[id];
        if (entries?.length) interviewDefense[id] = entries;
      }
      return Object.keys(interviewDefense).length
        ? { ...unit, interviewDefense }
        : unit;
    }),
  };
}
