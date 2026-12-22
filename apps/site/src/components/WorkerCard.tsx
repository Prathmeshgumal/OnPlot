import type { Ref } from 'react';
import { formatTime, siteOf, type Worker } from '../world/people';

interface Props {
  worker: Worker;
  workedRef: Ref<HTMLElement>;
  onClose: () => void;
}

export function WorkerCard({ worker, workedRef, onClose }: Props) {
  const site = siteOf(worker);
  return (
    <>
      <header>
        <span className="hat" style={{ background: worker.hat }} aria-hidden="true" />
        <div>
          <h3>{worker.name}</h3>
          <p>{`${worker.role} at ${site.name}, ${site.place}`}</p>
        </div>
        <button type="button" className="close" onClick={onClose} aria-label={`Close ${worker.name}’s details`}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 3l10 10M13 3L3 13" />
          </svg>
        </button>
      </header>
      <p className="worked">
        <strong ref={workedRef} />
        since check-in
      </p>
      <dl>
        <div>
          <dt>Checked in</dt>
          <dd>{formatTime(worker.in)}</dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>{`${Math.round(Math.hypot(worker.x, worker.y))} m from the site’s centre`}</dd>
        </div>
        <div>
          <dt>GPS accuracy</dt>
          <dd>{`within ${worker.accuracy} m`}</dd>
        </div>
      </dl>
      {worker.fakeGps ? <p className="flag">Needs review: fake GPS suspected</p> : null}
    </>
  );
}
