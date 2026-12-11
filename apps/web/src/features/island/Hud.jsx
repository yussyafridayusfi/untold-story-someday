import { useState } from 'react';
import { Link } from 'react-router';
import { useLogout } from '../auth/useAuth.js';
import { QUEST_TEXT } from '../progress/achievements.js';
import { spriteUrl } from './sprites.js';

const TIME_ICONS = { morning: '🌤️', afternoon: '☀️', evening: '🌇', night: '🌙' };

function Hearts({ value }) {
  return (
    <span className="hud-hearts" aria-label={`${value} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= value ? 'hud-heart hud-heart--on' : 'hud-heart'} aria-hidden="true">
          ♥
        </span>
      ))}
    </span>
  );
}

/** The game-style overlay on the island: who you are, the year so far, today's mood, date, quests. */
export function Hud({ user, home, timeOfDay, timeZone, questsEnabled, onQuest }) {
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone }).format(
    new Date(),
  );
  const yearPct = Math.round((home.dayOfYear / home.daysInYear) * 100);
  // The quests fold behind a small star button so no card covers the island.
  const [questsOpen, setQuestsOpen] = useState(false);
  const questsDone = home.quests.filter((q) => q.done).length;
  const logout = useLogout();

  return (
    <div className="hud">
      <div className="hud__left">
        <div className="hud-card hud-profile">
          <span className="hud-profile__avatar">
            <img src={spriteUrl('personDown', 0, { persona: user.persona })} alt="" draggable={false} />
          </span>
          <div className="hud-profile__text">
            <p className="hud-profile__name">{user.displayName}</p>
            {user.bio ? <p className="hud-profile__bio">{user.bio}</p> : null}
            <p className="hud-profile__day">
              Day {home.dayOfYear} <span aria-hidden="true">/</span>
              <span className="visually-hidden"> of </span> {home.daysInYear}
            </p>
            <span
              className="hud-bar"
              role="progressbar"
              aria-label="How far through the year"
              aria-valuemin={0}
              aria-valuemax={home.daysInYear}
              aria-valuenow={home.dayOfYear}
            >
              <span className="hud-bar__fill" style={{ width: `${yearPct}%` }} />
            </span>
            <p className="hud-profile__sub">
              {home.memoriesThisYear} {home.memoriesThisYear === 1 ? 'memory' : 'memories'} this year
            </p>
          </div>
        </div>

        <div className="hud-card hud-mood">
          <p className="hud-card__label">Today's mood</p>
          {home.todayMood ? (
            <p className="hud-mood__value">
              <span className="hud-mood__emoji" aria-hidden="true">
                {home.todayMood.mood.emoji}
              </span>
              <span className="visually-hidden">{home.todayMood.mood.name}, </span>
              <Hearts value={home.todayMood.intensity} />
            </p>
          ) : (
            <p className="hud-mood__empty">Whenever you're ready</p>
          )}
        </div>
      </div>

      <div className="hud__right">
        <div className="hud-row">
          <p className="hud-card hud-date">
            <span aria-hidden="true">{TIME_ICONS[timeOfDay]}</span> {date}
          </p>
          <Link to="/settings#profile" className="hud-card hud-gear" aria-label="Settings and profile">
            <span aria-hidden="true">⚙️</span>
          </Link>
          <button
            type="button"
            className="hud-card hud-gear"
            aria-label={logout.isPending ? 'Signing out' : 'Sign out'}
            title="Sign out"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <span aria-hidden="true">🚪</span>
          </button>
          {questsEnabled ? (
            <button
              type="button"
              className="hud-card hud-quests-toggle"
              aria-expanded={questsOpen}
              aria-controls="hud-quests"
              onClick={() => setQuestsOpen((open) => !open)}
            >
              <span aria-hidden="true">⭐</span> {questsDone}/{home.quests.length}
              <span className="visually-hidden"> little quests done today</span>
            </button>
          ) : null}
        </div>
        {questsEnabled ? (
          <div id="hud-quests" className={questsOpen ? 'hud-card hud-quests hud-quests--open' : 'hud-card hud-quests'}>
            <p className="hud-card__label">
              <span aria-hidden="true">⭐</span> Today's little quests
            </p>
            <ul>
              {home.quests.map((q) => (
                <li key={q.key}>
                  <button
                    type="button"
                    className={q.done ? 'hud-quest hud-quest--done' : 'hud-quest'}
                    onClick={() => onQuest(q.key)}
                  >
                    <span className="hud-quest__leaf" aria-hidden="true">
                      {q.done ? '🌿' : '·'}
                    </span>
                    <span>
                      {QUEST_TEXT[q.key].title}
                      {q.done ? <span className="visually-hidden"> (done)</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="hud-quests__note">No rush. These reset tomorrow.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
