import { effect, mount, View } from "nsh";
import { Menu, Window } from "nsh/desktop";
import { Footer } from "./src/views/footer";
import { applicationMenu, menuPlace } from "./src/menu";
import { Projects, Totals } from "./src/views/results";
import { Sidebar } from "./src/views/sidebar";
import { createStore } from "./src/store";
import { TitleBar } from "./src/views/titlebar";
import { Resizable, ResizablePanel } from "./src/ui";

function App() {
  const store = createStore();
  const place = menuPlace();
  if (place === "bar") effect(() => Menu.setApplicationMenu(applicationMenu(store.appearance(), store.setAppearance)));
  return (
    <View class="flex-1 bg-background text-foreground">
      <If when={place !== "none"}>
        <TitleBar store={store} menu={place === "button"} />
      </If>
      <View class="min-h-0 flex-1">
        <Resizable label="Resize the left column">
          <ResizablePanel size={288} minSize={220} maxSize={480}>
            <Sidebar store={store} />
          </ResizablePanel>
          <ResizablePanel minSize={540}>
            <Resizable vertical label="Resize Total and Projects">
              <ResizablePanel size={228} minSize={136}>
                <Totals store={store} />
              </ResizablePanel>
              <ResizablePanel minSize={160}>
                <Projects store={store} />
              </ResizablePanel>
            </Resizable>
          </ResizablePanel>
        </Resizable>
      </View>
      <Footer store={store} />
    </View>
  );
}

// Title, size and the hidden title bar: nsh.json `window`, applied before the first frame (as NSH's gallery does).
mount(() => (
  <Window id="main">
    <App />
  </Window>
));
