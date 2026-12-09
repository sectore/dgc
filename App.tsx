import { mount, View } from "nsh";
import { Window } from "nsh/desktop";
import { Projects, Totals } from "./src/results";
import { Sidebar } from "./src/sidebar";
import { createStore } from "./src/store";

function App() {
  const store = createStore();
  return (
    <View class="flex-1 flex-row gap-3 bg-background p-3 text-foreground">
      <Sidebar store={store} class="w-72" />
      <View class="min-w-0 flex-1 gap-3">
        <Totals store={store} />
        <Projects store={store} class="flex-1" />
      </View>
    </View>
  );
}

mount(() => (
  <Window id="main" title="devgc" defaultSize={{ width: 1100, height: 760 }} minSize={{ width: 820, height: 520 }}>
    <App />
  </Window>
));
