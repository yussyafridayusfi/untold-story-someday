import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router';
import { Celebration } from '../components/Celebration.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { SupportSheet } from '../components/SupportSheet.jsx';
import { DialogueBox } from '../features/companion/DialogueBox.jsx';
import { companionOf } from '../features/companion/companions.js';
import { buildNode, fill, moodWeight, timeOfDay } from '../features/companion/script.js';
import { pickPrompt } from '../features/entries/prompts.js';
import { Hud } from '../features/island/Hud.jsx';
import { Island } from '../features/island/Island.jsx';
import { PLACE_STANDS } from '../features/island/islandMap.js';
import { useMoods } from '../features/moods/useMoods.js';
import { ACHIEVEMENT_TEXT } from '../features/progress/achievements.js';
import { useCheckin, useHome, useMarkSeen } from '../features/progress/useHome.js';
import { formatEntryDate } from '../lib/dates.js';

function chapterLabel(home, timeZone) {
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone }).format(new Date());
  return `Chapter ${home.chapter} · ${home.chapterTitle || `A quiet ${weekday}`}`;
}

/** My Little World: the island, the companion, and today's gentle quests. */
export function DashboardPage() {
  const { user, settings } = useOutletContext();
  const home = useHome();
  const moods = useMoods();

  if (home.isPending || moods.isPending) return <SectionLoading label="Walking to your island" />;
  if (home.isError) return <SectionError error={home.error} onRetry={() => home.refetch()} />;
  if (moods.isError) return <SectionError error={moods.error} onRetry={() => moods.refetch()} />;

  return <IslandScene user={user} settings={settings} home={home.data} moods={moods.data} />;
}

