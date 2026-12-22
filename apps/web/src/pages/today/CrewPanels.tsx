import { ChevronRightIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Panel, PanelHeader } from '../../components/Panel';
import { formatTime } from '../../lib/time';
import { type Crew, type CrewMember, crewSummary } from './crew';
import { CrewLine, WorkerBadge } from './figures';

/** Every site as a line of its workers. Opening one shows it on the 3D map. */
export function SitesPanel({ crews, onOpen }: { crews: Crew[]; onOpen: (siteId: string) => void }) {
  return (
    <Panel>
      <PanelHeader title="Workers by site">
        <span className="text-muted-foreground text-xs">{crews.length === 1 ? '1 site' : `${crews.length} sites`}</span>
      </PanelHeader>
      <ul className="grid px-2 pt-1 pb-2">
        {crews.map(({ site, members }) => (
          <li key={site.id}>
            <button
              type="button"
              aria-label={`${site.name}, ${members.filter((m) => m.state === 'working').length} working, ${crewSummary(members)}. Show this site`}
              onClick={() => onOpen(site.id)}
              className="group hover:bg-accent/60 focus-visible:ring-ring/50 block w-full rounded-lg px-2 pt-2.5 pb-2 text-left transition-colors outline-none focus-visible:ring-[3px]"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-sm font-semibold">{site.name}</span>
                <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
                  {crewSummary(members)}
                  <ChevronRightIcon aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </span>
              {members.length > 0 ? <CrewLine members={members} /> : null}
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function when(m: CrewMember, tz: string): { text: string; tone: string } {
  if (!m.day) return { text: 'Not in yet', tone: 'text-muted-foreground' };
  if (m.state === 'finished') return { text: m.day.checkOutAt ? `Left at ${formatTime(m.day.checkOutAt, tz)}` : 'Finished', tone: 'text-muted-foreground' };
  return { text: `Since ${formatTime(m.day.checkInAt, tz)}`, tone: 'text-success' };
}

/** The people at the site on the 3D map. */
export function SitePeoplePanel({ crew, tz, hoveredId, onHover, onOpen }: { crew: Crew; tz: string; hoveredId: string | null; onHover: (id: string | null) => void; onOpen: (dayId: string) => void }) {
  const working = crew.members.filter((m) => m.state === 'working').length;
  return (
    <Panel>
      <PanelHeader title={crew.site.name}>
        <span className="text-muted-foreground text-xs">{`${working} working`}</span>
      </PanelHeader>
      {crew.members.length === 0 ? <p className="text-muted-foreground px-4 pt-1 pb-5 text-sm">Nobody is assigned to this site.</p> : null}
      <ul className="grid px-2 pt-1 pb-2">
        {crew.members.map((m) => {
          const { text, tone } = when(m, tz);
          const row = (
            <>
              <WorkerBadge employeeId={m.employeeId} faded={m.state !== 'working'} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{m.name}</span>
                {m.day?.needsReview ? <span className="text-danger block text-xs">Needs review</span> : null}
              </span>
              <span className={cn('op-num shrink-0 text-sm', tone)}>{text}</span>
            </>
          );
          const look = cn('flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left', hoveredId === m.employeeId && 'bg-accent');
          return (
            <li key={m.employeeId} onMouseEnter={() => onHover(m.employeeId)} onMouseLeave={() => onHover(null)}>
              {m.day ? (
                <button type="button" aria-label={`${m.name}, ${text}${m.day.needsReview ? ', needs review' : ''}. Show this day`} className={cn(look, 'focus-visible:ring-ring/50 transition-colors outline-none focus-visible:ring-[3px]')} onClick={() => onOpen(m.day!.dayId)}>
                  {row}
                </button>
              ) : (
                <div className={look}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
