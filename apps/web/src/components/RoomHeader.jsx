import { Link } from 'react-router';
import { BUILDINGS, GARDEN, PLACES } from '../features/island/islandMap.js';

const placeLink = (key) => {
  const to = key === 'garden' ? GARDEN.to : BUILDINGS.find((b) => b.key === key)?.to;
  return { label: PLACES[key].label, to };
};

/**
 * The wooden signs at the top of every room: the way back to the island, the place you came through,
 * and the room you're in. `place` is an island place key (study, paint, attic, garden, phone, post, jar); give
 * `here` for a page inside that place (an entry inside the study). `children` sit on the right.
 */
export function RoomHeader({ place, placeTo, here, children }) {
  const signs = [{ label: 'My little world', to: '/', back: true }];
  if (place) signs.push(here ? { ...placeLink(place), ...(placeTo && { to: placeTo }) } : { label: PLACES[place].label });
  if (here) signs.push({ label: here });

  return (
    <div className="room-header">
      <nav aria-label="Where you are">
        <ol className="room-header__trail">
          {signs.map((sign, i) => {
            const isLast = i === signs.length - 1;
            // On phones only the way back and the last two signs stay.
            const middle = i > 0 && i < signs.length - 2;
            return (
              <li key={sign.label} className={middle ? 'room-header__middle' : undefined}>
                {i > 0 ? (
                  <span className="room-header__sep" aria-hidden="true">
                    ›
                  </span>
                ) : null}
                {isLast ? (
                  <span className="room-sign room-sign--here" aria-current="page">
                    {sign.label}
                  </span>
                ) : (
                  <Link to={sign.to} className="room-sign">
                    {sign.back ? <span aria-hidden="true">←</span> : null}
                    {sign.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      {children ? <div className="room-header__extra">{children}</div> : null}
    </div>
  );
}
