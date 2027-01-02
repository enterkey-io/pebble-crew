import { RequestDomain, type ManagementReview } from '@hermes-client/protocol';
import { useRecoveryRevision } from './connection/recovery-context';
import { usePageTitle } from './ui/page-title';
import { Label } from './components/ui/label';
import { Checkbox } from './components/ui/checkbox';
import { Form } from './components/ui/form';
import { Disclosure } from './components/ui/disclosure';
import { EditorSurface } from './ui/EditorSurface';
import { useEffect, useState, useCallback, useReducer } from 'react';
import { ArrowLeft, ChevronRight, UserPlus, Users } from 'lucide-react';
import type { SessionClient } from '@hermes-client/protocol';
import { WorkspaceDomain, decodeModelGrant } from '@hermes-client/protocol';
import { safeError } from '@hermes-client/core';
import type { WorkspaceSnapshot as WorkspaceState } from '@hermes-client/protocol';
import {
  emptyProfile,
  profileSession,
  profileReducer,
  profileDirty,
} from './profiles/edit-session';
import { profileWriteError } from './profiles/save-outcome';
import { AgentPicker } from './AgentPicker';
import { NavigationItem } from './ui/NavigationItem';
import { ExistingPebbleSetup } from './ExistingPebbleSetup';
import {
  PebbleProfileFields,
  RoleBasics,
  RoleDetails,
  ReportingField,
} from './ui/pebble-profile-fields';
import type { ProfileDraft } from './ui/pebble-profile-fields';
import { PageHeader, Notice } from './ui/primitives';
import { Button } from './components/ui/button';
import { IconButton } from './components/ui/icon-button';
import { Textarea } from './components/ui/textarea';
import { LoadingBar } from './components/ui/loading-bar';
import { DiscardChanges } from './ui/DiscardChanges';
import { RequestReview } from './chat/RequestReview';
type Row = Record<string, unknown>;
type Step =
  | { kind: 'choose' }
  | { kind: 'existing' }
  | { kind: 'configure'; profile: string }
  | { kind: 'create' };
