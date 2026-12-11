import { effect, View } from "nsh";
import { Menu } from "nsh/desktop";
import { applicationMenu, menuPlace } from "./menu";
import { createStore } from "./store";
import { Resizable, ResizablePanel } from "./ui";
import { Footer } from "./views/footer";
import { Projects } from "./views/project-table";
import { Totals } from "./views/results";
import { Sidebar } from "./views/sidebar";
import { TitleBar } from "./views/titlebar";

/** The window's content. Export components only: a hot update then stops here (see `App.tsx`). */
export function App() {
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
              <ResizablePanel size={252} minSize={160}>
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
