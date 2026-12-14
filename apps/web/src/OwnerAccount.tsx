import { Label } from './components/ui/label';
import { Form } from './components/ui/form';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { useState } from 'react';
import { ownerRequest } from './owner-request';
import { PersonalPhotoControls } from './OwnerPhoto';
import { GroupedContent, GroupedList, GroupedRow } from './ui/GroupedList';
export function OwnerAccount() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <section aria-label="Account" className="owner-account pc-settings-groups">
      <GroupedList label="Photo" level={2}>
        <GroupedContent>
          <PersonalPhotoControls />
        </GroupedContent>
      </GroupedList>
      <GroupedList label="Password" level={2}>
        <GroupedContent>
          <Form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setMessage('');
              try {
                if (next !== confirm) throw new Error('The new passwords don’t match.');
                await ownerRequest('/api/auth/change-password', {
                  currentPassword: current,
                  newPassword: next,
                  revokeOtherSessions: true,
                });
                setCurrent('');
                setNext('');
                setConfirm('');
                setMessage(
                  'Password changed. Other devices will be signed out within five minutes.',
                );
              } catch (e) {
                setMessage(e instanceof Error ? e.message : 'Password could not be changed.');
              } finally {
                setBusy(false);
              }
            }}
          >
            <Label layout="stacked">
              Current password
              <Input
                required
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </Label>
            <Label layout="stacked">
              New password
              <Input
                required
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            </Label>
            <Label layout="stacked">
              Confirm new password
              <Input
                required
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Label>
            <div className="form-actions">
              <Button disabled={busy}>Change password</Button>
            </div>
          </Form>
        </GroupedContent>
      </GroupedList>
      <GroupedList label="Signed-in devices" level={2}>
        <GroupedRow
          title="Other devices"
          description="End your other signed-in sessions."
          control={
            <Button
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await ownerRequest('/api/auth/revoke-other-sessions', {});
                  setMessage('Other devices will be signed out within five minutes.');
                } catch {
                  setMessage('Session revocation could not be confirmed.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Sign out other devices
            </Button>
          }
        />
      </GroupedList>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