function IslandScene({ user, settings, home, moods }) {
  const navigate = useNavigate();
  const companion = companionOf(settings);
  const checkin = useCheckin();
  const markSeen = useMarkSeen();
  const tod = timeOfDay(settings.timezone);

  const ctx = {
    name: user.displayName,
    companionName: companion.name,
    timeOfDay: tod,
    daysAway: home.daysAway,
    todayMood: home.todayMood,
    lettersReady: home.lettersReady,
    memories: home.memories,
    moods: moods.filter((m) => !m.isArchived),
  };
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  // Celebrations wait in line and play before the greeting, once each.
  const [queue, setQueue] = useState(() => (settings.celebrationsEnabled ? home.unseenAchievements : []));
  const [scene, setScene] = useState(() => {
    if (queue.length) return { id: `celebrate:${queue[0]}`, data: null, visit: 0 };
    return { id: settings.companionChatter ? 'greeting' : 'idle', data: null, visit: 0 };
  });
  const [collapsed, setCollapsed] = useState(!settings.companionChatter && queue.length === 0);
  const [confetti, setConfetti] = useState(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [walkRequest, setWalkRequest] = useState(null);

  // Quiet catch-up: if celebrations are off, still mark them seen so they never pile up.
  useEffect(() => {
    if (!settings.celebrationsEnabled && home.unseenAchievements.length) markSeen.mutate(home.unseenAchievements);
    // Only when the list changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.celebrationsEnabled, home.unseenAchievements.join()]);

  const greeted = useRef(scene.id === 'greeting');
  // `quiet` moves to a node without opening the box, e.g. back to idle when a talk ends.
  const go = useCallback((id, data = null, { quiet = false } = {}) => {
    if (id === 'greeting') greeted.current = true;
    setScene((s) => ({ id, data, visit: s.visit + 1 }));
    setCollapsed(quiet);
  }, []);

  // Built once per visit to a node, so a background refetch never reshuffles the line on screen.
  const node = useMemo(() => buildNode(scene.id, scene.data, ctxRef.current), [scene]);

// On a heavy day the companion still says the kind words, but there's no confetti.
  const heavyDay = useRef(moodWeight(home.todayMood?.mood) === 'heavy');
  useEffect(() => {
    if (!scene.id.startsWith('celebrate:') || heavyDay.current) return;
    const key = scene.id.split(':')[1];
    setConfetti(ACHIEVEMENT_TEXT[key]?.title ?? 'Something new!');
  }, [scene]);

  const onChoose = async (choice) => {
    const action = choice.action;
    if (!action) return go(choice.go, choice.data ?? scene.data);

    switch (action.type) {
      case 'next': {
        const [current, ...rest] = queue;
        if (current) markSeen.mutate([current]);
        setQueue(rest);
        if (rest.length) return go(`celebrate:${rest[0]}`);
        if (greeted.current || !settings.companionChatter) {
          return go('idle', null, { quiet: true });
        }
        return go('greeting');
      }
      case 'checkin': {
        try {
          const result = await checkin.mutateAsync({
            moodId: action.moodId ?? null,
            intensity: action.intensity,
            note: action.note ?? null,
          });
          heavyDay.current = moodWeight(choice.data?.mood) === 'heavy';
          const newly = settings.celebrationsEnabled ? result.earned : [];
          if (newly.length) {
            // Say the kind words first, then celebrate what the check-in grew.
            setQueue(newly);
          }
          go('after', choice.data);
        } catch {
          go('idle');
        }
        return undefined;
      }
      case 'write': {
        const prompt = action.prompt ?? pickPrompt().key;
        const params = new URLSearchParams({ prompt });
        if (action.moodId) params.set('mood', action.moodId);
        // Their own words ride along in router state, never in the address bar.
        return navigate(`/journal/new?${params}`, action.draft ? { state: { draft: action.draft } } : undefined);
      }
      case 'go':
        return navigate(action.to);
      case 'walk':
        setCollapsed(true);
        return setWalkRequest({ key: action.place, nonce: Date.now() });
      case 'support':
        return setSupportOpen(true);
      case 'end':
      default:
        if (queue.length) return go(`celebrate:${queue[0]}`);
        return go('idle', null, { quiet: true });
    }
  };

  const onArrive = useCallback(
    (placeKey) => {
      if (!settings.companionChatter) {
        // Every house opens its own page; home has none (it's the island itself).
        const to = PLACE_STANDS.find((p) => p.key === placeKey)?.to;
        if (to) navigate(to);
        return;
      }
      go(`place:${placeKey}`);
    },
    [go, navigate, settings.companionChatter],
  );

  const onQuest = (key) => {
    if (key === 'check_mood') return go('howAreYou');
    if (key === 'write_memory') return setWalkRequest({ key: 'study', nonce: Date.now() });
    return onChoose({ label: '', action: { type: 'write', prompt: pickPrompt().key } });
  };

  const text = fill(node.text, ctx);
  const choices = node.choices.map((c) => ({ ...c, label: fill(c.label, ctx) }));

  return (
    <section className="island-page" aria-label="My little world">
      <h1 className="visually-hidden">My little world</h1>
      <Island
        decorations={home.decorations}
        persona={user.persona}
        companionKind={companion.kind}
        mailbox={home.mailbox}
        theme={settings.islandTheme}
        onArrive={onArrive}
        walkRequest={walkRequest}
      >
        <Hud
          user={user}
          home={home}
          timeOfDay={tod}
          timeZone={settings.timezone}
          questsEnabled={settings.questsEnabled}
          onQuest={onQuest}
        />
        <div className="island__dialogue">
          <DialogueBox
            companion={companion}
            chapterLabel={chapterLabel(home, settings.timezone)}
            text={text}
            choices={choices}
            input={node.input ? { ...node.input, submit: { ...node.input.submit, label: fill(node.input.submit.label, ctx) } } : null}
            mood={node.mood}
            busy={checkin.isPending}
            onChoose={onChoose}
            collapsed={collapsed}
            onExpand={() => go(ctx.todayMood ? 'idle' : 'howAreYou')}
          />
        </div>
        {confetti ? <Celebration message={confetti} onDone={() => setConfetti(null)} /> : null}
      </Island>

      <TodayStrip home={home} />
      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} supportContact={settings.supportContact} />
    </section>
  );
}

/** Below the island: the last two weeks of moods and the newest memories, scrapbook style. */
function TodayStrip({ home }) {
  return (
    <div className="today-strip">
      <section className="today-card" aria-labelledby="journey-title">
        <h2 id="journey-title" className="today-card__title">
          Mood journey <span className="today-card__sub">last 14 days</span>
        </h2>
        <ol className="journey">
          {home.journey.map((day) => (
            <li key={day.date} className="journey__day" title={formatEntryDate(day.date)}>
              <span
                className={day.mood ? 'journey__dot journey__dot--felt' : 'journey__dot'}
                style={day.mood ? { '--mood': day.mood.color } : undefined}
                aria-hidden="true"
              >
                {day.mood?.emoji}
              </span>
              <span className="visually-hidden">
                {formatEntryDate(day.date)}: {day.mood ? day.mood.name : 'a quiet day'}
              </span>
            </li>
          ))}
        </ol>
        <p className="today-card__note">Quiet days are just quiet days.</p>
      </section>

      <section className="today-card today-card--wide" aria-labelledby="recent-title">
        <h2 id="recent-title" className="today-card__title">
          Recent memories{' '}
          <Link to="/journal" className="today-card__link">
            See all
          </Link>
        </h2>
        {home.recent.length ? (
          <ul className="polaroids">
            {home.recent.map((entry) => (
              <li key={entry.id}>
                <Link to={`/journal/${entry.id}`} className="polaroid" style={{ '--mood': entry.mood?.color ?? '#c9c4ba' }}>
                  <span className="polaroid__tape" aria-hidden="true" />
                  <span className="polaroid__date">{formatEntryDate(entry.entryDate)}</span>
                  <span className="polaroid__title">
                    {entry.mood ? <span aria-hidden="true">{entry.mood.emoji} </span> : null}
                    {entry.title || 'Untitled memory'}
                  </span>
                  <span className="polaroid__excerpt">{entry.excerpt}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="today-card__empty">
            Your first memory will appear here. Visit the study whenever you feel like writing.
          </p>
        )}
      </section>
    </div>
  );
}
