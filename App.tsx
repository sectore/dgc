// The entry: `mount` only. `src/app.tsx` connects the parts.
import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { App } from "./src/app";

// Title, size and the hidden title bar: nsh.json `window`, applied before the first frame (as NSH's gallery does).
mount(() => (
  <Window id="main">
    <App />
  </Window>
));
