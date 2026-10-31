import { useMemo } from '@lynx-js/react';

import { DAY_MS, formatBytes, monthLabel, startOfDay } from '../lib/dates.js';
import { type Collection, nav, useStore } from '../lib/store.js';
import { Bento, BentoCell, BentoRow } from '../ui/bento.js';
import {
  ChipLogo,
  Icon,
  IconButton,
  Screen,
  ScrollBody,
} from '../ui/primitives.js';

function open(collection: Collection) {
  nav.push({ name: 'grid', collection });
}

export function HomeScreen() {
  const photos = useStore((s) => s.photos);
  const months = useStore((s) => s.months);
  const albums = useStore((s) => s.albums);
  const trash = useStore((s) => s.trash);
  const onThisDay = useStore((s) => s.onThisDay);
  const stats = useStore((s) => s.stats);
  const recentDays = useStore((s) => s.settings.recentDays);

  const { today, recent, favorites } = useMemo(() => {
    const now = Date.now();
    const t0 = startOfDay(now);
    const r0 = t0 - (recentDays - 1) * DAY_MS;
    const staged = new Set(trash);
    const all = Object.values(photos)
      .filter((p) => !staged.has(p.id))
      .sort((a, b) => b.takenAt - a.takenAt);
    return {
      today: all.filter((p) => p.takenAt >= t0),
      recent: all.filter((p) => p.takenAt >= r0),
      favorites: all.filter((p) => p.isFavorite),
    };
  }, [photos, trash, recentDays]);

  const totalPhotos = months.reduce((n, m) => n + m.count, 0);
  const trashBytes = trash.reduce(
    (n, id) => n + (photos[id]?.sizeBytes ?? 0),
    0,
  );

  return (
    <Screen>
      <ScrollBody>
        <Bento>
          {/* Masthead: mark + name on the left, settings as a cell on the right. */}
          <view
            className="panel"
            style={{ flexDirection: 'row', alignItems: 'center' }}
          >
            <view
              className="row grow"
              style={{ padding: '0 14px', height: '56px' }}
            >
              <ChipLogo size={24} />
              <text
                className="title"
                style={{ fontSize: '20px', marginLeft: '10px' }}
              >
                chip
              </text>
              <view className="grow" />
              <text className="kicker">{`${totalPhotos} photos`}</text>
            </view>
            <view className="cell" style={{ width: '56px', height: '56px' }}>
              <IconButton
                name="settings"
                onTap={() => nav.push({ name: 'settings' })}
                label="Settings"
                size={20}
              />
            </view>
          </view>

          {/* Today — the hero. With nothing shot yet, it shows this day in a past year. */}
          <BentoRow>
            <BentoCell
              cover={
                today[0]?.thumbUri ?? photos[onThisDay[0] ?? '']?.thumbUri ?? ''
              }
              coverHeight={200}
              kicker="Today"
              count={today.length}
              caption={
                onThisDay.length
                  ? `+${onThisDay.length} on this day in past years`
                  : today.length
                    ? 'photos to review'
                    : 'nothing shot yet'
              }
              arrow
              onTap={() => open({ kind: 'today' })}
            />
          </BentoRow>

          {/* Recent + Favorites */}
          <BentoRow>
            <BentoCell
              cover={recent[0]?.thumbUri ?? ''}
              coverHeight={96}
              kicker={`Last ${recentDays} days`}
              count={recent.length}
              arrow
              onTap={() => open({ kind: 'recent' })}
            />
            <BentoCell
              cover={favorites[0]?.thumbUri ?? ''}
              coverHeight={96}
              kicker="Favorites"
              count={favorites.length}
              arrow
              onTap={() => open({ kind: 'favorites' })}
            />
          </BentoRow>

          {/* Albums + Trash */}
          <BentoRow>
            <BentoCell
              kicker="Albums"
              count={albums.length}
              caption="sort into"
              arrow
              onTap={() => nav.push({ name: 'albums' })}
            />
            <BentoCell
              kicker="Trash"
              count={trash.length}
              caption={
                trash.length ? `staged · ${formatBytes(trashBytes)}` : 'empty'
              }
              accent={trash.length ? 'danger' : undefined}
              arrow
              onTap={() => open({ kind: 'trash' })}
            />
          </BentoRow>

          {/* Months as a list: scannable, scales to years. */}
          <view className="panel" style={{ marginTop: '-1px' }}>
            <view className="row" style={{ padding: '14px 14px 12px' }}>
              <text className="kicker">By month</text>
              <view className="grow" />
              <text className="kicker subtle">{`${months.length} months`}</text>
            </view>
            {months.map((m) => (
              <view
                key={m.key}
                className="panel-row"
                bindtap={() => open({ kind: 'month', key: m.key })}
              >
                <view
                  style={{
                    width: '40px',
                    height: '40px',
                    backgroundColor: 'var(--panel-raised)',
                    marginRight: '14px',
                  }}
                >
                  {m.coverUri ? (
                    <image
                      src={m.coverUri}
                      mode="aspectFill"
                      style={{ width: '100%', height: '100%' }}
                    />
                  ) : null}
                </view>
                <text style={{ fontWeight: '700', flex: '1' }}>
                  {monthLabel(m.key, true)}
                </text>
                <text className="label" style={{ marginRight: '12px' }}>
                  {String(m.count)}
                </text>
                <Icon name="chevron" size={16} color="subtle" />
              </view>
            ))}
          </view>

          {/* Stats strip */}
          <view className="panel split" style={{ marginTop: '-1px' }}>
            <Stat label="deleted" value={String(stats.trashed)} first />
            <Stat label="freed" value={formatBytes(stats.bytesFreed)} />
            <Stat label="sorted" value={String(stats.sorted)} />
            <Stat label="re-dated" value={String(stats.dated)} />
          </view>

          <view className="row" style={{ padding: '14px 2px 0' }}>
            <text className="kicker subtle">
              no limits · no account · yours
            </text>
          </view>
        </Bento>
      </ScrollBody>
    </Screen>
  );
}

function Stat({
  label,
  value,
  first,
}: {
  label: string;
  value: string;
  first?: boolean;
}) {
  return (
    <view
      className="col"
      style={{
        flex: '1',
        padding: '12px 10px',
        borderLeft: first ? 'none' : '1px solid var(--line)',
      }}
    >
      <text style={{ fontSize: '16px', fontWeight: '700' }}>{value}</text>
      <text className="kicker" style={{ marginTop: '4px' }}>
        {label}
      </text>
    </view>
  );
}
