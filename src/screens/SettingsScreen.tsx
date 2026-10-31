import { getProvider } from '../lib/provider/index.js';
import { nav, restoreAll, updateSettings, useStore } from '../lib/store.js';
import {
  ChipLogo,
  Screen,
  ScrollBody,
  Segmented,
  TopBar,
} from '../ui/primitives.js';

export function SettingsScreen() {
  const settings = useStore((s) => s.settings);
  const trashCount = useStore((s) => s.trash.length);
  const provider = getProvider();

  return (
    <Screen>
      <TopBar title="Settings" onBack={nav.pop} />
      <ScrollBody>
        <view style={{ padding: '16px 12px 0' }}>
          <Section title="Swiping">
            <Choice
              label="Swipe up"
              hint="The other direction does the opposite."
              options={[
                ['trash', 'Trash'],
                ['favorite', 'Favorite'],
              ]}
              value={settings.swipeUp}
              onChange={(v) =>
                updateSettings({ swipeUp: v as 'trash' | 'favorite' })
              }
            />
          </Section>

          <Section title="Browsing">
            <Choice
              label="Grid columns"
              options={[
                ['3', '3'],
                ['4', '4'],
              ]}
              value={String(settings.gridColumns)}
              onChange={(v) =>
                updateSettings({ gridColumns: Number(v) as 3 | 4 })
              }
            />
            <Choice
              label="Recent means"
              options={[
                ['3', '3 days'],
                ['7', '7 days'],
                ['14', '14 days'],
                ['30', '30 days'],
              ]}
              value={String(settings.recentDays)}
              onChange={(v) => updateSettings({ recentDays: Number(v) })}
            />
          </Section>

          <Section title="Trash">
            <Toggle
              label="Confirm before emptying"
              value={settings.confirmEmptyTrash}
              onChange={(v) => updateSettings({ confirmEmptyTrash: v })}
            />
            <view className="list-row" bindtap={restoreAll}>
              <text className="grow">Restore everything in trash</text>
              <text className="kicker">{String(trashCount)}</text>
            </view>
          </Section>

          <Section title="About">
            <view className="row" style={{ padding: '12px 0' }}>
              <ChipLogo size={36} />
              <view className="col" style={{ marginLeft: '12px' }}>
                <text style={{ fontWeight: '700' }}>Chip</text>
                <text className="kicker">{`library: ${provider.kind === 'native' ? 'device' : 'mock (Lynx Explorer)'}`}</text>
              </view>
            </view>
            <text className="label" style={{ lineHeight: '1.5' }}>
              Your own photo tidying app. No swipe limits, no subscription, no
              account. Nothing leaves the device until you empty the trash.
            </text>
          </Section>
        </view>
      </ScrollBody>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: unknown }) {
  return (
    <view style={{ marginBottom: '22px' }}>
      <text className="kicker" style={{ marginBottom: '6px' }}>
        {title}
      </text>
      <view
        style={{
          border: '1px solid var(--line)',
          backgroundColor: 'var(--panel)',
          padding: '0 12px',
        }}
      >
        {children as never}
      </view>
    </view>
  );
}

function Choice({
  label,
  hint,
  options,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  options: Array<[string, string]>;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <view
      className="col"
      style={{
        paddingTop: '12px',
        paddingBottom: '12px',
        borderBottom: '1px solid var(--line)',
      }}
    >
      <text style={{ marginBottom: '8px' }}>{label}</text>
      <view className="row">
        <Segmented options={options} value={value} onChange={onChange} />
      </view>
      {hint ? (
        <text className="kicker subtle" style={{ marginTop: '8px' }}>
          {hint}
        </text>
      ) : null}
    </view>
  );
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <view className="list-row" bindtap={() => onChange(!value)}>
      <text className="grow">{label}</text>
      <Segmented
        options={[
          ['off', 'Off'],
          ['on', 'On'],
        ]}
        value={value ? 'on' : 'off'}
        onChange={(v) => onChange(v === 'on')}
      />
    </view>
  );
}
