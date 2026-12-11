// The entry: `mount` only, and no other import than the app's content. A hot update that runs this module again
// opens a new window, without nsh.json `window`: 480x360 with the system title bar (NSH 0.9.0).
import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { App } from "./src/app";

// Title, size and the hidden title bar: nsh.json `window`, applied before the first frame (as NSH's gallery does).
mount(() => (
  <Window id="main">
    <App />
  </Window>
));