export function NewPebble({
  client,
  state,
  connected,
  onClose,
  onDone,
  onDirtyChange,
  finish,
}: {
  client: SessionClient;
  state: WorkspaceState;
  connected: boolean;
  /** Opens on finishing this profile's setup. */
  finish?: string | undefined;
  onClose: () => void;
  onDone: (profile?: string, introduce?: boolean) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const recovery = useRecoveryRevision();
  const [childDirty, setChildDirty] = useState(false);
  const [backConfirm, setBackConfirm] = useState(false);
  const [createdIdentity, setCreatedIdentity] = useState<{ profile: string; id: string }>();
  const reportChildDirty = useCallback(
    (dirty: boolean) => {
      setChildDirty(dirty);
      onDirtyChange(dirty);
    },
    [onDirtyChange],
  );
  const [step, setStep] = useState<Step>(
    finish ? { kind: 'configure', profile: finish } : { kind: 'choose' },
  );
  const [edit, dispatch] = useReducer(profileReducer, undefined, () =>
    profileSession(emptyProfile()),
  );
  const value = edit.draft,
    { role, manager } = value;
  const [soul, setSoul] = useState(''),
    [handleTouched, setHandleTouched] = useState(false),
    [introduce, setIntroduce] = useState(true),
    [avatarBusy, setAvatarBusy] = useState(false);
  const [model, setModel] = useState<WorkspaceState['model_grant']>(),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [request, setRequest] = useState<Row>();
  const [uncertain, setUncertain] = useState(false);
  const [requestIssue, setRequestIssue] = useState<string>();
  useEffect(() => {
    if (step.kind !== 'create') return;
    let live = true;
    setLoading(true);
    void client
      .invoke('models.describe', {})
      .then((v) => {
        if (live) setModel(decodeModelGrant(v));
      })
      .catch(() => {
        if (live) setError('Model settings could not be loaded.');
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [client, step.kind, recovery]);
  const createDirty = profileDirty(edit) || !!soul;
  useEffect(() => {
    if (step.kind !== 'configure') onDirtyChange(step.kind === 'create' && !request && createDirty);
    return () => onDirtyChange(false);
  }, [step.kind, createDirty, request, onDirtyChange]);
  function patch(change: Partial<ProfileDraft>) {
    dispatch({
      type: 'change',
      patch: {
        ...change,
        ...(change.name !== undefined && !handleTouched
          ? {
              handle: change.name
                .toLowerCase()
                .replace(/[^a-z0-9_-]+/g, '-')
                .replace(/^-+|-+$/g, '')
                .slice(0, 32),
            }
          : {}),
      },
    });
    if (change.handle !== undefined) setHandleTouched(true);
  }
  async function finishProfile(target: { profile: string; id: string }) {
    const domain = new WorkspaceDomain(client);
    const next = await domain.describeWorkspace();
    if (
      !next.bots.some(
        (b) => b.profile === target.profile && b.id === target.id && b.available !== false,
      )
    )
      throw new Error('The created profile is unavailable.');
    setCreatedIdentity(target);
    const result = await domain.onboardExisting({
      target,
      name: value.name,
      handle: value.handle,
      appearance: value.appearance,
      photo: value.photo ? { kind: 'replace', data: value.photo } : { kind: 'preserve' },
      role,
      manager: manager || null,
      expectedRevision: next.revision,
    });
    if (result.kind !== 'confirmed') {
      setUncertain(result.kind === 'uncertain');
      setError(profileWriteError(result));
      return;
    }
    if (result.value.state === 'partial') {
      setError(result.value.message);
      return;
    }
    await onDone(target.profile, introduce);
  }
  /** Keeps a pebble that exists but is not set up, with what stopped it. */
  function keepUnfinished(saved: Row) {
    const receipt = saved.result as Row | undefined;
    if (saved.state !== 'partial' || typeof receipt?.id !== 'string') return false;
    setCreatedIdentity(creationIdentity(saved));
    setError(String(receipt.error));
    return true;
  }
  function creationIdentity(completed: Row) {
    const receipt = completed.result as Row | undefined;
    if (
      !receipt ||
      typeof receipt.id !== 'string' ||
      receipt.profile !== value.handle.replace(/_/g, '-')
    )
      throw new Error('The creation result could not be verified.');
    return { profile: receipt.profile as string, id: receipt.id };
  }
  async function checkRequest(decision?: boolean, review?: ManagementReview) {
    if (busy || !request) return;
    setBusy(true);
    setError('');
    try {
      const domain = new RequestDomain(client);
      if (typeof request.id !== 'string') return;
      let saved = await domain.get(request.id);
      if (!saved || saved.fingerprint !== request.fingerprint)
        throw new Error('The creation request could not be confirmed.');
      if (saved.state === 'pending' && decision !== undefined)
        saved = { ...saved, ...(await domain.decide(saved, decision, undefined, review)) };
      setRequestIssue(undefined);
      setRequest(saved);
      if (keepUnfinished(saved)) return;
      if (saved.state === 'completed') await finishProfile(creationIdentity(saved));
    } catch (e) {
      setRequestIssue('The decision could not be confirmed. Check status before trying again.');
      setError(safeError(e).message);
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    if (busy || uncertain || (!createdIdentity && (!model?.supported || request))) return;
    setBusy(true);
    setError('');
    let deciding = false;
    const nativeName = value.handle.replace(/_/g, '-');
    try {
      let target = createdIdentity;
      if (!target) {
        if (!model?.supported) return;
        const latest = await new WorkspaceDomain(client).describeWorkspace();
        const spec = {
          name: nativeName,
          display_name: value.name,
          soul:
            soul.trim() ||
            `Your name is ${value.name}. Follow the owner's instructions and coordinate through your available tools.`,
          role,
          model_source: 'default',
          model_fingerprint: model.fingerprint,
          skills: [],
          toolsets: ['workspace', 'skills'],
          manager: manager || null,
          team: null,
          expected_revision: latest.revision,
        };
        const proposed = (await client.invoke('agent.propose', {
          action: 'agent.create',
          spec,
        })) as Row;
        const domain = new RequestDomain(client);
        if (typeof proposed.request_id !== 'string')
          throw new Error('The creation request could not be confirmed.');
        const exact = await domain.get(proposed.request_id);
        if (!exact || exact.action !== 'agent.create')
          throw new Error('The creation request changed.');
        setRequest(exact);
        deciding = true;
        const context = await domain.review(exact.id);
        const approved = await domain.decide(exact, true, undefined, context);
        deciding = false;
        setRequestIssue(undefined);
        setRequest({ ...exact, ...approved });
        if (keepUnfinished(approved)) return;
        if (approved.state !== 'completed')
          throw new Error(
            String(
              (approved.result as Row | undefined)?.error ??
                'Creation needs review before another attempt.',
            ),
          );
        target = creationIdentity(approved);
        setCreatedIdentity(target);
      }
      await finishProfile(target);
    } catch (e) {
      if (deciding)
        setRequestIssue('The decision could not be confirmed. Check status before trying again.');
      setError(safeError(e).message);
    } finally {
      setBusy(false);
    }
  }
  const title =
    step.kind === 'choose'
      ? 'New pebble'
      : step.kind === 'existing'
        ? 'Choose a Hermes agent'
        : step.kind === 'configure'
          ? step.profile === finish ||
            state.bots.some((bot) => bot.profile === step.profile && bot.unfinished)
            ? 'Finish setup'
            : 'Add your agent'
          : 'Create a pebble';
  usePageTitle(title);
  return (
    <EditorSurface
      className="entity-page new-pebble"
      aria-label="New pebble"
      bodyClassName="contents"
      header={
        <div className="new-pebble-header">
          {step.kind !== 'choose' && (
            <IconButton
              label="Back"
              icon={ArrowLeft}
              disabled={busy}
              onClick={() => {
                if (
                  (step.kind === 'create' && createDirty && !request) ||
                  (step.kind === 'configure' && childDirty)
                ) {
                  setBackConfirm(true);
                  return;
                }
                setStep({ kind: step.kind === 'configure' ? 'existing' : 'choose' });
              }}
            />
          )}
          <PageHeader title={title} onClose={onClose} />
        </div>
      }
    >
      {step.kind === 'choose' ? (
        <div className="grid gap-3">
          <NavigationItem
            title="Add existing Hermes agent"
            media={<Users className="size-5" />}
            action={<ChevronRight />}
            onClick={() => setStep({ kind: 'existing' })}
          />
          <NavigationItem
            title="Create new pebble"
            media={<UserPlus className="size-5" />}
            action={<ChevronRight />}
            onClick={() => setStep({ kind: 'create' })}
          />
        </div>
      ) : step.kind === 'existing' ? (
        <AgentPicker
          client={client}
          state={state}
          connected={connected}
          onChoose={(profile) => setStep({ kind: 'configure', profile })}
        />
      ) : step.kind === 'configure' ? (
        <ExistingPebbleSetup
          connected={connected}
          key={step.profile}
          client={client}
          profile={step.profile}
          state={state}
          onDone={onDone}
          onDirtyChange={reportChildDirty}
        />
      ) : (
        <Form
          className="profile-form"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
          aria-busy={busy}
        >
          <LoadingBar active={loading || busy} label="Creating pebble" />
          <div className="profile-content" inert={busy}>
            {error && <Notice error>{error}</Notice>}
            {request && !createdIdentity && !busy ? (
              <div>
                <RequestReview
                  client={client}
                  request={request}
                  decisionIssue={requestIssue}
                  busy={busy}
                  onDecision={(approve, _confirmation, context) =>
                    void checkRequest(approve, context)
                  }
                  onInspect={() => void checkRequest()}
                  onCheck={() => void checkRequest()}
                />
              </div>
            ) : (
              <>
                <PebbleProfileFields value={value} onChange={patch} onAvatarBusy={setAvatarBusy}>
                  <RoleBasics
                    {...role}
                    onChange={(change) =>
                      dispatch({ type: 'change', patch: { role: { ...role, ...change } } })
                    }
                  />
                  <ReportingField
                    state={state}
                    manager={manager}
                    onChange={(manager) => dispatch({ type: 'change', patch: { manager } })}
                  />
                  <RoleDetails
                    context="new"
                    role={role}
                    onChange={(change) =>
                      dispatch({ type: 'change', patch: { role: { ...role, ...change } } })
                    }
                  />
                </PebbleProfileFields>
                <Disclosure title="Model and personality" className="mt-6">
                  <p>
                    {model?.supported
                      ? `${model.provider} · ${model.model}`
                      : (model?.reason?.message ??
                        'Configure your model in Hermes to create a new pebble.')}
                  </p>
                  <Label layout="stacked">
                    Personality
                    <Textarea
                      rows={4}
                      maxLength={12000}
                      value={soul}
                      onChange={(e) => setSoul(e.target.value)}
                    />
                  </Label>
                </Disclosure>
              </>
            )}
          </div>
          {(!request || createdIdentity) && (
            <footer className="profile-footer">
              <Label className="intro-choice">
                <Checkbox
                  checked={introduce}
                  onCheckedChange={(checked) => setIntroduce(checked === true)}
                />
                Send me a welcome message
              </Label>
              <Button
                disabled={
                  busy ||
                  uncertain ||
                  loading ||
                  !connected ||
                  (!createdIdentity && !model?.supported) ||
                  avatarBusy
                }
              >
                {createdIdentity ? 'Finish setup' : 'Create pebble'}
              </Button>
            </footer>
          )}
        </Form>
      )}
      <DiscardChanges
        open={backConfirm}
        onOpenChange={setBackConfirm}
        onDiscard={() => {
          setBackConfirm(false);
          onDirtyChange(false);
          setStep({ kind: step.kind === 'configure' ? 'existing' : 'choose' });
        }}
      />
    </EditorSurface>
  );
}
