/**
 * Small pieces for saves and progression that other run screens can drop in: Rep, and the
 * "Give up this run" control (shown inside a run only, via AbandonContext from RunApp).
 */
import { createContext, useContext, useState } from 'react';
import './profile.css';

/** RunApp provides the abandon action while a run is in progress. */
export const AbandonContext = createContext<(() => void) | null>(null);

/** Rep, the permanent currency: earned by clearing nodes, kept between runs. */
export function Rep({ n, label }: { n: number; label?: string }) {
  return (
    <span className="rep" aria-label={`${n} Rep${label ? ` ${label}` : ''}`}>
      <i aria-hidden>★</i>
      {n} Rep
    </span>
  );
}

/** Two taps to end the run early. It's recorded like a defeat: Rep earned so far is kept. */
export function GiveUpRun() {
  const abandon = useContext(AbandonContext);
  const [sure, setSure] = useState(false);
  if (!abandon) return null;
  return (
    <div className="give-up">
      {sure ? (
        <>
          <span>End this run now? You keep the Rep earned so far.</span>
          <button className="btn" onClick={() => setSure(false)}>
            Keep playing
          </button>
          <button className="btn danger" onClick={abandon}>
            Give up
          </button>
        </>
      ) : (
        <button className="btn" onClick={() => setSure(true)}>
          Give up this run
        </button>
      )}
    </div>
  );
}
