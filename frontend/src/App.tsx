import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { Component, Suspense, type ReactNode } from "react";
import { GameProvider } from "./lib/game";
import { useRoute } from "./lib/route";
import { useStorm } from "./lib/storm";
import { write } from "./lib/storage";
import { Loading } from "./ui/bits";
import { Intro } from "./views/Intro";
import { Shell } from "./views/Shell";
import { Title } from "./views/Title";

class Boundary extends Component<{ children: ReactNode; reset: () => void }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="centered">
        <h1>This case can't be opened</h1>
        <p>{this.state.error.message} Cases are kept in memory, so restarting the server closes them unless you saved a copy.</p>
        <div className="row">
          <button type="button" className="button button-main" onClick={() => { this.props.reset(); this.setState({ error: null }); }}>Try again</button>
          <a className="button button-plain" href="#/" onClick={() => write("last", null)}>Back to the start</a>
        </div>
      </main>
    );
  }
}

export function App() {
  const route = useRoute();
  useStorm();
  const { reset } = useQueryErrorResetBoundary();
  if (!route.caseId) return <Title />;
  return (
    <Boundary key={route.caseId} reset={reset}>
      <Suspense fallback={<main className="centered"><Loading what="Opening the case file" /></main>}>
        <GameProvider id={route.caseId}>{route.view === "intro" ? <Intro /> : <Shell route={route} />}</GameProvider>
      </Suspense>
    </Boundary>
  );
}
