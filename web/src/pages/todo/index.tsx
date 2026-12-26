import { useMemo, useState } from 'react';
import type { Project } from '../../../../shared/types.ts';
import { site, todoBase } from '../../lib/env.ts';
import { usePath } from '../../lib/router.tsx';
import { Tabs } from '../../lib/ui.tsx';
import { Board } from './board.tsx';
import { Calendar } from './calendar.tsx';
import { useTasks } from './data.ts';
import { FilterBar, isOn, narrow, useFilter } from './filter.tsx';
import { List } from './list.tsx';
import { ProjectSheet } from './parts.tsx';
import { Today } from './today.tsx';
import { Upcoming } from './upcoming.tsx';

const VIEWS = [['', 'Hari ini'], ['/mendatang', 'Mendatang'], ['/papan', 'Papan'], ['/daftar', 'Daftar'], ['/kalender', 'Kalender']] as const;
export default function Todo() {
  const { path } = usePath(), all = useTasks(), [f, setF] = useFilter(), d = useMemo(() => narrow(all, f), [all, f.q, f.k]), [proj, setProj] = useState<Project | null>(null), view = path.slice(todoBase.length).split('/')[1] ?? '', tabs = useMemo(() => VIEWS.map(([h, n]) => [`${todoBase}${h}`, n] as const), []);
  return <>{site !== 'todolist' && <div className="sub"><div className="wrap"><Tabs label="Bagian Todolist" active={view ? `${todoBase}/${view}` : todoBase} items={tabs} /></div></div>}
    <div className="wrap" key={view}>{view !== 'daftar' && <FilterBar className="t-find" d={all} f={f} set={setF} hits={isOn(f) ? (view === 'papan' || view === 'kalender' ? d.shown.length : d.open.length) : undefined} cat={view !== 'papan'} placeholder={view === 'papan' ? 'Cari di papan ini' : 'Cari tugas di halaman ini'} />}{view === 'mendatang' ? <Upcoming d={d} /> : view === 'papan' ? <Board d={d} edit={setProj} /> : view === 'kalender' ? <Calendar d={d} /> : view === '' || view === 't' ? <Today d={d} edit={setProj} find={isOn(f)} /> : <List d={all} edit={setProj} />}</div>
    <ProjectSheet d={all} src={proj} onClose={() => setProj(null)} /></>;
}
