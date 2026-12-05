import { createStackimalsGameBridge } from './game/createGameBridge';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { GameShell } from './ui/GameShell';

const gameBridge = createStackimalsGameBridge();

export default function App() {
  return (
    <ErrorBoundary>
      <GameShell bridge={gameBridge} />
    </ErrorBoundary>
  );
}
