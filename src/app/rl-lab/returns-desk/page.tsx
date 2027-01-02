import { readFileSync } from "node:fs";
import { join } from "node:path";
import ReturnsLab from "./returns-lab";
import type { Notebook } from "./pilot";

export const metadata = {
  title: "Returns desk · RL Research Lab · Snowball Studio",
};

function read(name: string): Notebook {
  return JSON.parse(
    readFileSync(join(process.cwd(), "examples/returns-desk", name), "utf8"),
  );
}

export default function Page() {
  return (
    <ReturnsLab
      notebook={read("Returns-desk.ipynb")}
      worked={read("Returns-desk-worked.ipynb")}
    />
  );
}
