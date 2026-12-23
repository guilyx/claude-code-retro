import { useCallback, useEffect, useMemo, useState } from 'react';
import { analyze, demoDataset, isDataset, yearsIn, type Dataset, type PlanId } from '../core';
import { Dashboard } from './components/Dashboard';
import { Landing, Loading } from './components/Landing';
import { Setup } from './components/Setup';
import { Story } from './components/Story';
import type { AiTake } from './lib/ai';
import { findInFolder } from './lib/finder';
import { filesFromDrop, ingest, type Progress } from './lib/ingest';

type Stage = 'landing' | 'loading' | 'setup' | 'story' | 'dashboard';

const THIS_YEAR = new Date().getFullYear();

export function App() {
  const [stage, setStage] = useState<Stage>('landing');
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [progress, setProgress] = useState<Progress>({ label: '', pct: 0 });
  const [error, setError] = useState('');
  const [year, setYear] = useState(THIS_YEAR);
  const [plan, setPlan] = useState<PlanId>('pro');
  const [storyStart, setStoryStart] = useState(0);
  const [ai, setAi] = useState<AiTake | null>(null);

  const years = useMemo(() => (dataset ? yearsIn(dataset) : []), [dataset]);
  const base = useMemo(() => (dataset ? analyze(dataset, { year, plan }) : null), [dataset, year, plan]);
  useEffect(() => setAi(null), [dataset, year]);
  const retro = useMemo(() => (base && ai ? { ...base, roast: ai.roast, threeWords: ai.threeWords } : base), [base, ai]);

  const load = useCallback((ds: Dataset, found: string[] = []) => {
    const ys = yearsIn(ds);
    if (!ys.length) {
      setError('Those files had no messages from you in them.');
      setStage('landing');
      return;
    }
    setYear(ys.includes(THIS_YEAR) ? THIS_YEAR : ys[0]);
    setPlan(ds.sources.includes('code') ? 'max5' : 'pro');
    setDataset(ds);
    setNotes(found);
    setError('');
    setStage('setup');
  }, []);

  const onFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) {
        setError('Nothing usable in there. We read .zip, .json and .jsonl files.');
        return;
      }
      setStage('loading');
      setProgress({ label: 'Starting the tape deck', pct: 0 });
      try {
        const { dataset: ds, notes: n } = await ingest(files, setProgress);
        load(ds, n);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setStage('landing');
      }
    },
    [load],
  );

  // must run straight from the click: the folder picker needs a user gesture
  const onFind = useCallback(async () => {
    setError('');
    try {
      const found = await findInFolder((label) => {
        setStage('loading');
        setProgress({ label, pct: 0.15 });
      });
      if (!found) return;
      if (!found.files.length) {
        setStage('landing');
        setError(
          `Nothing in “${found.folder}” looked like a claude.ai export or Claude Code logs. Try your Downloads folder, your .claude folder, or your home folder.`,
        );
        return;
      }
      onFiles(found.files);
    } catch (e) {
      setStage('landing');
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [onFiles]);

  const onDemo = useCallback(() => {
    setStage('loading');
    setProgress({ label: 'Inventing a whole year for a person named Alex', pct: 0.6 });
    setTimeout(() => load(demoDataset(THIS_YEAR)), 60);
  }, [load]);

  // `npx claude-retro` serves this app with your data at ./data.json and opens #local
  useEffect(() => {
    if (location.hash !== '#local') return;
    setStage('loading');
    setProgress({ label: 'Loading your Claude Code logs from the CLI', pct: 0.5 });
    fetch('./data.json')
      .then((res) => res.json())
      .then((json) => {
        if (!isDataset(json)) throw new Error('The CLI sent something we did not expect.');
        load(json);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : String(e));
        setStage('landing');
      });
  }, [load]);

  // drop files anywhere
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (stage !== 'landing' && stage !== 'setup') return;
      e.preventDefault();
      document.body.classList.add('dropping');
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) document.body.classList.remove('dropping');
    };
    const drop = async (e: DragEvent) => {
      document.body.classList.remove('dropping');
      if (stage !== 'landing' && stage !== 'setup') return;
      e.preventDefault();
      if (e.dataTransfer) onFiles(await filesFromDrop(e.dataTransfer));
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [stage, onFiles]);

  const toDashboard = useCallback(() => {
    setStage('dashboard');
    window.scrollTo(0, 0);
  }, []);
  const reset = useCallback(() => {
    setDataset(null);
    setStage('landing');
    if (location.hash) history.replaceState(null, '', location.pathname);
  }, []);

  if (stage === 'loading') return <Loading label={progress.label} pct={progress.pct} />;

  if (retro && dataset) {
    if (stage === 'setup')
      return (
        <Setup
          retro={retro}
          years={years}
          opts={{ year, plan }}
          setOpts={(o) => {
            setYear(o.year);
            setPlan(o.plan);
          }}
          onPlay={() => {
            setStoryStart(0);
            setStage('story');
          }}
          onDashboard={toDashboard}
          onBack={reset}
          notes={notes}
        />
      );
    if (stage === 'story') return <Story key={storyStart} r={retro} onExit={toDashboard} startAt={storyStart} />;
    if (stage === 'dashboard')
      return (
        <Dashboard
          r={retro}
          dataset={dataset}
          years={years}
          year={year}
          plan={plan}
          setYear={setYear}
          setPlan={setPlan}
          onStory={() => {
            setStoryStart(0);
            setStage('story');
          }}
          onPoster={() => {
            setStoryStart(-1);
            setStage('story');
          }}
          onReset={reset}
          ai={ai}
          setAi={setAi}
        />
      );
  }

  return <Landing year={THIS_YEAR} onFiles={onFiles} onDemo={onDemo} onFind={onFind} error={error} />;
}
