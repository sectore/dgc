import { mount, View } from "nsh";
import { Window } from "nsh/desktop";
import { Footer } from "./src/footer";
import { Projects, Totals } from "./src/results";
import { Sidebar } from "./src/sidebar";
import { createStore } from "./src/store";
import { Resizable, ResizablePanel } from "./src/ui";

function App() {
  const store = createStore();
  return (
    <View class="flex-1 bg-background text-foreground">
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

mount(() => (
  <Window id="main" title="devgc" defaultSize={{ width: 1100, height: 760 }} minSize={{ width: 820, height: 520 }}>
    <App />
  </Window>
));
