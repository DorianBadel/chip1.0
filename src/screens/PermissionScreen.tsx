import { requestPermission, useStore } from '../lib/store.js';
import {
  Button,
  ChipLogo,
  Icon,
  SafeBottom,
  Screen,
} from '../ui/primitives.js';

export function PermissionScreen() {
  const permission = useStore((s) => s.permission);
  const denied = permission === 'denied';
  return (
    <Screen>
      <view className="empty">
        <ChipLogo size={72} />
        <text
          className="display"
          style={{ marginTop: '24px', textAlign: 'center' }}
        >
          Chip
        </text>
        <text
          className="kicker"
          style={{ marginTop: '8px', textAlign: 'center' }}
        >
          tidy your camera roll in minutes
        </text>
        <view style={{ height: '30px' }} />
        <view
          className="row"
          style={{ alignItems: 'flex-start', marginBottom: '20px' }}
        >
          <Icon
            name={denied ? 'warning' : 'lock'}
            size={20}
            color={denied ? 'var(--danger)' : 'var(--chip)'}
          />
          <text
            className="body muted"
            style={{ marginLeft: '12px', flex: '1' }}
          >
            {denied
              ? 'Photo access is off. Enable it in Settings → Chip → Photos, then come back.'
              : 'Chip needs full access to your photo library so it can show, sort, re-date and delete photos. Everything stays on this device.'}
          </text>
        </view>
        <Button variant="accent" block onTap={() => void requestPermission()}>
          {denied ? 'Try again' : 'Allow photo access'}
        </Button>
      </view>
      <SafeBottom />
    </Screen>
  );
}
