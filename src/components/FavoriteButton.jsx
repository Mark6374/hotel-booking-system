import { useSyncExternalStore } from 'react';
import { subscribeFavorites, getFavorites, toggleFavorite } from '../favorites.js';
import { typeName } from '../db.js';
import { t } from '../i18n/index.js';
import { toast } from '../toast.js';

/* The heart on a room card: saves the room type to come back to it later. */
export default function FavoriteButton({ type, className = '' }) {
  const ids = useSyncExternalStore(subscribeFavorites, getFavorites);
  const on = ids.indexOf(type.room_type_id) !== -1;
  const name = typeName(type);

  async function click(e) {
    e.stopPropagation();
    try {
      const now = await toggleFavorite(type.room_type_id);
      toast(t(now ? 'fav.added' : 'fav.removed', { type: name }), now ? 'success' : 'info');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <button type="button" className={'fav-btn' + (on ? ' on' : '') + (className ? ' ' + className : '')}
      aria-pressed={on} aria-label={t(on ? 'fav.remove' : 'fav.add', { type: name })} title={t(on ? 'fav.remove' : 'fav.add', { type: name })}
      onClick={click}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
        <path d="M12 20.5s-7.5-4.6-9.4-9.3C1.3 7.9 3.4 4.5 6.8 4.5c2 0 3.6 1.1 4.4 2.6h1.6c.8-1.5 2.4-2.6 4.4-2.6 3.4 0 5.5 3.4 4.2 6.7-1.9 4.7-9.4 9.3-9.4 9.3z" />
      </svg>
    </button>
  );
}
