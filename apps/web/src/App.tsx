import { ModelPicker } from './chat/ModelPicker';
import { commandCards, commandReceipt, type CommandReceipt } from './chat/CommandReceipt';
import type { ApprovalChoice } from '@hermes-client/protocol';
import { ProactiveSetup } from './proactive/ProactiveSetup';
import { PlansArea, BoardOutcome } from './work/PlansArea';
import type { AttentionNavigation } from './chat/ConversationAttention';
import { useSecretCards } from './chat/SecretCards';
import { ConversationAttention, useAttentionDocks } from './chat/ConversationAttention';
import { useManagementRequests } from './chat/useManagementRequests';
import type { TranscriptCard } from './chat/presentation';
import type { SessionClient } from '@hermes-client/protocol';
import { usePageTitle } from './ui/page-title';
import { useSharedAppearance } from './ui/useSharedAppearance';
import { DiscardChanges } from './ui/DiscardChanges';
import { ConversationInput, ComposerDraft } from './chat/ConversationInput';
import { reconcileNativeApprovals, type NativeApprovalReview } from './chat/native-approvals';
import { Confirmation } from './components/ai-elements/confirmation';
import {
  Attachment,
  AttachmentMedia,
  AttachmentContent,
  AttachmentTitle,
  AttachmentDescription,
  AttachmentActions,
  AttachmentAction,
} from './components/ui/attachment';
import { conversationCapabilities } from './chat/capability-ledger';
import { useEffect, useLayoutEffect, useRef, useState, useCallback, useMemo } from 'react';
import { safeError } from '@hermes-client/core';
import {
  ConversationDomain,
  decodeApprovals,
  decodeRoomReactions,
  decodeVoiceCall,
  approvalKey,
  StreamHandoff,
  defaultInterfaceSettings,
  decodeInterfaceSettings,
} from '@hermes-client/protocol';
import type {
  BridgeEvent,
  ConversationApproval,
  ConversationHistory,
  InterfaceSettings,
  VoiceCallRecord,
} from '@hermes-client/protocol';
import { FirstRun } from './FirstRun';
import { lazy, Suspense } from 'react';
const NewPebble = lazy(() => import('./NewPebble').then((m) => ({ default: m.NewPebble })));
const WorkspaceSettings = lazy(() =>
  import('./WorkspaceSettings').then((m) => ({ default: m.WorkspaceSettings })),
);

import { PHONE_QUERY, useMedia, scrollToLatest } from './ui/motion';
import { useSidebarFold } from './ui/sidebar-fold';
import { roomMessages } from './conversation';
import type { ChatMessage as Message } from './conversation';
import { RosterLoader, rosterPollDelay } from './chat/roster';
import { useUploads } from './chat/uploads';
import type { SharedFile } from './chat/FilesPanel';
import { fileSize } from './chat/FilesPanel';
import { Rail } from './chat/Rail';
import { PebbleAvatar, CrewAvatar } from './chat/rail/avatars';
import { searchRoster, type RosterEntry } from './chat/search-roster';
import { withReplyQuote, type ReplyQuote } from './chat/reply-quote';
import type { ChatBot as Bot } from './chat/rail/avatars';
import { useAgentExchanges } from './chat/AgentExchanges';
import { messageMentions } from './chat/mentions';
import { LiveTranscript } from './chat/LiveTranscript';
import { LiveText } from './chat/live-text';
import { Chat, ChatViewport } from './components/ai-elements/chat';
import { Inspector } from './chat/Inspector';
import type { EditTab } from './chat/Inspector';
import { Icon } from './chat/Icon';
import { Drawer } from './chat/Drawer';
import { RequestReview } from './chat/RequestReview';
import { DetailsDock } from './ui/DetailsDock';
import { HeaderBack } from './ui/HeaderBack';
import { VoiceCallEntry } from './voice/VoiceCallEntry';
import { Dictation, builtInRecognition } from './voice/Dictation';
import type { DictationHandle } from './voice/Dictation';
import { VoiceChat } from './voice/VoiceChat';
import type { VoiceChatHandle } from './voice/VoiceChat';
import type { VoiceSettingsRequest } from './voice/decode';
import { File, Image, Inbox, Phone } from 'lucide-react';
import { Button } from './components/ui/button';
import { IconButton } from './components/ui/icon-button';
import { Alert, AlertDescription } from './components/ui/alert';
import { ChatNotice, ChatNotices } from './chat/ChatNotice';
import { ApprovalCheck } from './chat/approval-check';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './components/ui/alert-dialog';
import { ConversationIdentity } from './ui/ConversationIdentity';
import { WorkspacePanels } from './ui/WorkspacePanels';
import { Menu } from './ui/primitives';
import { LoadingBar } from './components/ui/loading-bar';
import { OrganizationDomain, retainPartialGroups } from '@hermes-client/protocol';
import { organizationState } from './ui/organization';
import type { Organization, OrganizationState } from './ui/organization';
import type { SetStateAction } from 'react';
import { SearchOverlay } from './chat/SearchOverlay';
import { SendProjection } from './chat/send-projection';
import { TranscriptFollow } from './chat/viewport-motion';
import { WorkProgress } from './chat/activity';
import { conversationLocation, rememberConversation } from './chat/conversation-location';
import { ConversationDrafts } from './chat/drafts';
import { ConversationMemory } from './chat/conversation-memory';
import { reactionReceipt, RoomReactionProjection } from './chat/reactions';
import { useOverlayHistory } from './ui/overlay-history';
import type { OwnerConnection } from './OwnerShell';
import { WorkspaceSetup } from './WorkspaceSetup';
import { StartupScreen } from './StartupScreen';
import { startupTimeline } from './startup/timing';
import { OwnerSession } from './connection/session';
import { ConnectionRecovery } from './connection/recovery-context';
import { ConversationFeed } from './connection/conversation-feed';
import type { SessionTicket } from './connection/session';
import { OrgChart } from './OrgChart';
import { RequestDomain } from '@hermes-client/protocol';
import { useConversationRequests, RequestDiscoveryStatus } from './chat/ConversationRequests';
import { useQuestionCards } from './chat/QuestionCards';
import { useWorkCatalog } from './work/use-work';
import { WorkReadError } from './work/WorkReadError';
import { WorkHeader } from './work/WorkHeader';
import { WorkArea } from './work/WorkArea';
import { WorkDialog } from './work/WorkDialogs';
import type { WorkDialogTarget } from './work/WorkDialogs';
import { DocumentActions, DocumentReader, useDocumentReader } from './documents/DocumentReader';
import type { DocumentSource } from './documents/DocumentReader';
import { decodeDocumentRequest } from '@hermes-client/protocol';

import { decodeWorkspaceSnapshot } from '@hermes-client/protocol';
import type { WorkspaceSnapshot as WorkspaceState, WorkspaceBot } from '@hermes-client/protocol';
import type { Activity } from './avatar-lab/engine';
import { avatarStatus } from './ui/avatar-status';
import type { PebblePresence } from './ui/avatar-status';
import { unreadChats, useAppBadge } from './notifications/app-badge';
import { useLaunchChatLink, useMessageAlerts } from './notifications/use-message-alerts';

type Row = Record<string, unknown>;
type Selection = { kind: 'bot'; bot: Bot; sessionId: string } | { kind: 'room'; room: Row };

function object(value: unknown): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid data');
  return value as Row;
}
function rows(value: unknown): Row[] {
  if (!Array.isArray(value) || value.length > 10000) throw new Error('Invalid data');
  return value.map(object);
}
function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function App({ owner }: { owner?: OwnerConnection }) {
  const ownerRef = useRef(owner);
  ownerRef.current = owner;
  const [modelPicker, setModelPicker] = useState<string>();
  const [commandReceipts, setCommandReceipts] = useState<CommandReceipt[]>([]);
  const addCommandReceipt = (receipt: CommandReceipt) =>
    setCommandReceipts((receipts) => [...receipts.slice(-49), receipt]);
  const voicePanel = useRef<VoiceChatHandle>(null);
  const dictation = useRef<DictationHandle>(null);
  const sendLatest = useRef<() => void>(() => undefined);
  // Dictation uses Apple's built-in speech recognition (Safari on Mac and iOS).
  const [dictationAvailable] = useState(() => !!builtInRecognition());
  /** The dictated words currently shown at the end of the message box. */
  const dictated = useRef('');
  useEffect(() => {
    // Cmd+D (Mac) or Ctrl+D turns dictation on and off.
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'd' || event.shiftKey || event.altKey) return;
      if (!(event.metaKey || event.ctrlKey) || (event.metaKey && event.ctrlKey)) return;
      if (!dictation.current) return;
      event.preventDefault();
      dictation.current.toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [voiceActive, setVoiceActive] = useState(false);
  // A call is spoken: its turns stream to the call, not into the chat.
  const callLive = useRef(false);
  callLive.current = voiceActive;
  const [voiceBarTarget, setVoiceBarTarget] = useState<HTMLDivElement | null>(null);
  const [agentSettingsTab, setAgentSettingsTab] = useState<EditTab>('identity');
  const [voiceSettingsRequest, setVoiceSettingsRequest] = useState<VoiceSettingsRequest>();
  const [workspace, setWorkspace] = useState<WorkspaceState>();
  const [interfaceSettings, setInterfaceSettings] = useState(defaultInterfaceSettings);
  const [settings, setSettings] = useState(false);
  const [proactiveOpen, setProactiveOpen] = useState(false);
  const [orgOpen, setOrgOpen] = useState(false);
  const [selectedArea, setArea] = useState<'chat' | 'tasks'>('chat');
  const tasksEnabled = workspace?.features?.tasks !== false;
  const area = tasksEnabled ? selectedArea : 'chat';
  const [taskEditorOpen, setTaskEditorOpen] = useState(false);
  useEffect(() => {
    if (!tasksEnabled) setArea('chat');
  }, [tasksEnabled]);
  const [workBoard, setWorkBoard] = useState('default');
  const [workDialog, setWorkDialog] = useState<WorkDialogTarget>();
  const [workRevision, setWorkRevision] = useState(0);
  const [settingsTab, setSettingsTab] =
    useState<import('./WorkspaceSettings').SettingsTab>('general');
  const [agentStates, setAgentStates] = useState<Record<string, Activity>>({});
  const sessionProfiles = useRef(new Map<string, string>());
  const session = useRef<OwnerSession | undefined>(undefined);
  const conversationFeed = useRef<ConversationFeed | undefined>(undefined);
  const retryConnection = () => session.current?.retry();
  const mutationEpoch = useRef(0);
  const initialOpenRecovery = useRef<number | undefined>(undefined);
  const selectionEpoch = useRef(-1);
  const [recovery, setRecovery] = useState({ resources: 0, lease: 0 });
  const [connectionAvailable, setConnectionAvailable] = useState(false);
  const [chatBound, setChatBound] = useState(false);
  const autoOpened = useRef(false);
  const restoreProfile = useRef<string>(useLaunchChatLink());
  const restoreRoom = useRef('');
  const welcomeProfile = useRef('');
  const disposed = useRef(false);
  const [client, setClient] = useState<SessionClient>();
  const acceptInterfaceSettings = useCallback((value: InterfaceSettings) => {
    setInterfaceSettings((previous) => (previous.revision > value.revision ? previous : value));
  }, []);
  useSharedAppearance(
    connectionAvailable ? client : undefined,
    interfaceSettings,
    acceptInterfaceSettings,
  );
  // A tapped alert's chat, held until the roster that contains it has loaded.
  // iOS resumes a suspended app with its connection dropped, so the chat waits for it.
  const alertChat = useRef('');
  const [, setAlertTap] = useState(0);
  useMessageAlerts(connectionAvailable ? client : undefined, (profile) => {
    alertChat.current = profile;
    // A tapped alert or chat link shows its chat, pushed over home on a phone.
    setNav(false);
    if (!bots.some((candidate) => candidate.profile === profile)) restoreProfile.current = profile;
    setAlertTap((value) => value + 1);
  });
  const current = useRef<SessionClient | undefined>(undefined);
  const selected = useRef<Selection | undefined>(undefined);
  const selectionConnection = useRef<SessionClient | undefined>(undefined);
  const selectGeneration = useRef(0);
  const streamHandoff = useRef(new StreamHandoff());
  const openingChat = useRef<{ generation: number; events: BridgeEvent[] } | undefined>(undefined);
  const historyGeneration = useRef(0);
  const [bots, setBots] = useState<Bot[]>([]);
  const [rooms, setRooms] = useState<Row[]>([]);
  const roomsRef = useRef(rooms);
  roomsRef.current = rooms;
  const roomReactions = useRef(new RoomReactionProjection());
  const [selection, setSelection] = useState<Selection>();
  const [starting, setStarting] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [voiceCalls, setVoiceCalls] = useState<{
    key: string;
    entries: readonly VoiceCallRecord[];
  }>();
  const retainedMessages = useRef(messages);
  retainedMessages.current = messages;
  const [historyPage, setHistoryPage] = useState<{ sessionId: string; older: string | null }>();
  const [olderLoading, setOlderLoading] = useState(false);
  const [olderError, setOlderError] = useState('');
  const olderFlight = useRef(false);
  const prependAnchor = useRef(false);
  const sendProjection = useRef(new SendProjection());
  const workProgress = useRef(new WorkProgress());
  const conversationMemory = useRef(new ConversationMemory());
  const restoreCachedScroll = useRef(false);
  const earlierIntent = useRef(false);
  const runEpoch = useRef(0);
  const [routines, setRoutines] = useState<Row[]>([]);
  const [routinesVersion, setRoutinesVersion] = useState(0);
  const [approvals, setApprovals] = useState<NativeApprovalReview[]>([]);
  const approvalHistory = useRef(new Map<string, NativeApprovalReview[]>());
  function observeApprovals(scope: string, pending: ConversationApproval[]) {
    const rows = reconcileNativeApprovals(approvalHistory.current.get(scope) ?? [], pending);
    approvalHistory.current.set(scope, rows);
    setApprovals(rows);
  }
  const approvalRead = useRef(0);
  const [approvalsFailing, setApprovalsFailing] = useState<string>();
  const [approvalCheck] = useState(() => new ApprovalCheck(setApprovalsFailing));
  useEffect(() => () => approvalCheck.reset(), [approvalCheck]);
  /** Never throws: a failing read backs off behind a quiet notice (chat/approval-check.ts). */
  async function refreshApprovals(connection: SessionClient, target: Selection) {
    if (target.kind !== 'bot') return;
    const started = ++approvalRead.current;
    const latest = () =>
      started === approvalRead.current &&
      current.current === connection &&
      selected.current === target;
    let pending: ConversationApproval[];
    try {
      pending = await new ConversationDomain(connection).approvals(target.sessionId);
    } catch {
      if (latest())
        approvalCheck.failed(target.sessionId, () => {
          if (current.current === connection && selected.current === target)
            void refreshApprovals(connection, target);
        });
      return;
    }
    if (!latest()) return;
    approvalCheck.succeeded(target.sessionId);
    observeApprovals(target.sessionId, pending);
  }
  const approvalFlights = useRef(new Set<string>());
  const [approvalSubmitting, setApprovalSubmitting] = useState<Record<string, boolean>>({});
  const inputDraft = useRef(new ComposerDraft());
  const setDraft = (value: string) => inputDraft.current.set(value);
  const draftEdits = useRef(0);
  const attachmentDraft = useRef<{ conversation: string; edit: number } | undefined>(undefined);
  const [liveText] = useState(() => new LiveText());
  const stream = liveText.get();
  const setStream = liveText.set;
  useEffect(() => () => liveText.dispose(), [liveText]);
  const [activity, setActivity] = useState('Ready');
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const sendFlight = useRef<symbol | null>(null);
  const [openingBot, setOpeningBot] = useState<Bot>();
  const switching = !!openingBot;
  const [blocked, setBlocked] = useState(false);
  const [streamState, setStreamState] = useState<'opening' | 'live' | 'lost'>('opening');
  const streamLive = useRef(false);
  streamLive.current = streamState === 'live';
  const work = useWorkCatalog(
    client,
    workspace?.initialized ? workspace.id : undefined,
    connectionAvailable,
    recovery.resources,
  );
  const [error, setError] = useState('');
  const [unavailableChat, setUnavailableChat] = useState<string>();
  const [groupToDelete, setGroupToDelete] = useState<{ id: string; name: string }>();
  const [deletingGroup, setDeletingGroup] = useState(false);
  const [groupDeleteError, setGroupDeleteError] = useState('');
  // On a phone, home (the chat list) is the root page and a chat is pushed over it, so
  // opening the app lands on home, unless it opened from a chat link or alert.
  const [nav, setNav] = useState(() => matchMedia(PHONE_QUERY).matches && !restoreProfile.current);
  const phone = useMedia(PHONE_QUERY);
  const sidebarFold = useSidebarFold(phone);
  const [details, setDetails] = useState(
    () => localStorage.getItem('pebblecrew.details') === 'open',
  );
  const [editProfile, setEditProfile] = useState<string>();
  const dirtyEditor = useRef(false),
    pendingNavigation = useRef<(() => void) | undefined>(undefined);
  const [confirmNavigation, setConfirmNavigation] = useState(false);
  const onDirtyChange = useCallback((dirty: boolean) => {
    dirtyEditor.current = dirty;
  }, []);
  function navigate(action: () => void) {
    rememberScroll();
    if (dirtyEditor.current) {
      pendingNavigation.current = action;
      setConfirmNavigation(true);
      return false;
    }
    action();
    return true;
  }

  const [searchOpen, setSearchOpen] = useState(false);
  const [organization, setOrganization] = useState<OrganizationState>({
    revision: 0,
    sections: [{ id: 'pebbles', name: 'Pebbles', collapsed: false, items: [] }],
  });
  const organizationBase = useRef(organization);
  const organizationQueue = useRef<
    { id: string; change: (current: Organization) => Organization }[]
  >([]);
  const organizationFlight = useRef<SessionClient | undefined>(undefined);
  async function pumpOrganization() {
    if (!current.current || organizationFlight.current === current.current) return false;
    const connection = current.current;
    organizationFlight.current = connection;
    try {
      while (organizationQueue.current.length && current.current === connection) {
        const command = organizationQueue.current[0]!,
          base = organizationBase.current;
        const next = command.change(base);
        const result = await new OrganizationDomain(connection).save(
          next,
          base.revision,
          command.id,
        );
        if (current.current !== connection) return false;
        organizationQueue.current.shift();
        organizationBase.current = result;
        setOrganization({
          ...organizationQueue.current.reduce<Organization>((v, entry) => entry.change(v), result),
          revision: result.revision,
        });
      }
      return current.current === connection;
    } catch (error) {
      if (current.current === connection) {
        organizationQueue.current = [];
        try {
          const actual = await new OrganizationDomain(connection).read();
          if (current.current === connection) {
            organizationBase.current = actual;
            setOrganization(actual);
          }
        } catch {
          setOrganization(organizationBase.current);
        }
        fail(error);
      }
      return false;
    } finally {
      if (organizationFlight.current === connection) organizationFlight.current = undefined;
    }
  }
  function changeOrganization(change: SetStateAction<Organization>) {
    if (!current.current || !connectionAvailable) return;
    organizationQueue.current.push({
      id: crypto.randomUUID(),
      change: typeof change === 'function' ? change : () => change,
    });
    setOrganization((v) => ({
      ...organizationQueue.current.reduce<Organization>(
        (value, entry) => entry.change(value),
        organizationBase.current,
      ),
      revision: v.revision,
    }));
    if (organizationFlight.current !== current.current) void pumpOrganization();
  }
  const agentExchanges = useAgentExchanges(
    client,
    selection?.kind === 'bot'
      ? workspace?.bots.find((b) => b.profile === selection.bot.profile)?.id
      : undefined,
    (profile) => {
      const bot = bots.find((b) => b.profile === profile);
      return bot && client ? (
        <PebbleAvatar bot={bot} workspace={workspace} client={client} mainBadge={false} />
      ) : null;
    },
  );
  const [pinIntents, setPinIntents] = useState<Record<string, boolean>>({});
  const pendingPinIds = useRef(new Set<string>());
  const mutationQueue = useRef(Promise.resolve());
  const scrollAnimation = useRef<(() => void) | undefined>(undefined);
  const scrollAnimating = useRef(false);
  const transcriptFollow = useRef<TranscriptFollow | undefined>(undefined);
  const transcriptContext = useRef('');
  const detailsAnchor = useRef<{ id: string; offset: number } | undefined>(undefined);

  const [routinePending, setRoutinePending] = useState('');
  const [detailsTarget, setDetailsTarget] = useState<{ tab: 'files' | 'routines'; id: string }>();
  const [stopping, setStopping] = useState(false);
  const [pinOrder, setPinOrder] = useState<string[]>([]);
  const preferencesRevision = useRef(0);
  const [review, setReview] = useState<import('@hermes-client/protocol').WorkspaceRequest>();
  const [reviewBusy, setReviewBusy] = useState(false);
  const [cardsVersion, setCardsVersion] = useState(0);
  const attentionNavigations = useRef(new Map<string, AttentionNavigation>());
  const attentionDocks = useAttentionDocks();
  const [requestFocus, updateRequestFocus] = useState<string>();
  function setRequestFocus(id: string) {
    attentionDocks.focus(id);
    updateRequestFocus(id);
  }
  const management = useManagementRequests({
    client: workspace ? client : undefined,
    scope: workspace?.id,
    version: cardsVersion,
  });
  const requestCount = management.requests.filter((request) => request.state === 'pending').length;
  const secretCards = useSecretCards({
    client: client?.supportsSecrets ? client : undefined,
    sessionId: selection?.kind === 'bot' ? selection.sessionId : undefined,
    version: cardsVersion,
    scope: workspace?.id,
  });
  const requestCards = useConversationRequests({
    client,
    profile: selection?.kind === 'bot' ? selection.bot.profile : undefined,
    workspace,
    management,
    onOpen(profile, requestId) {
      const bot = bots.find((bot) => bot.profile === profile);
      if (bot) {
        setRequestFocus(requestId);
        void open(bot);
      } else {
        const main = bots.find((bot) => bot.profile === workspace?.orchestrator);
        if (main) {
          setRequestFocus(requestId);
          void open(main);
        }
      }
    },
    onFinish: (profile) => navigate(() => addPebble(profile)),
  });
  const questionCards = useQuestionCards({
    client: client?.supportsQuestions ? client : undefined,
    scope: workspace?.id,
    sessionId: selection?.kind === 'bot' ? selection.sessionId : undefined,
    version: cardsVersion,
  });
  const avatarStates = { ...agentStates };
  const availableProfiles = new Set(
    workspace?.bots
      .filter((b) => b.managed && !b.hidden && !b.deleted && b.available !== false)
      .map((b) => b.profile),
  );
  for (const request of management.requests) {
    if (request.state !== 'pending') continue;
    const profile =
      request.actor && availableProfiles.has(request.actor)
        ? request.actor
        : workspace?.orchestrator;
    if (profile) avatarStates[profile] = 'attention';
  }
  for (const [scope, entries] of approvalHistory.current) {
    if (!entries.some((entry) => entry.state === 'pending' || entry.state === 'uncertain'))
      continue;
    const profile = sessionProfiles.current.get(scope);
    if (profile) avatarStates[profile] = 'attention';
  }
  if (
    selection?.kind === 'bot' &&
    [...questionCards, ...secretCards].some((card) => card.needsInput)
  )
    avatarStates[selection.bot.profile] = 'attention';
  const avatarPresence: Record<string, PebblePresence> = {};
  for (const bot of workspace?.bots ?? []) {
    const state = avatarStates[bot.profile];
    const activeChat =
      selection?.kind === 'bot' &&
      selection.bot.profile === bot.profile &&
      avatarStatus({ state }) === 'active';
    avatarPresence[bot.profile] = { state, unread: Boolean(bot.unread) && !activeChat };
  }
  useAppBadge(
    workspace
      ? unreadChats(
          bots.map((bot) => bot.profile),
          avatarPresence,
          rooms,
        )
      : undefined,
  );
  // The chat header's Back shows how many other chats are waiting.
  const otherUnread = unreadChats(
    bots
      .map((bot) => bot.profile)
      .filter((profile) => selection?.kind !== 'bot' || selection.bot.profile !== profile),
    avatarPresence,
    rooms.filter((room) => selection?.kind !== 'room' || room.room_id !== selection.room.room_id),
  );
  const [removedDraft, setRemovedDraft] = useState('');
  const rosterLoader = useRef(new RosterLoader());
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  // Where the owner left each chat. Read only when a chat is entered (opened,
  // switched back to, or shown again after settings); never while it stays open.
  const scrollPositions = useRef(new Map<string, { top: number; follow: boolean }>());
  const restoreNavigationButton = useRef(false);
  const closeNav = useCallback((restoreFocus = false) => {
    restoreNavigationButton.current = restoreFocus === true;
    setNav(false);
  }, []);
  // Settings and the Org chart take the chat's place on a phone. Closing one returns to
  // where it was opened: home, or the chat it was opened from. Dialogs float over either.
  const pageOpenedFromHome = useRef(false);
  const finishClosingPage = useRef<() => void>(undefined);
  function leaveHomeForPage() {
    pageOpenedFromHome.current = nav;
    finishClosingPage.current = undefined;
    setNav(false);
  }
  function closePage(close: () => void) {
    if (!phone || !pageOpenedFromHome.current) return close();
    // The page stays drawn while home slides over it, then closes out of sight.
    finishClosingPage.current = close;
    setNav(true);
  }
  function homeShown() {
    finishClosingPage.current?.();
    finishClosingPage.current = undefined;
  }
  // Back from a pushed chat returns home.
  useOverlayHistory(phone && !nav, () => setNav(true));
  useOverlayHistory(unavailableChat !== undefined, () => setUnavailableChat(undefined));
  useOverlayHistory(modelPicker !== undefined, () => setModelPicker(undefined));
  useOverlayHistory(groupToDelete !== undefined, () => {
    if (deletingGroup) return false;
    setGroupToDelete(undefined);
    return true;
  });
  const navigationWasOpen = useRef(false);
  useLayoutEffect(() => {
    if (!phone) return;
    const target = nav
      ? '.pc-mobile-navigation'
      : navigationWasOpen.current
        ? restoreNavigationButton.current
          ? '.pc-chat-header [aria-label="Toggle navigation"]'
          : '.pc-chat-header'
        : null;
    if (target) document.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
    restoreNavigationButton.current = false;
    navigationWasOpen.current = nav;
  }, [nav, phone]);
  const closeReview = useCallback(() => setReview(undefined), []);
  const [pickingAgents, setPickingAgents] = useState(false);
  const [finishing, setFinishing] = useState<string>();
  /** Opens New pebble, or finishing the setup of a pebble that already exists. */
  function addPebble(finish?: string) {
    setFinishing(finish);
    setPickingAgents(true);
    setSettings(false);
  }
  const followLiveText = useCallback(() => {
    if (
      !pickingAgents &&
      document.visibilityState === 'visible' &&
      followLatest.current &&
      !scrollAnimating.current
    )
      transcriptFollow.current?.follow();
  }, [pickingAgents]);

  const transcriptPane = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const authorBot = useCallback(
    (name: string) =>
      workspace?.bots.find(
        (bot) =>
          bot.profile === name ||
          bot.handle === name.replace('@', '') ||
          (name === 'hermes' && bot.profile === 'default'),
      ),
    [workspace],
  );
  const mentions = useMemo(() => messageMentions(workspace?.bots ?? [], rooms), [workspace, rooms]);
  /** The saved read position the NEW divider is measured from (row cursors and rooms only). */
  function readCursor(target: Selection | undefined) {
    if (target?.kind === 'room') {
      const value = rooms.find((r) => r.room_id === target.room.room_id)?.read_cursor;
      return typeof value === 'number' ? value : undefined;
    }
    const bot = target && workspace?.bots.find((b) => b.id === target.bot.id);
    return bot?.cursor_type === 'row' ? bot.read_cursor : undefined;
  }
  const roster = useMemo(
    () => searchRoster(bots, workspace?.bots ?? [], rooms),
    [bots, workspace, rooms],
  );
  const authorName = useCallback((name: string) => authorBot(name)?.name ?? name, [authorBot]);
  const authorAvatar = useCallback(
    (name: string) => {
      const bot = authorBot(name);
      return (
        bot &&
        client && <PebbleAvatar bot={bot} workspace={workspace} client={client} mainBadge={false} />
      );
    },
    [authorBot, workspace, client],
  );

  const followLatest = useRef(true);
  const focusOnReady = useRef(false);
  const drafts = useRef(new ConversationDrafts());
  drafts.current.bind(workspace?.id);
  const [showLatest, setShowLatest] = useState(false);
  /** The one switch for the open chat's reading mode: following the latest message,
   *  or reading above it with Latest messages shown. While a chat is open this is
   *  its only truth; a saved place is read only when the chat is entered again. */
  const setFollowing = useCallback((follow: boolean) => {
    followLatest.current = follow;
    setShowLatest(!follow);
  }, []);
  const displayedRead = useRef<{ key: string; cursor: number } | undefined>(undefined);
  const acknowledgedRead = useRef(new Map<string, number>());
  function observeCalls(target: Selection, entries: readonly VoiceCallRecord[], replace = false) {
    const key = draftKey(target);
    setVoiceCalls((current) => {
      if (replace || current?.key !== key) return { key, entries };
      const known = new Set(current.entries.map((call) => call.id));
      const added = entries.filter((call) => !known.has(call.id) && !!known.add(call.id));
      return added.length ? { key, entries: [...current.entries, ...added] } : current;
    });
  }
  function observedHistory(target: Selection, history: ConversationHistory, replace = false) {
    if (target.kind !== 'bot') return;
    if (replace || history.voiceCalls?.length)
      observeCalls(target, history.voiceCalls ?? [], replace);
    const { coverage } = history;
    const bot = workspaceRef.current?.bots.find((b) => b.id === target.bot.id);
    // Only acknowledge a native roster cursor covered by the loaded history.
    // A later background snapshot cannot mark unseen messages as read.
    if (
      bot?.read_key &&
      typeof bot.cursor === 'number' &&
      (bot.cursor_type === 'row'
        ? coverage.rowIds
          ? coverage.rowIds.includes(bot.cursor)
          : coverage.maxRow >= bot.cursor
        : coverage.count >= bot.cursor)
    )
      displayedRead.current = { key: bot.read_key, cursor: bot.cursor };
  }
  function acknowledgeRead() {
    const seen = displayedRead.current;
    if (
      !seen ||
      !current.current ||
      document.visibilityState !== 'visible' ||
      !followLatest.current ||
      // On a phone the chat under home is hidden; it is read once it is pushed in.
      (phone && nav) ||
      pickingAgents ||
      settings ||
      orgOpen
    )
      return;
    if ((acknowledgedRead.current.get(seen.key) ?? -1) >= seen.cursor) return;
    const connection = current.current;
    acknowledgedRead.current.set(seen.key, seen.cursor);
    void connection
      .invoke('presentation.read', seen)
      .then(() => {
        if (current.current === connection)
          void loadRoster(connection, true).catch(() => undefined);
      })
      .catch(() => acknowledgedRead.current.delete(seen.key));
  }
  useEffect(() => {
    acknowledgeRead();
  }, [messages, workspace, settings, pickingAgents, orgOpen, phone, nav]);
  const draftKey = (target: Selection) =>
    target.kind === 'bot'
      ? `bot:${target.bot.id ?? target.bot.profile}`
      : `room:${text(target.room.room_id)}`;
  // Reply quotes belong to one conversation; switching chats leaves them behind.
  const [reply, setReply] = useState<{ key: string; quote: ReplyQuote } | undefined>();
  const replyQuote = selection && reply?.key === draftKey(selection) ? reply.quote : undefined;
  function rememberConversationView() {
    const target = selected.current;
    if (target?.kind !== 'bot' || !current.current) return;
    conversationMemory.current.bind(workspace?.id ?? '');
    conversationMemory.current.remember(draftKey(target), {
      profile: target.bot.profile,
      sessionId: target.sessionId,
      messages: retainedMessages.current,
      stream: liveText.get(),
      running,
      activity,
      older: historyPage?.sessionId === target.sessionId ? historyPage.older : undefined,
      projection: sendProjection.current,
      handoff: streamHandoff.current,
      progress: workProgress.current,
      binding: { connection: current.current, epoch: selectionEpoch.current },
      calls: voiceCalls?.key === draftKey(target) ? voiceCalls.entries : [],
      read: displayedRead.current,
      blocked,
      attachmentUncertain,
    });
  }
  const [inspectedConversation, setInspectedConversation] = useState('');
  const inspectorKey = selection ? draftKey(selection) : '';
  useEffect(() => {
    if (details) setInspectedConversation(inspectorKey);
  }, [details, inspectorKey]);
  const attentionKey = workspace?.id + ':' + (selection ? draftKey(selection) : '');
  let attentionNavigation = attentionNavigations.current.get(attentionKey);
  if (!attentionNavigation) {
    attentionNavigation = { selection: undefined, order: new Map() };
    attentionNavigations.current.set(attentionKey, attentionNavigation);
  }

  const attachmentInput = useRef<HTMLInputElement>(null);
  const fileSession =
    client && selection?.kind === 'bot' && selectionConnection.current === client
      ? selection.sessionId
      : undefined;
  const documentReader = useDocumentReader(selection ? draftKey(selection) : '');
  const showDocument = useRef(documentReader.show);
  showDocument.current = (value) => {
    captureDetailsAnchor();
    documentReader.show(value);
  };
  const documentRequests = useRef(new Set<string>());
  const uploads = useUploads(client, selection ? draftKey(selection) : '', fileSession);
  const [attachmentUncertain, setAttachmentUncertain] = useState(false);
  const [sharedFiles, setSharedFiles] = useState<SharedFile[]>([]),
    [filesVersion, setFilesVersion] = useState(0);
  useEffect(() => {
    let live = true;
    setSharedFiles([]);
    if (client?.supportsAttachments && fileSession && historyPage?.sessionId !== fileSession)
      void new ConversationDomain(client)
        .files(fileSession)
        .then((files) => {
          if (live) setSharedFiles(files);
        })
        .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [client, fileSession, filesVersion, historyPage?.sessionId]);
  async function checkAttachmentSend(discard = false) {
    if (!client || selection?.kind !== 'bot') return;
    const target = selection,
      connection = client;
    try {
      const value = (await client.invoke(discard ? 'files.discard' : 'files.reconcile', {
        session_id: selection.sessionId,
      })) as { state: string; ids?: string[] };
      await refreshHistory(connection, target);
      if (current.current !== connection || selected.current !== target) return;
      if (value.state !== 'uncertain') {
        setBlocked(false);
        setAttachmentUncertain(false);
        setError('');
        if (value.state === 'accepted') {
          uploads.sent(draftKey(selection), value.ids ?? []);
          if (
            attachmentDraft.current?.conversation === draftKey(selection) &&
            attachmentDraft.current.edit === draftEdits.current
          ) {
            setDraft('');
            drafts.current.delete(draftKey(selection));
          }
        }
        attachmentDraft.current = undefined;
      } else
        setError(
          'The send is still unconfirmed. Review the conversation before discarding pending files.',
        );
    } catch (e) {
      fail(e);
    }
  }
  function fail(error: unknown) {
    setError(safeError(error).message);
  }
  function disconnect() {
    session.current?.close();
    conversationFeed.current?.close();
    session.current = undefined;
    setConnectionAvailable(false);
    setChatBound(false);
    organizationQueue.current = [];
    setWorkspace(undefined);
    setInterfaceSettings(defaultInterfaceSettings);
    workProgress.current.reply();
    setAgentStates({});
    sessionProfiles.current.clear();
    setSettings(false);
    selectGeneration.current++;
    current.current = undefined;
    selected.current = undefined;
    selectionConnection.current = undefined;
    setClient(undefined);
    approvalHistory.current.clear();
    conversationMemory.current.clear();
    setSelection(undefined);
    setBots([]);
    setRooms([]);
    sendProjection.current = new SendProjection();
    setMessages([]);
    setRoutines([]);
    setApprovals([]);
    setStream('');
    setDraft('');
    setRunning(false);
    setBusy(false);
    setOpeningBot(undefined);
    setBlocked(false);
    setStreamState('opening');
    setError('');
    setUnavailableChat(undefined);
    displayedRead.current = undefined;
    acknowledgedRead.current.clear();
    scrollPositions.current.clear();
    setRemovedDraft('');
    setReview(undefined);
    setPickingAgents(false);
    drafts.current.clear();
    focusOnReady.current = false;
    setFollowing(true);
  }
  useEffect(() => {
    if (client && !starting) startupTimeline.mark('ready');
  }, [client, starting]);
  useEffect(() => {
    disposed.current = false;
    if (ownerRef.current) void startConnection((signal) => ownerRef.current!.ticket(signal));
    return () => {
      disposed.current = true;
      session.current?.close();
      conversationFeed.current?.close();
    };
  }, []);
  useEffect(() => {
    if (!client || !connectionAvailable || busy || autoOpened.current || !workspace?.initialized)
      return;
    if (initialOpenRecovery.current === recovery.resources) return;
    const location = starting ? conversationLocation(workspace.id) : undefined;
    const roomId = restoreRoom.current || (location?.kind === 'room' ? location.id : '');
    if (roomId) {
      const room = rooms.find((r) => text(r.room_id) === roomId);
      restoreRoom.current = '';
      if (room) {
        autoOpened.current = true;
        openRoom(room, { restore: true });
        return;
      }
    }
    const savedBot =
      location?.kind === 'bot' ? workspace.bots.find((bot) => bot.id === location.id) : undefined;
    const savedProfile =
      savedBot && bots.some((bot) => bot.profile === savedBot.profile)
        ? savedBot.profile
        : undefined;
    const profile = restoreProfile.current || savedProfile || workspace.orchestrator;
    const bot = bots.find((b) => b.profile === profile);
    if (!bot?.canonical) {
      setStarting(false);
      return;
    }
    autoOpened.current = true;
    restoreProfile.current = '';
    void open(bot, { restore: true }).then(async (result) => {
      if (current.current !== client) return;
      if (result === 'opened' || result === 'unavailable') setStarting(false);
      if (result === 'recovering') {
        autoOpened.current = false;
        restoreProfile.current = bot.profile;
        initialOpenRecovery.current = recovery.resources;
      }
      if (result === 'opened' && welcomeProfile.current === bot.profile) {
        welcomeProfile.current = '';
        try {
          await client.invoke('workspace.welcome', { profile: bot.profile });
          await loadRoster(client);
        } catch {
          setError(
            'Your agent’s welcome could not be confirmed. Check the chat before asking again.',
          );
        }
      }
    });
  }, [client, connectionAvailable, busy, workspace, bots, rooms, starting, recovery.resources]);
  useLayoutEffect(() => {
    const pane = transcriptPane.current;
    if (!pane || pickingAgents) return;
    if (transcriptFollow.current?.node !== pane) {
      transcriptFollow.current?.dispose();
      transcriptFollow.current = new TranscriptFollow(pane);
      transcriptContext.current = '';
    }
    const key = selection ? draftKey(selection) : '';
    const opening = key !== transcriptContext.current;
    transcriptContext.current = key;
    if (restoreCachedScroll.current) {
      restoreCachedScroll.current = false;
      transcriptFollow.current.cancel();
      const saved = scrollPositions.current.get(key);
      if (saved && !saved.follow) pane.scrollTop = saved.top;
      else transcriptFollow.current.snap();
      return;
    }
    if (followLatest.current && !scrollAnimating.current) {
      if (!opening) {
        transcriptFollow.current.follow();
        return;
      }
      transcriptFollow.current.snap();
      const rows = pane.querySelectorAll<HTMLElement>('.message-group[data-message-role]');
      const target =
        rows[rows.length - 1] ?? pane.querySelector<HTMLElement>('[data-earlier-history]');
      if (target && target.getBoundingClientRect().bottom <= pane.getBoundingClientRect().top) {
        setFollowing(false);
        transcriptFollow.current.snap(target);
      }
    }
  }, [messages, pickingAgents, running, selection, settings, starting]);
  useLayoutEffect(() => {
    const pane = transcriptPane.current;
    if (!pane) return;
    const observer = new ResizeObserver(() => {
      if (followLatest.current && !pickingAgents && !scrollAnimating.current)
        transcriptFollow.current?.resized();
    });
    observer.observe(pane);
    const content = pane.querySelector('.pc-messages');
    if (content) observer.observe(content);
    return () => observer.disconnect();
  }, [client, selection, pickingAgents, settings, starting]);
  useEffect(() => {
    // Only a hidden page pauses following. A visible window without focus (the
    // owner working in another app beside it) still brings new replies into view.
    const visibility = () =>
      document.visibilityState === 'hidden'
        ? transcriptFollow.current?.pause()
        : transcriptFollow.current?.resume(followLatest.current);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      transcriptFollow.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (!phone) return;
    const blurComposer = () => {
      if (document.activeElement === composer.current) composer.current?.blur();
      focusOnReady.current = false;
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') blurComposer();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', blurComposer);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', blurComposer);
    };
  }, [phone]);
  useLayoutEffect(() => {
    if (phone) {
      focusOnReady.current = false;
      return;
    }
    if (
      focusOnReady.current &&
      !busy &&
      !blocked &&
      !pickingAgents &&
      composer.current &&
      !composer.current.disabled
    ) {
      focusOnReady.current = false;
      composer.current.focus();
    }
  }, [busy, blocked, pickingAgents, selection, starting, phone]);
  const captureDetailsAnchor = useCallback(() => {
    detailsAnchor.current = undefined;
    const pane = transcriptPane.current;
    if (pane && !followLatest.current) {
      const top = pane.getBoundingClientRect().top;
      const message = [...pane.querySelectorAll<HTMLElement>('[data-message-id]')].find(
        (n) => n.getBoundingClientRect().bottom > top,
      );
      if (message)
        detailsAnchor.current = {
          id: message.dataset.messageId!,
          offset: message.getBoundingClientRect().top - top,
        };
    }
  }, []);
  const openDocument = useCallback(
    (source: DocumentSource) => {
      captureDetailsAnchor();
      documentReader.open(source);
    },
    [captureDetailsAnchor, documentReader.open],
  );
  function toggleDetails(value: boolean) {
    detailsAnchor.current = undefined;
    captureDetailsAnchor();
    localStorage.setItem('pebblecrew.details', value ? 'open' : 'closed');
    setDetails(value);
    if (!value)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('.chat-title')?.focus({ preventScroll: true }),
      );
  }
  useOverlayHistory(
    details &&
      !documentReader.state &&
      phone &&
      (!settings || settingsTab === 'agents') &&
      !pickingAgents &&
      !searchOpen,
    () => {
      toggleDetails(false);
      return true;
    },
  );
  useOverlayHistory(
    !!documentReader.state && phone && !settings && !pickingAgents && !searchOpen,
    () => {
      documentReader.close();
      return true;
    },
  );
  useEffect(() => {
    if (!details || documentReader.state) return;
    const escape = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        !document.querySelector('[role="dialog"][data-state="open"]')
      ) {
        e.preventDefault();
        toggleDetails(false);
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [details, phone, documentReader.state]);
  const restoreDetailsAnchor = useCallback(() => {
    const pane = transcriptPane.current,
      anchor = detailsAnchor.current;
    if (pane && followLatest.current) {
      pane.scrollTop = pane.scrollHeight;
      return;
    }
    if (pane && anchor) {
      const node = pane.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(anchor.id)}"]`);
      if (node)
        pane.scrollTop +=
          node.getBoundingClientRect().top - pane.getBoundingClientRect().top - anchor.offset;
    }
  }, []);
  useLayoutEffect(() => {
    const pane = transcriptPane.current,
      target = selected.current;
    if (settings || orgOpen || !pane || !target) return;
    const saved = scrollPositions.current.get(draftKey(target));
    if (saved) {
      setFollowing(saved.follow);
      pane.scrollTop = saved.follow ? pane.scrollHeight : saved.top;
      document.querySelector<HTMLElement>('.chat-title')?.focus({ preventScroll: true });
    }
  }, [settings, orgOpen]);
  useEffect(
    () => () => {
      scrollAnimation.current?.();
      transcriptFollow.current?.cancel();
    },
    [],
  );
  function jumpToLatest() {
    const pane = transcriptPane.current;
    if (!pane) return;
    scrollAnimation.current?.();
    transcriptFollow.current?.cancel();
    scrollAnimating.current = true;
    scrollAnimation.current = scrollToLatest(
      pane,
      () => {
        scrollAnimating.current = false;
        setFollowing(true);
        transcriptFollow.current?.snap();
        acknowledgeRead();
        if (matchMedia('(pointer: fine)').matches) composer.current?.focus({ preventScroll: true });
      },
      () => {
        scrollAnimating.current = false;
      },
    );
  }

  async function loadOlderHistory() {
    const target = selected.current,
      connection = current.current;
    if (
      !connection ||
      target?.kind !== 'bot' ||
      historyPage?.sessionId !== target.sessionId ||
      !historyPage.older ||
      olderFlight.current
    )
      return;
    olderFlight.current = true;
    earlierIntent.current = false;
    setOlderLoading(true);
    setOlderError('');
    try {
      const page = await new ConversationDomain(connection).olderConversation(
        target.sessionId,
        historyPage.older,
      );
      if (current.current !== connection || selected.current !== target) return;
      setFollowing(false);
      transcriptFollow.current?.cancel();
      captureDetailsAnchor();
      prependAnchor.current = true;
      setMessages((previous) => sendProjection.current.prepend(page.messages, previous));
      if (page.voiceCalls?.length) observeCalls(target, page.voiceCalls);
      setHistoryPage({ sessionId: target.sessionId, older: page.page?.older ?? null });
    } catch {
      if (current.current === connection && selected.current === target)
        setOlderError('Earlier messages could not be loaded.');
    } finally {
      olderFlight.current = false;
      setOlderLoading(false);
    }
  }
  useLayoutEffect(() => {
    if (prependAnchor.current) {
      prependAnchor.current = false;
      restoreDetailsAnchor();
      rememberScroll();
    }
  }, [messages, voiceCalls, restoreDetailsAnchor]);
  useEffect(() => {
    const target = selected.current;
    if (!client || !details || documentReader.state || target?.kind !== 'bot') return;
    let active = true;
    void client
      .invoke('routines.list', { profile: target.bot.profile })
      .then((value) => {
        if (active && selected.current === target) setRoutines(rows(object(value).jobs ?? []));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [client, details, selection, documentReader.state, routinesVersion]);

  async function refreshHistory(connection: SessionClient, target: Selection, complete = false) {
    if (target.kind !== 'bot' || selectionConnection.current !== connection) return;
    // Native history can already contain a partial turn. Keep it out of the
    // committed transcript while its streamed presentation is still visible.
    if (sendProjection.current.replying && !complete) return;
    const terminalEpoch = runEpoch.current;
    const generation = ++historyGeneration.current;
    const data = await new ConversationDomain(connection).history(
      target.sessionId,
      retainedMessages.current,
    );
    if (current.current === connection && selected.current === target) {
      if (
        generation === historyGeneration.current &&
        terminalEpoch === runEpoch.current &&
        (!sendProjection.current.replying || complete)
      ) {
        observedHistory(target, data);
        setMessages(sendProjection.current.project(data.messages, complete));
        if (complete) {
          setStream('');
          setRunning(false);
          setStopping(false);
        }
      }
    }
  }

  async function reactToMessage(id: string, emoji: string | null) {
    const connection = current.current,
      target = selected.current;
    if (!connection || !target || !connectionAvailable) return;
    if (!(target.kind === 'bot' ? connection.supportsReactions : connection.supportsRoomReactions))
      return;
    try {
      const domain = new ConversationDomain(connection);
      let result: Awaited<ReturnType<ConversationDomain['react']>>;
      if (target.kind === 'bot') result = await domain.react(target.sessionId, Number(id), emoji);
      else {
        const receipt = await domain.reactRoom(text(target.room.room_id), id, emoji);
        if (current.current !== connection || selected.current !== target) return;
        roomReactions.current.accept(receipt.state);
        result = receipt;
      }
      if (current.current !== connection || selected.current !== target) return;
      setMessages((old) =>
        old.map((m) => (m.id === result.id ? { ...m, reactions: result.reactions } : m)),
      );
    } catch (error) {
      fail(error);
    }
  }

  async function receive(connection: SessionClient, event: BridgeEvent) {
    if (current.current !== connection) return;
    voicePanel.current?.event(event);
    if (event.type === 'exchanges.changed') {
      agentExchanges.refresh();
      return;
    }
    if (event.type === 'questions.changed' || event.type === 'secret.changed') {
      setCardsVersion((version) => version + 1);
      return;
    }
    if (event.type === 'routines.changed') {
      if (
        selected.current?.kind === 'bot' &&
        object(event.payload).profile === selected.current.bot.profile
      )
        setRoutinesVersion((version) => version + 1);
      return;
    }
    if (event.type === 'workspace.changed' || event.type === 'requests.changed') {
      setCardsVersion((version) => version + 1);
      await loadRoster(connection, true);
      return;
    }
    if (
      (event.type === 'tool.complete' && event.payload?.name !== 'pebble_progress') ||
      event.type === 'message.complete'
    )
      void loadRoster(connection).catch((error) => {
        if (current.current === connection) fail(error);
      });
    if (event.type === 'message.complete') agentExchanges.refresh();
    const profile = sessionProfiles.current.get(event.session_id ?? '');
    if (profile) {
      const state: Activity | undefined =
        event.type === 'approval.request'
          ? 'attention'
          : event.type === 'message.start' || event.type === 'tool.complete'
            ? 'thinking'
            : event.type === 'tool.start'
              ? 'working'
              : event.type === 'message.complete'
                ? event.payload?.status === 'error'
                  ? 'attention'
                  : 'done'
                : undefined;
      if (state) setAgentStates((old) => ({ ...old, [profile]: state }));
    }
    const target = selected.current;
    if (
      openingChat.current &&
      event.session_id &&
      /^(message\.|tool\.|status\.|voice\.call\.ended$|error$)/.test(event.type)
    ) {
      if (openingChat.current.events.length < 4096) openingChat.current.events.push(event);
      else if (openingChat.current.events.length === 4096)
        openingChat.current.events.push({ type: 'bridge.resync' });
      return;
    }
    if (!target || target.kind !== 'bot' || event.session_id !== target.sessionId) return;
    if (event.type === 'voice.call.ended') {
      const call = decodeVoiceCall(event.payload);
      if (call) observeCalls(target, [call]);
      return;
    }
    if (event.type === 'document.open') {
      try {
        const request = decodeDocumentRequest(event.payload);
        if (!documentRequests.current.has(request.requestId)) {
          documentRequests.current.add(request.requestId);
          if (documentRequests.current.size > 100)
            documentRequests.current.delete(documentRequests.current.values().next().value!);
          showDocument.current(request);
        }
      } catch {
        /* Invalid or expired live requests never change navigation. */
      }
      return;
    }
    const payload = event.payload ?? {};
    const handoff = streamHandoff.current.accept(
      event.type,
      event.stream_position,
      text(payload.text),
    );
    if (!handoff.accepted) return;
    if (event.type === 'message.reaction') {
      const result = reactionReceipt(payload);
      setMessages((old) =>
        old.map((m) => (m.id === result.id ? { ...m, reactions: result.reactions } : m)),
      );
    }
    if (callLive.current && /^(message\.(start|delta)|tool\.|status\.)/.test(event.type)) return;
    if (callLive.current && event.type === 'message.complete') {
      await refreshHistory(connection, target, true);
      return;
    }
    if (event.type === 'message.start') {
      runEpoch.current++;
      sendProjection.current.beginReply();
      setRunning(true);
      setStream('');
      setActivity(workProgress.current.begin());
    }
    if (event.type === 'message.delta') {
      const delta = handoff.text;
      setStream((old) => old + delta);
      if (delta.trim()) setActivity('');
    }
    if (event.type === 'message.complete') {
      const persisted = payload.persisted_turn;
      if (persisted && typeof persisted === 'object' && 'final_assistant_row_id' in persisted)
        sendProjection.current.completeReply(persisted.final_assistant_row_id);
      workProgress.current.reply();
      setActivity(payload.status === 'error' ? 'Turn failed' : '');
      if (payload.status === 'error')
        setError('Hermes reported a failed turn. Refresh to inspect its history.');
      await refreshHistory(connection, target, true);
    }
    if (event.type === 'tool.start')
      setActivity(
        workProgress.current.toolStarted(text(payload.tool_id), text(payload.name), payload.args),
      );
    if (event.type === 'tool.complete')
      setActivity(workProgress.current.toolCompleted(text(payload.tool_id), text(payload.name)));
    if (event.type === 'status.update')
      setActivity(workProgress.current.status(text(payload.kind), text(payload.text)));
    if (event.type === 'approval.request') {
      await refreshApprovals(connection, target);
    }
    if (event.type === 'error') setError('Hermes reported an error. Refresh before retrying.');
  }

  function clearRemovedConversation(message: string) {
    selectGeneration.current++;
    setOpeningBot(undefined);
    setBusy(false);
    selected.current = undefined;
    setSelection(undefined);
    setRemovedDraft(inputDraft.current.get());
    setDraft('');
    sendProjection.current = new SendProjection();
    setMessages([]);
    setStream('');
    setRunning(false);
    setStopping(false);
    setApprovals([]);
    setRoutines([]);
    setError(message);
    autoOpened.current = true;
    restoreProfile.current = '';
    restoreRoom.current = '';
  }

  async function loadRoster(connection: SessionClient, invalidate = false) {
    return rosterLoader.current.load(
      connection,
      async (isCurrent) => {
        if (connection.supportsWorkspace) {
          const data = object(await connection.invoke('workspace.snapshot', {}));
          if (current.current !== connection || !isCurrent()) return;
          const state = decodeWorkspaceSnapshot(data.workspace);
          if (
            workspaceRef.current?.id === state.id &&
            state.revision < workspaceRef.current.revision
          )
            return;
          const decodedOrganization = organizationState(data.organization);
          const org =
            data.rooms_complete === false && workspaceRef.current?.id === state.id
              ? retainPartialGroups(organizationBase.current, decodedOrganization)
              : decodedOrganization;
          if (
            organizationFlight.current !== connection &&
            (workspaceRef.current?.id !== state.id ||
              org.revision >= organizationBase.current.revision)
          ) {
            organizationBase.current = org;
            setOrganization({
              ...organizationQueue.current.reduce<Organization>((v, entry) => entry.change(v), org),
              revision: org.revision,
            });
          }
          setWorkspace(state);
          workspaceRef.current = state;
          startupTimeline.mark('roster');
          setBots(state.bots.filter((b) => b.managed && !b.hidden));
          const loadedRooms = rows(data.rooms);
          setRooms((existing) =>
            data.rooms_complete === false
              ? [
                  ...loadedRooms,
                  ...existing.filter(
                    (room) => !loadedRooms.some((r) => r.read_key === room.read_key),
                  ),
                ]
              : loadedRooms,
          );
          const prefs = object(data.preferences);
          const appearance =
            data.interface_settings === undefined
              ? defaultInterfaceSettings
              : decodeInterfaceSettings(data.interface_settings);
          acceptInterfaceSettings(appearance);
          setPinOrder(Array.isArray(prefs.pin_order) ? prefs.pin_order.map(String) : []);
          preferencesRevision.current = Number(prefs.revision) || 0;
          const target = selected.current;
          const surviving =
            target?.kind === 'bot'
              ? state.bots.find((b) => b.id === target.bot.id && b.managed && !b.hidden)
              : undefined;
          const roomSurviving =
            target?.kind === 'room' && data.rooms_complete !== false
              ? loadedRooms.some((r) => r.room_id === target.room.room_id)
              : true;
          if (
            target &&
            ((target.kind === 'bot' && !surviving) || (target.kind === 'room' && !roomSurviving))
          ) {
            clearRemovedConversation('This conversation is no longer in your sidebar.');
          }
          if (surviving && target?.kind === 'bot' && target.bot.profile !== surviving.profile) {
            // Reopen a proven native rename, retaining this incarnation's draft.
            restoreProfile.current = surviving.profile;
            autoOpened.current = false;
          }
          if (
            surviving &&
            target?.kind === 'bot' &&
            surviving.read_key &&
            displayedRead.current?.key === surviving.read_key &&
            typeof surviving.cursor === 'number' &&
            surviving.cursor > displayedRead.current.cursor
          ) {
            await refreshHistory(connection, target);
          }
        } else {
          const roster = object(await connection.invoke('bots.list', {}));
          const nativeRooms = object(await connection.invoke('rooms.list', {}));
          if (current.current !== connection || !isCurrent()) return;
          setBots(
            rows(roster.bots).map((b) => ({
              profile: text(b.profile),
              name: text(b.name),
              description: text(b.description),
              canonical: b.canonical === true,
            })),
          );
          setRooms(rows(nativeRooms.rooms));
        }
      },
      invalidate,
    );
  }
  useEffect(() => {
    if (!client || !connectionAvailable) return;
    let gone = false,
      timer: ReturnType<typeof setTimeout>,
      failures = 0;
    const tick = async () => {
      if (document.visibilityState === 'visible') {
        try {
          await loadRoster(client);
          failures = 0;
        } catch {
          failures = Math.min(failures + 1, 3);
        }
      }
      if (!gone)
        timer = setTimeout(() => void tick(), rosterPollDelay(streamLive.current, failures));
    };
    const focus = () => {
      if (document.visibilityState === 'visible') void loadRoster(client).catch(() => undefined);
    };
    timer = setTimeout(() => void tick(), rosterPollDelay(streamLive.current, 0));
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    return () => {
      gone = true;
      clearTimeout(timer);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [client, connectionAvailable]);
  function rememberScroll() {
    if (orgOpen) return;
    const target = selected.current,
      pane = transcriptPane.current;
    if (target && pane)
      scrollPositions.current.set(draftKey(target), {
        top: pane.scrollTop,
        follow: followLatest.current,
      });
  }

  async function connect(endpoint: string, token: string) {
    await startConnection(async () => ({ bridgeUrl: endpoint, ticket: token }));
  }
  async function startConnection(ticket: (signal: AbortSignal) => Promise<SessionTicket>) {
    session.current?.close();
    conversationFeed.current?.close();
    setBusy(true);
    setError('');
    setStreamState('opening');
    setChatBound(false);
    organizationQueue.current = [];
    autoOpened.current = false;
    initialOpenRecovery.current = undefined;
    const owned = new OwnerSession({ ticket, localDev: import.meta.env.DEV });
    const connection = owned.client;
    session.current = owned;
    current.current = connection;
    const feed = new ConversationFeed({
      client: connection,
      target: () => {
        const target = selected.current;
        return target?.kind === 'bot'
          ? {
              profile: target.bot.profile,
              sessionId: target.sessionId,
              identity: target,
              generation: selectGeneration.current,
              mutation: mutationEpoch.current,
              bound: selectionEpoch.current === owned.bindingEpoch,
              pending: !!sendFlight.current || !!openingChat.current,
            }
          : undefined;
      },
      history: () => retainedMessages.current,
      receive: (event) => receive(connection, event),
      apply: (snapshot, identity) => {
        const target = selected.current;
        if (current.current !== connection || target !== identity || target.kind !== 'bot') return;
        if (target.sessionId !== snapshot.sessionId) {
          const previousId = target.sessionId;
          setHistoryPage((previous) =>
            previous?.sessionId === previousId
              ? { ...previous, sessionId: snapshot.sessionId }
              : previous,
          );
          target.sessionId = snapshot.sessionId;
          const rebound = { ...target };
          selected.current = rebound;
          setSelection(rebound);
        }
        selectionConnection.current = connection;
        selectionEpoch.current = owned.bindingEpoch;
        const restored = sendProjection.current.restore(snapshot);
        streamHandoff.current.restore(snapshot.streamPosition, snapshot.running);
        observedHistory(target, snapshot.history);
        setMessages(restored.messages);
        setStream(restored.stream);
        setRunning(snapshot.running);
        if (!snapshot.running) setStopping(false);
        setChatBound(true);
      },
    });
    conversationFeed.current = feed;
    owned.registerResource(async (leaseChanged, revision) => {
      if (current.current !== connection || disposed.current) return true;
      if (leaseChanged && selectionEpoch.current !== owned.bindingEpoch) setChatBound(false);
      await loadRoster(connection, true);
      const settled = await feed.recover(leaseChanged, revision);
      const target = selected.current;
      if (settled && target?.kind === 'bot') {
        if (selectionEpoch.current === owned.bindingEpoch) setChatBound(true);
        await refreshApprovals(connection, target);
      }
      if (current.current === connection) {
        setCardsVersion((version) => version + 1);
        agentExchanges.refresh();
      }
      return settled;
    });
    let usable = false;
    owned.subscribe((notice) => {
      if (current.current !== connection || disposed.current) return;
      if (notice.kind === 'event') {
        void feed.event(notice.event).catch(() => owned.retry());
      } else if (notice.kind === 'recovery') {
        setRecovery((value) => ({
          resources: value.resources + 1,
          lease: value.lease + (notice.leaseChanged ? 1 : 0),
        }));
      } else if (notice.kind === 'status') {
        const status = notice.status;
        const available = status.kind === 'available';
        if (available && selectionEpoch.current !== owned.bindingEpoch) setChatBound(false);
        setConnectionAvailable(available);
        setStreamState(
          available && status.updates === 'live'
            ? 'live'
            : status.kind === 'starting'
              ? 'opening'
              : 'lost',
        );
        if (available) {
          startupTimeline.mark('connected');
          if (!usable) setError('');
          usable = true;
          setClient(connection);
          setBusy(false);
        } else if (!usable && status.kind === 'unavailable') {
          setBusy(false);
          setError(
            status.reason === 'capacity'
              ? 'Close an unused Pebble Crew tab, then try again.'
              : 'Hermes is not responding yet. Retrying automatically.',
          );
        }
      }
    });
    owned.start();
  }

  useEffect(() => {
    if (!alertChat.current || !client || !connectionAvailable) return;
    const bot = bots.find((candidate) => candidate.profile === alertChat.current);
    if (!bot) return;
    alertChat.current = '';
    void open(bot);
  });
  async function open(
    bot: Bot,
    { restore = false }: { restore?: boolean } = {},
  ): Promise<'opened' | 'unavailable' | 'recovering' | 'superseded'> {
    if (!client || !connectionAvailable) return 'unavailable';
    if (!bot.canonical) {
      if (restore) return 'unavailable';
      if (bot.unfinished) addPebble(bot.profile);
      else setUnavailableChat(bot.name);
      return 'unavailable';
    }
    rememberScroll();
    if (!restore) rememberConversationView();
    restoreCachedScroll.current = false;
    conversationMemory.current.bind(workspace?.id ?? '');
    const warm = !restore
      ? conversationMemory.current.take(`bot:${bot.id ?? bot.profile}`, bot.profile)
      : undefined;
    const generation = ++selectGeneration.current;
    setOpeningBot(restore || warm ? undefined : bot);
    setError('');
    setBusy(!warm);
    if (!restore) {
      setOrgOpen(false);
      setNav(false);
      setPickingAgents(false);
    }
    earlierIntent.current = false;
    if (warm) {
      const target: Selection = { kind: 'bot', bot, sessionId: warm.sessionId };
      selected.current = target;
      selectionConnection.current = client;
      selectionEpoch.current = warm.binding.epoch;
      setSelection(target);
      setDraft(drafts.current.get(draftKey(target)) ?? '');
      sendProjection.current = warm.projection;
      streamHandoff.current = warm.handoff;
      workProgress.current = warm.progress;
      displayedRead.current = warm.read;
      setMessages(warm.messages);
      retainedMessages.current = warm.messages;
      setStream(warm.stream);
      setRunning(warm.running);
      setActivity(warm.activity);
      setHistoryPage(
        warm.older === undefined ? undefined : { sessionId: warm.sessionId, older: warm.older },
      );
      setVoiceCalls({ key: draftKey(target), entries: warm.calls });
      setApprovals(approvalHistory.current.get(warm.sessionId) ?? []);
      setRoutines([]);
      setBlocked(warm.blocked);
      setAttachmentUncertain(warm.attachmentUncertain);
      setChatBound(false);
      const saved = scrollPositions.current.get(draftKey(target));
      setFollowing(saved?.follow ?? true);
      restoreCachedScroll.current = true;
      focusOnReady.current = matchMedia('(pointer: fine)').matches;
    }
    try {
      const openRevision = session.current?.recoveryVersion ?? -1;
      openingChat.current = { generation, events: [] };
      const previous = selected.current;
      const retaining =
        !!warm || (restore && previous?.kind === 'bot' && previous.bot.profile === bot.profile);
      const domain = new ConversationDomain(client);
      const retained = retaining ? retainedMessages.current : [];
      const reuseBinding =
        warm &&
        client.supportsConnectionRecovery &&
        warm.binding.connection === client &&
        warm.binding.epoch === session.current?.bindingEpoch;
      const data = await (reuseBinding
        ? domain.snapshot(warm.sessionId, retained).catch((error) => {
            if (safeError(error).code !== 'CONVERSATION_CHANGED') throw error;
            return domain.open(bot.profile, retained);
          })
        : domain.open(bot.profile, retained));
      if (generation !== selectGeneration.current || current.current !== client)
        return 'superseded';
      setHistoryPage((old) =>
        data.history.page
          ? {
              sessionId: data.sessionId,
              older:
                retaining && previous?.kind === 'bot' && old?.sessionId === previous.sessionId
                  ? old.older
                  : data.history.page.older,
            }
          : undefined,
      );
      setOlderError('');
      const target: Selection = { kind: 'bot', bot, sessionId: data.sessionId };
      if (!restore || !selected.current) setDraft(drafts.current.get(draftKey(target)) ?? '');
      if (!restore && !warm) {
        displayedRead.current = undefined;
        sendProjection.current = new SendProjection();
        setApprovals([]);
        setRoutines([]);
        setFollowing(true);
      }
      setRemovedDraft('');
      setStopping(false);
      sessionProfiles.current.set(target.sessionId, bot.profile);
      setAgentStates((old) => ({
        ...old,
        [bot.profile]: data.running === true ? 'working' : 'ready',
      }));
      selected.current = target;
      selectionConnection.current = client;
      selectionEpoch.current = session.current?.bindingEpoch ?? -1;
      setSelection(target);
      const id = workspace?.bots.find((entry) => entry.profile === bot.profile)?.id;
      if (workspace && id) rememberConversation(workspace.id, { kind: 'bot', id });
      if (!warm) setBlocked(false);
      setChatBound(true);
      observedHistory(target, data.history, !retaining);
      const restored = sendProjection.current.restore(data);
      streamHandoff.current.restore(data.streamPosition, data.running);
      setMessages(restored.messages);
      setRunning(data.running);
      setStream(restored.stream);
      const buffered =
        openingChat.current?.generation === generation ? openingChat.current.events : [];
      openingChat.current = undefined;
      for (const event of buffered) await receive(client, event);
      setActivity(workProgress.current.bind(target.sessionId, data.running === true));
      const saved = scrollPositions.current.get(draftKey(target));
      if (saved && !saved.follow) {
        setFollowing(false);
        requestAnimationFrame(() => {
          if (transcriptPane.current) transcriptPane.current.scrollTop = saved.top;
        });
      }
      setAttachmentUncertain(false);
      const [receipt] = await Promise.all([
        client.supportsAttachments
          ? client.invoke('files.reconcile', { session_id: target.sessionId })
          : undefined,
        refreshApprovals(client, target),
      ]);
      if (current.current !== client || selected.current !== target) return 'superseded';
      if (receipt && object(receipt).state === 'uncertain') {
        setAttachmentUncertain(true);
        setBlocked(true);
        setError(
          'An earlier file send has not been confirmed. Check its outcome before sending again.',
        );
      } else setBlocked(false);
      if (data.history.page) {
        // The native binding is installed before its snapshot. Buffered events
        // have native stream positions, so a second history transfer is redundant.
        conversationFeed.current?.cover(target, openRevision);
      } else {
        // Older plugin releases did not make that bounded-open guarantee.
        openingChat.current = { generation, events: [] };
        const snapshotRevision = session.current?.recoveryVersion ?? -1;
        const snapshot = await (client.supportsConnectionRecovery
          ? new ConversationDomain(client).snapshot(target.sessionId, retainedMessages.current)
          : new ConversationDomain(client).open(bot.profile));
        if (current.current !== client || selected.current !== target) return 'superseded';
        const final = sendProjection.current.restore(snapshot);
        streamHandoff.current.restore(snapshot.streamPosition, snapshot.running);
        observedHistory(target, snapshot.history);
        setMessages(final.messages);
        setRunning(snapshot.running);
        setStream(final.stream);
        const remaining = openingChat.current.events;
        openingChat.current = undefined;
        for (const event of remaining) await receive(client, event);
        conversationFeed.current?.cover(target, snapshotRevision);
      }
      return current.current === client && selected.current === target ? 'opened' : 'superseded';
    } catch (error) {
      if (generation === selectGeneration.current && current.current === client) {
        if (warm) setChatBound(false);
        const failure = safeError(error);
        if (!restore && failure.code === 'BOT_CHAT_MISSING') {
          setUnavailableChat(bot.name);
          return 'unavailable';
        }
        if (
          restore &&
          ownerRef.current &&
          [
            'DISCONNECTED',
            'LEASE_GONE',
            'NATIVE_UNAVAILABLE',
            'CONVERSATION_CHANGED',
            'RPC_FAILED',
            'REQUEST_FAILED',
            'REQUEST_TIMEOUT',
            'UNAUTHORIZED',
          ].includes(failure.code)
        ) {
          session.current?.retry(2000);
          return 'recovering';
        }
        fail(error);
        return 'unavailable';
      }
      return 'superseded';
    } finally {
      if (openingChat.current?.generation === generation) openingChat.current = undefined;
      if (generation === selectGeneration.current) {
        focusOnReady.current = !warm && matchMedia('(pointer: fine)').matches;
        setBusy(false);
        setOpeningBot(undefined);
      }
    }
  }

  function openFromNavigation(bot: Bot, detail?: { tab: 'files' | 'routines'; id: string }) {
    if (!bot.canonical) {
      void open(bot);
      return;
    }
    navigate(() => {
      setOrgOpen(false);
      setArea('chat');
      setSettings(false);
      const showDetail = () => {
        if (!detail || selected.current?.kind !== 'bot') return;
        if (selected.current.bot.profile !== bot.profile) return;
        setDetailsTarget(detail);
        toggleDetails(true);
      };
      // The chat that is already open and live is shown, not opened again: on a phone,
      // home keeps the open chat bound underneath, and tapping it only pushes it back.
      if (
        chatBound &&
        // A pending open of another chat must still be superseded by a real open.
        !openingChat.current &&
        selected.current?.kind === 'bot' &&
        selected.current.bot.profile === bot.profile
      ) {
        setPickingAgents(false);
        setNav(false);
        showDetail();
        return;
      }
      void open(bot).then((result) => {
        if (result === 'opened') showDetail();
      });
    });
  }

  function openSearchRoom(room: Row) {
    navigate(() => {
      setOrgOpen(false);
      setSettings(false);
      openRoom(room);
    });
  }
  function openRoom(room: Row, { restore = false }: { restore?: boolean } = {}) {
    rememberScroll();
    if (!restore) rememberConversationView();
    if (!restore) {
      setOrgOpen(false);
      setPickingAgents(false);
    }
    selectGeneration.current++;
    setOpeningBot(undefined);
    const target: Selection = { kind: 'room', room };
    if (!restore || !selected.current) setDraft(drafts.current.get(draftKey(target)) ?? '');
    selected.current = target;
    selectionConnection.current = client;
    setSelection(target);
    if (workspace) rememberConversation(workspace.id, { kind: 'room', id: text(room.room_id) });
    if (restore) setBlocked(false);
    if (!restore) {
      roomReactions.current = new RoomReactionProjection();
      setFollowing(true);
      displayedRead.current = undefined;
      sendProjection.current = new SendProjection();
      setMessages([]);
      setStream('');
      setApprovals([]);
      setRoutines([]);
    }
    setRunning(false);
    setBusy(false);
    setActivity('');
    setAttachmentUncertain(false);
    setError('');
    if (!restore) setNav(false);
  }
  useEffect(() => {
    if (!client || selection?.kind !== 'room') return;
    let disposed = false;
    let cursor = 0;
    const events = new Map<number, Row>();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        let more = true;
        let pages = 0;
        while (more && pages++ < 100 && !disposed) {
          const data = object(
            await client!.invoke('room.log', {
              room_id: text(selection!.kind === 'room' ? selection!.room.room_id : ''),
              since_seq: cursor,
            }),
          );
          if (disposed) return;
          for (const row of rows(data.events ?? [])) {
            if (typeof row.seq !== 'number') throw new Error('Invalid room sequence');
            events.set(row.seq, row);
          }
          if (client!.supportsRoomReactions)
            roomReactions.current.accept(decodeRoomReactions(data));
          if (typeof data.cursor !== 'number' || data.cursor < cursor)
            throw new Error('Invalid cursor');
          if (data.has_more === true && data.cursor === cursor) throw new Error('Room log stalled');
          cursor = data.cursor;
          more = data.has_more === true;
        }
        // Bound browser memory while continuing from the native monotonic cursor.
        while (events.size > 1000) events.delete(events.keys().next().value!);
        const state = object(
          await client!.invoke('room.state', {
            room_id: text(selection!.kind === 'room' ? selection!.room.room_id : ''),
          }),
        );
        if (disposed) return;
        const driver = object(state.driver_status ?? {});
        const actions = rows(driver.pending_actions ?? []);
        observeApprovals(
          'room:' + text(selection?.kind === 'room' ? selection.room.room_id : ''),
          decodeApprovals(
            actions.filter((action) => action.kind === 'approval'),
            {
              kind: 'room',
              roomId: text(selection?.kind === 'room' ? selection.room.room_id : ''),
            },
          ),
        );
        const groupLabel = 'Group chat';
        setActivity(
          driver.blocked === true
            ? `${groupLabel} needs attention`
            : driver.working === true
              ? `${groupLabel} members are working`
              : '',
        );
        setMessages(
          sendProjection.current.project(
            roomReactions.current.project(roomMessages([...events.values()])),
          ),
        );
        setStarting(false);
        const room = roomsRef.current.find(
          (r) => r.room_id === (selection?.kind === 'room' ? selection.room.room_id : ''),
        );
        if (
          room &&
          typeof room.read_key === 'string' &&
          typeof room.cursor === 'number' &&
          cursor >= room.cursor
        )
          displayedRead.current = { key: room.read_key, cursor: room.cursor };
        setRunning(driver.working === true);
        if (driver.working !== true) setStopping(false);
      } catch (error) {
        if (!disposed) {
          fail(error);
          if (
            ![
              'DISCONNECTED',
              'LEASE_GONE',
              'CONVERSATION_CHANGED',
              'RPC_FAILED',
              'REQUEST_FAILED',
              'REQUEST_TIMEOUT',
              'UNAUTHORIZED',
            ].includes(safeError(error).code)
          )
            setStarting(false);
        }
      }
      if (!disposed)
        timer = setTimeout(() => {
          void poll();
        }, 2000);
    }
    void poll();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [client, selection]);

  async function send(commandOverride?: string) {
    const draft = inputDraft.current.get();
    if (
      !client ||
      !selection ||
      (!draft.trim() && !uploads.files.length) ||
      !uploads.ready ||
      busy ||
      sendFlight.current ||
      actionBlocked
    )
      return;
    mutationEpoch.current++;
    const connection = client;
    const target = selection;
    const generation = selectGeneration.current;
    const edit = draftEdits.current;
    const draftSubmission = drafts.current.submission(draftKey(target));
    function confirmSubmittedDraft() {
      const unchanged = draftSubmission.confirm();
      const active = selected.current;
      if (
        unchanged &&
        active &&
        draftKey(active) === draftKey(target) &&
        inputDraft.current.get() === draft
      )
        setDraft('');
    }
    const owns = () =>
      current.current === connection &&
      selected.current === target &&
      generation === selectGeneration.current;
    if (target.kind === 'bot' && (commandOverride ?? draft).startsWith('/')) {
      if (uploads.files.length) {
        setError('Send files separately from commands.');
        return;
      }
      if (/^\/models?$/i.test((commandOverride ?? draft).trim())) {
        confirmSubmittedDraft();
        setModelPicker(target.sessionId);
        return;
      }
      setBusy(true);
      const commandFlight = Symbol('command');
      sendFlight.current = commandFlight;
      setError('');
      const command = commandOverride ?? draft;
      try {
        const output = await new ConversationDomain(client).command(target.sessionId, command);
        confirmSubmittedDraft();
        if (owns()) {
          addCommandReceipt(commandReceipt(target.sessionId, command, output));
          setFollowing(true);
        }
      } catch (cause) {
        if (owns()) fail(cause);
      } finally {
        if (sendFlight.current === commandFlight) sendFlight.current = null;
        if (owns()) setBusy(false);
      }
      return;
    }
    const flight = Symbol('send');
    const startedAt = runEpoch.current;
    const projection = sendProjection.current;
    sendFlight.current = flight;
    setBusy(true);
    setError('');
    const quote = replyQuote;
    const message = withReplyQuote(draft, quote);
    const fileIds = uploads.files.flatMap((f) => (f.id ? [f.id] : []));
    setFollowing(true);
    const pendingId = `pending-${crypto.randomUUID()}`;
    const roomEventId = crypto.randomUUID();
    const pendingMessage: Message & { id: string; renderKey: string } = {
      id: pendingId,
      renderKey: pendingId,
      timestamp: new Date().toISOString(),
      role: 'user',
      text: message,
      ...(fileIds.length
        ? {
            files: uploads.files
              .filter((f) => f.id)
              .map((f) => ({ id: f.id!, name: f.name, size: f.size })),
          }
        : {}),
    };
    setMessages(
      projection.begin(
        pendingMessage,
        messages,
        running && target.kind === 'bot' ? liveText.get() : undefined,
      ),
    );
    setDraft('');
    if (quote) setReply(undefined);
    if (target.kind === 'bot') {
      setRunning(true);
      setActivity(workProgress.current.begin());
    }
    try {
      if (selection.kind === 'bot') {
        const [firstFile, ...restFiles] = fileIds;
        const result = await new ConversationDomain(client).send({
          sessionId: selection.sessionId,
          text: message,
          ...(firstFile
            ? { attachments: { ids: [firstFile, ...restFiles], requestId: crypto.randomUUID() } }
            : {}),
        });
        if (!result.accepted) throw new Error('Send outcome uncertain');
        if (owns())
          setMessages(
            projection.acknowledge(
              result.userRowId,
              pendingId,
              result.disposition === 'queued',
              result.userMessageUid,
            ),
          );
      } else {
        const receipt = await new ConversationDomain(client).sendRoom({
          roomId: text(selection.room.room_id),
          eventId: roomEventId,
          text: message,
        });
        if (owns()) setMessages(projection.acknowledge(receipt, pendingId));
      }
      confirmSubmittedDraft();
      if (owns()) {
        uploads.sent(draftKey(target), fileIds);
        if (fileIds.length) setFilesVersion((v) => v + 1);
      }
    } catch (cause) {
      const unsent = safeError(cause).delivery === 'not-dispatched';
      const reconciled = projection.discardPreview(pendingId);
      if (current.current === connection && sendProjection.current === projection)
        setMessages(reconciled);
      if (owns()) {
        if (!unsent) setBlocked(true);
        if (target.kind === 'bot' && !running && runEpoch.current === startedAt) {
          setRunning(false);
          workProgress.current.reply();
          setActivity('');
        }
        if (edit === draftEdits.current) {
          setDraft(draft);
          drafts.current.set(draftKey(target), draft);
          // Bring the quote back unless the owner already picked a newer one.
          if (quote) setReply((current) => current ?? { key: draftKey(target), quote });
        }
      }
      if (owns() && fileIds.length && !unsent) {
        attachmentDraft.current = { conversation: draftKey(target), edit };
        setAttachmentUncertain(true);
      }
      if (owns())
        setError(
          unsent
            ? 'Your message wasn’t sent. Try again.'
            : 'Your message may not have been sent. Reopen this chat to check.',
        );
    } finally {
      if (sendFlight.current === flight) sendFlight.current = null;
      if (generation === selectGeneration.current && current.current === connection) {
        focusOnReady.current = true;
        setBusy(false);
      }
    }
  }
  async function stop() {
    if (!client || !selection) return;
    const connection = client,
      target = selection;
    if (stopping) return;
    setStopping(true);
    try {
      await new ConversationDomain(client).stop(
        selection.kind === 'bot'
          ? { kind: 'chat', sessionId: selection.sessionId }
          : { kind: 'room', roomId: text(selection.room.room_id) },
      );
      if (current.current === connection && selected.current === target)
        setActivity('Stop requested');
    } catch (error) {
      if (current.current === connection && selected.current === target) {
        setStopping(false);
        fail(error);
      }
    }
  }
  function settleApproval(
    approval: ConversationApproval,
    state: NativeApprovalReview['state'],
    decision?: ApprovalChoice,
  ) {
    const scope =
      approval.target.kind === 'chat'
        ? approval.target.sessionId
        : 'room:' + approval.target.roomId;
    const rows = (approvalHistory.current.get(scope) ?? []).map((row) =>
      approvalKey(row.target) === approvalKey(approval.target)
        ? { ...row, state, ...(decision ? { decision } : {}) }
        : row,
    );
    approvalHistory.current.set(scope, rows);
    setApprovals(rows);
    if (!rows.some((entry) => entry.state === 'pending' || entry.state === 'uncertain')) {
      const profile = sessionProfiles.current.get(scope);
      if (profile)
        setAgentStates((previous) =>
          previous[profile] === 'attention' ? { ...previous, [profile]: 'ready' } : previous,
        );
    }
  }
  async function approve(approval: NativeApprovalReview, choice: ApprovalChoice) {
    if (!client || !selection || blocked || approval.state !== 'pending') return;
    const requestKey = approvalKey(approval.target);
    if (approvalFlights.current.has(requestKey)) return;
    approvalFlights.current.add(requestKey);
    approvalRead.current++;
    setApprovalSubmitting((old) => ({ ...old, [requestKey]: true }));
    const connection = client,
      target = selection;
    try {
      const receipt = await new ConversationDomain(client).decide(approval.target, choice);
      if (current.current === connection && selected.current === target)
        settleApproval(
          approval,
          receipt === 'expired' ? 'inactive' : choice === 'deny' ? 'denied' : 'approved',
          choice,
        );
    } catch {
      if (current.current === connection && selected.current === target) {
        settleApproval(approval, 'uncertain');
        await refreshApprovals(connection, target).catch(() => undefined);
      }
    } finally {
      approvalFlights.current.delete(requestKey);
      setApprovalSubmitting((old) => {
        const next = { ...old };
        delete next[requestKey];
        return next;
      });
    }
  }

  async function pinPebble(bot: WorkspaceBot, pinned: boolean) {
    if (!client || pendingPinIds.current.has(bot.id)) return;
    pendingPinIds.current.add(bot.id);
    setPinIntents((old) => ({ ...old, [bot.id]: pinned }));
    const connection = client;
    const task = mutationQueue.current.then(async () => {
      try {
        await connection.invoke('agent.pin', {
          profile: bot.profile,
          id: bot.id,
          pinned,
          expected_revision: workspaceRef.current!.revision,
        });
        await loadRoster(connection, true);
      } catch (e) {
        if (current.current === connection) {
          fail(e);
          await loadRoster(connection, true).catch(() => undefined);
        }
      } finally {
        pendingPinIds.current.delete(bot.id);
        setPinIntents((old) => {
          const next = { ...old };
          delete next[bot.id];
          return next;
        });
      }
    });
    mutationQueue.current = task.catch(() => undefined);
    await task;
  }
  async function presentationAction(operation: string, params: Row) {
    if (!client) return;
    try {
      await client.invoke(operation, params);
      await loadRoster(client, true);
    } catch (e) {
      fail(e);
    }
  }
  async function visibility(bot: WorkspaceBot, hidden: boolean) {
    await presentationAction('agent.hide', {
      profile: bot.profile,
      id: bot.id,
      expected_revision: workspace!.revision,
      hidden,
    });
  }
  async function deleteGroup() {
    if (!client?.supportsRoomDisband || !groupToDelete || deletingGroup) return;
    setDeletingGroup(true);
    setGroupDeleteError('');
    try {
      await new ConversationDomain(client).disbandGroup(groupToDelete.id);
      if (current.current !== client) return;
      setGroupToDelete(undefined);
      const active = selected.current;
      if (active?.kind === 'room' && active.room.room_id === groupToDelete.id)
        clearRemovedConversation('');
      setRooms((current) => current.filter((room) => room.room_id !== groupToDelete.id));
      void loadRoster(client, true).catch(() => undefined);
    } catch {
      if (current.current === client) {
        setGroupDeleteError(
          'Hermes couldn’t confirm the deletion. Refresh the list before trying again.',
        );
        void loadRoster(client, true).catch(() => undefined);
      }
    } finally {
      setDeletingGroup(false);
    }
  }
  async function proposeDelete(bot: WorkspaceBot) {
    if (!client || !workspace) return;
    try {
      const result = object(
        await client.invoke('agent.propose', {
          action: 'agent.delete',
          spec: { profile: bot.profile, id: bot.id, expected_revision: workspace.revision },
        }),
      );
      if (typeof result.request_id === 'string')
        setReview((await new RequestDomain(client).get(result.request_id)) ?? undefined);
      management.refresh();
    } catch (e) {
      fail(e);
    }
  }
  async function decideReview(
    approve: boolean,
    confirmation?: string,
    context?: import('@hermes-client/protocol').ManagementReview,
  ) {
    if (!client || !review || typeof review.id !== 'string') return;
    setReviewBusy(true);
    try {
      const domain = new RequestDomain(client),
        request = await domain.get(review.id);
      if (!request) return;
      await management.decide(request, approve, confirmation, context);
      setReview((await domain.get(request.id)) ?? review);
      await loadRoster(client, true);
    } catch (e) {
      fail(e);
    } finally {
      setReviewBusy(false);
    }
  }
  async function toggleRoutine(r: Row) {
    if (!client || selection?.kind !== 'bot' || routinePending) return;
    const target = selection,
      id = text(r.job_id) || text(r.id);
    setRoutinePending(id);
    try {
      await client.invoke('routines.set_enabled', {
        profile: target.bot.profile,
        job_id: id,
        enabled: r.enabled === false || r.paused === true || r.state === 'paused',
      });
      const data = object(await client.invoke('routines.list', { profile: target.bot.profile }));
      if (selected.current === target) setRoutines(rows(data.jobs ?? []));
    } catch (e) {
      fail(e);
    } finally {
      setRoutinePending('');
    }
  }
  const capabilities = conversationCapabilities(client, selection?.kind ?? 'none');
  const openOrgChart = () =>
    navigate(() => {
      setOrgOpen(true);
      setSettings(false);
      leaveHomeForPage();
      setPickingAgents(false);
    });
  const detailsContent = client && (details || inspectedConversation === inspectorKey) && (
    <Inspector
      active={details && !documentReader.state}
      presence={selection?.kind === 'bot' ? avatarPresence[selection.bot.profile] : undefined}
      bot={selection?.kind === 'bot' ? selection.bot : undefined}
      room={selection?.kind === 'room' ? selection.room : undefined}
      workspace={workspace}
      client={client}
      routines={routines}
      target={detailsTarget}
      sessionId={fileSession}
      filesVersion={filesVersion}
      pending={routinePending}
      onToggle={(r) => void toggleRoutine(r)}
      onClose={() => toggleDetails(false)}
      onOrgChart={() => {
        toggleDetails(false);
        openOrgChart();
      }}
      onReload={
        selection?.kind === 'bot'
          ? () => {
              toggleDetails(false);
              void refreshHistory(client, selection).catch(fail);
            }
          : undefined
      }
      onEdit={(tab) => {
        setAgentSettingsTab(tab);
        setEditProfile(selection?.kind === 'bot' ? selection.bot.profile : undefined);
        setSettingsTab('agents');
        setSettings(true);
      }}
    />
  );

  const title =
    selection?.kind === 'bot'
      ? (bots.find((b) => b.id === selection.bot.id && b.profile === selection.bot.profile)?.name ??
        selection.bot.name)
      : selection?.kind === 'room'
        ? text(
            rooms.find((room) => room.room_id === selection.room.room_id)?.name ??
              selection.room.name,
          )
        : 'Chats';
  const headerBot = openingBot ?? (selection?.kind === 'bot' ? selection.bot : undefined);
  const headerTitle = openingBot?.name ?? title;
  const headerProfile = workspace?.bots.find((bot) => bot.profile === headerBot?.profile);
  usePageTitle(
    settings || pickingAgents || workDialog
      ? undefined
      : !client
        ? owner
          ? ''
          : 'Connect Hermes'
        : workspace && !workspace.initialized
          ? 'Set up Main Pebble'
          : orgOpen
            ? 'Org chart'
            : area === 'tasks'
              ? workBoard === '$plans'
                ? 'Plans'
                : (work.catalog?.boards.find((board) => board.slug === workBoard)?.name ?? 'Tasks')
              : headerTitle,
  );

  if (!client)
    return owner ? (
      <StartupScreen error={error} onRetry={retryConnection} />
    ) : (
      <FirstRun onConnect={connect} />
    );

  if (client.supportsWorkspace && workspace && !workspace.initialized)
    return (
      <main className="onboarding-shell">
        <header>
          {owner && (
            <Button
              variant="secondary"
              onClick={() => {
                disconnect();
                void owner.logout();
              }}
            >
              Sign out
            </Button>
          )}
        </header>
        <WorkspaceSetup
          client={client}
          onComplete={(state, profile, welcome) => {
            setWorkspace(state);
            setProactiveOpen(true);
            restoreProfile.current = profile;
            welcomeProfile.current = welcome ? profile : '';
            autoOpened.current = false;
            void loadRoster(client).catch(fail);
          }}
        />
      </main>
    );

  if (starting && client.supportsWorkspace)
    return <StartupScreen error={error} onRetry={owner ? retryConnection : disconnect} />;

  // Tasks need the full sidebar; the avatar rail lists chats only.
  const railFolded = sidebarFold.folded && area === 'chat';
  const rail = (
    <Rail
      fold={phone ? undefined : { ...sidebarFold, folded: railFolded }}
      appTitle={interfaceSettings.appTitle}
      phone={phone}
      active={!phone || nav}
      area={area}
      catalog={work.catalog}
      selectedBoard={workBoard}
      onArea={(area) =>
        tasksEnabled &&
        navigate(() => {
          setArea(area);
          setOrgOpen(false);
          setSettings(false);
        })
      }
      onBoard={(board) =>
        tasksEnabled &&
        navigate(() => {
          setWorkBoard(board);
          setArea('tasks');
          setOrgOpen(false);
          setSettings(false);
          setNav(false);
        })
      }
      onNewProject={() =>
        tasksEnabled &&
        navigate(() => {
          setWorkDialog({ kind: 'new-project' });
        })
      }
      onNewTask={() =>
        tasksEnabled &&
        navigate(() => {
          setWorkDialog({
            kind: 'new-task',
            board: workBoard === '$plans' ? 'default' : workBoard,
          });
        })
      }
      bots={bots}
      rooms={rooms}
      workspace={
        workspace
          ? {
              ...workspace,
              bots: workspace.bots.map((b) =>
                Object.hasOwn(pinIntents, b.id)
                  ? { ...b, pinned: pinIntents[b.id]!, pin_configured: true }
                  : b,
              ),
            }
          : undefined
      }
      client={client}
      pendingPins={Object.fromEntries(Object.keys(pinIntents).map((id) => [id, true]))}
      organization={organization}
      onOrganization={changeOrganization}
      onSearch={() => setSearchOpen(true)}
      onClose={nav ? closeNav : undefined}
      onEdit={(profile) =>
        navigate(() => {
          setAgentSettingsTab('identity');
          setEditProfile(profile);
          setSettingsTab('agents');
          setSettings(true);
          setPickingAgents(false);
        })
      }
      selected={
        selection?.kind === 'bot'
          ? selection.bot.profile
          : selection?.kind === 'room'
            ? text(selection.room.room_id)
            : undefined
      }
      presence={avatarPresence}
      online={connectionAvailable}
      pinOrder={pinOrder}
      onOpen={openFromNavigation}
      onRoom={(room) =>
        navigate(() => {
          setOrgOpen(false);
          setArea('chat');
          setSettings(false);
          openRoom(room);
          void loadRoster(client, true).catch(fail);
        })
      }
      onAdd={() => navigate(() => addPebble())}
      onOrgChart={openOrgChart}
      onSettings={() =>
        navigate(() => {
          setOrgOpen(false);
          setSettingsTab('general');
          setSettings(true);
          setPickingAgents(false);
          leaveHomeForPage();
        })
      }
      onPin={(bot, pinned) => void pinPebble(bot, pinned)}
      onVisibility={(bot, hidden) => void visibility(bot, hidden)}
      onDelete={(bot) => void proposeDelete(bot)}
      onDeleteGroup={(group) => {
        setGroupDeleteError('');
        setGroupToDelete(group);
      }}
      onOrder={(ids) =>
        presentationAction('presentation.order', {
          ids,
          expected_revision: preferencesRevision.current,
        })
      }
      owner={!!owner}
      onLogout={() => {
        disconnect();
        if (owner) void owner.logout();
      }}
    />
  );
  const settingsContent = workspace ? (
    <Suspense fallback={<LoadingBar active label="Loading Settings" />}>
      <WorkspaceSettings
        interfaceSettings={interfaceSettings}
        onInterfaceSettings={acceptInterfaceSettings}
        onProactive={
          work.catalog?.capabilities.proactive ? () => setProactiveOpen(true) : undefined
        }
        onNavigate={navigate}
        key={`${settingsTab}:${editProfile ?? ''}`}
        onDirtyChange={onDirtyChange}
        closeOnSave={orgOpen}
        initialTab={settingsTab}
        initialAgentTab={agentSettingsTab}
        callActive={voiceActive}
        voiceRequest={agentSettingsTab === 'voice' ? voiceSettingsRequest : undefined}
        onVoiceReady={(profile) => {
          if (awaitingInput) return;
          if (selected.current?.kind !== 'bot' || selected.current.bot.profile !== profile) return;
          setSettings(false);
          requestAnimationFrame(() => voicePanel.current?.open());
        }}
        initialProfile={
          settingsTab === 'agents'
            ? editProfile
            : selection?.kind === 'bot'
              ? selection.bot.profile
              : undefined
        }
        client={client}
        owner={!!owner}
        state={workspace}
        onChange={(state) => {
          if (
            workspaceRef.current?.id === state.id &&
            state.revision < workspaceRef.current.revision
          )
            return;
          if (workspaceRef.current?.features?.tasks !== state.features?.tasks) work.reload();
          workspaceRef.current = state;
          setWorkspace(state);
          if (state.features?.tasks === false) {
            setArea('chat');
          }
          void loadRoster(client, true).catch(fail);
        }}
        onClose={() => {
          const close = () => setSettings(false);
          // Edit pebble is a dialog, so it closes where it floats.
          if (settingsTab === 'agents') close();
          else closePage(close);
        }}
      />
    </Suspense>
  ) : null;
  const nativeCards: TranscriptCard[] = approvals.map((approval) => ({
    id: 'native-approval:' + approvalKey(approval.target),
    needsInput: approval.state === 'pending',
    content: (
      <Confirmation
        title="Approval needed"
        description={approval.description}
        compact
        value={
          approvalSubmitting[approvalKey(approval.target)]
            ? { kind: 'submitting', message: 'Sending decision' }
            : approval.state === 'pending'
              ? {
                  kind: 'pending',
                  choices: approval.choices,
                  disabled: blocked,
                  onDecision: (choice) => void approve(approval, choice),
                }
              : {
                  kind: approval.state === 'inactive' ? 'expired' : approval.state,
                  message:
                    approval.state === 'approved'
                      ? approval.decision === 'session'
                        ? 'Allowed for this session'
                        : approval.decision === 'always'
                          ? 'Always allowed for this action'
                          : 'Tool action approved'
                      : approval.state === 'denied'
                        ? 'Tool action denied'
                        : approval.state === 'inactive'
                          ? 'Approval no longer pending in Hermes. Ask the pebble for a new request if needed.'
                          : 'Decision unconfirmed. Check with the pebble before requesting it again.',
                }
        }
      />
    ),
  }));
  const attentionItems = [...requestCards, ...questionCards, ...nativeCards, ...secretCards].filter(
    (card) => card.needsInput,
  );
  const inputMinimized = attentionDocks.isMinimized(attentionKey, attentionItems);
  const awaitingInput = attentionItems.length > 0 && !inputMinimized;
  const actionBlocked =
    blocked || !connectionAvailable || (selection?.kind === 'bot' && !chatBound) || awaitingInput;
  /** Replaces the dictated words at the end of the box, keeping anything typed before them. */
  function showDictated(words: string) {
    const current = inputDraft.current.get();
    const typed =
      dictated.current && current.endsWith(dictated.current)
        ? current.slice(0, current.length - dictated.current.length)
        : current;
    const spacer = typed && words && !/\s$/.test(typed) ? ' ' : '';
    const shown = words ? spacer + words : '';
    dictated.current = shown;
    setDraft(typed + shown);
    if (selected.current) drafts.current.set(draftKey(selected.current), typed + shown);
  }
  // Video calls are turned off; the composer offers dictation instead.
  const dictationBlocked = switching || actionBlocked || voiceActive;
  sendLatest.current = () => void send();
  const dockOpen =
    !orgOpen &&
    area === 'chat' &&
    !!(documentReader.state || details) &&
    (!settings || settingsTab === 'agents');
  const documentPage = dockOpen && !!documentReader.state && !phone && documentReader.expanded;
  return (
    <ConnectionRecovery.Provider value={recovery}>
      <DocumentActions.Provider value={openDocument}>
        <main
          data-live-updates={streamState}
          className={`pc-shell workspace ${settings && settingsTab !== 'agents' ? 'editing' : ''}`}
        >
          {proactiveOpen && workspace && work.catalog?.capabilities.proactive && (
            <ProactiveSetup
              client={client}
              workspaceId={workspace.id}
              onClose={() => setProactiveOpen(false)}
            />
          )}
          <WorkspacePanels
            navigation={rail}
            phone={phone}
            navigationOpen={nav}
            documentExpanded={documentPage}
            folded={railFolded}
            onCloseNavigation={closeNav}
            onOpenNavigation={() => setNav(true)}
            onNavigationShown={homeShown}
            swipeNavigation={
              (nav || area === 'chat') && !settings && !orgOpen && !details && !documentReader.state
            }
          >
            <Chat
              aria-busy={starting || switching}
              state={
                starting
                  ? 'loading'
                  : streamState === 'live'
                    ? switching
                      ? 'loading'
                      : selection
                        ? 'ready'
                        : 'empty'
                    : 'restoring'
              }
              reader={showLatest ? 'manual' : 'follow'}
              className="pc-main conversation overflow-clip"
              aria-label="Conversation"
              aria-hidden={documentPage || undefined}
              inert={
                documentPage ||
                (!!(details || documentReader.state) &&
                  area === 'chat' &&
                  phone &&
                  !settings &&
                  !orgOpen)
              }
            >
              {orgOpen && workspace && (
                <OrgChart
                  client={client}
                  state={workspace}
                  onEdit={(profile) =>
                    navigate(() => {
                      setAgentSettingsTab('identity');
                      setEditProfile(profile);
                      setSettingsTab('agents');
                      setSettings(true);
                    })
                  }
                  onClose={() => closePage(() => setOrgOpen(false))}
                  onNavigate={() => setNav(true)}
                />
              )}
              {(area === 'tasks' || taskEditorOpen) &&
                !orgOpen &&
                !(settings && settingsTab !== 'agents') &&
                workspace && (
                  <div
                    hidden={area !== 'tasks'}
                    inert={area !== 'tasks'}
                    style={{ display: area === 'tasks' ? 'contents' : 'none' }}
                  >
                    {work.catalog ? (
                      workBoard === '$plans' &&
                      (work.catalog.capabilities.plans || taskEditorOpen) ? (
                        <PlansArea
                          client={client}
                          workspace={workspace}
                          connected={connectionAvailable && tasksEnabled}
                          onEditingChange={setTaskEditorOpen}
                          onNavigate={() => setNav(true)}
                          onBoard={setWorkBoard}
                        />
                      ) : (
                        <WorkArea
                          key={work.catalog.workspaceId + '/' + workBoard}
                          client={client}
                          workspace={workspace}
                          catalog={work.catalog}
                          board={workBoard}
                          goal={
                            work.catalog.capabilities.plans || taskEditorOpen ? (
                              <BoardOutcome
                                client={client}
                                workspace={workspace}
                                connected={connectionAvailable && tasksEnabled}
                                onEditingChange={setTaskEditorOpen}
                                board={workBoard}
                              />
                            ) : undefined
                          }
                          refresh={workRevision}
                          connected={connectionAvailable}
                          onReconnect={owner ? retryConnection : disconnect}
                          onNavigate={() => setNav(true)}
                          onTask={(id) => setWorkDialog({ kind: 'task', board: workBoard, id })}
                          onCreate={() => setWorkDialog({ kind: 'new-task', board: workBoard })}
                          onEditProject={() => setWorkDialog({ kind: 'project', board: workBoard })}
                        />
                      )
                    ) : (
                      <section className="pc-work-area" aria-label="Tasks">
                        <WorkHeader title="Tasks" onNavigate={() => setNav(true)} />
                        <LoadingBar
                          active={work.state.kind === 'pending'}
                          label="Loading project boards"
                        />
                        {work.state.kind === 'failed' && (
                          <WorkReadError
                            error={work.state.error}
                            subject="project boards"
                            onRetry={work.reload}
                            onReconnect={owner ? retryConnection : disconnect}
                          />
                        )}
                      </section>
                    )}
                  </div>
                )}
              <div
                style={{
                  display:
                    orgOpen || (area === 'tasks' && !(settings && settingsTab !== 'agents'))
                      ? 'none'
                      : 'contents',
                }}
                inert={orgOpen || (area === 'tasks' && !settings)}
              >
                {settings && settingsTab !== 'agents' && workspace ? (
                  settingsContent
                ) : (
                  <>
                    <div className="pointer-events-none absolute inset-x-0 top-0 z-10">
                      <LoadingBar active={switching} label="Opening conversation" />
                    </div>
                    <div
                      ref={setVoiceBarTarget}
                      className="shrink-0"
                      data-slot="voice-call-position"
                    />
                    {/* The header pill floats over the transcript, below any call bar. */}
                    <div className="pc-chat-stage">
                      <header
                        className="pc-chat-header chat-header outline-none"
                        data-slot="chat-header"
                        tabIndex={-1}
                        data-has-requests={requestCount > 0}
                      >
                        <HeaderBack
                          className="md:hidden"
                          label="Toggle navigation"
                          unread={otherUnread}
                          onClick={() => setNav(true)}
                        />
                        <ConversationIdentity
                          title={headerTitle}
                          description={
                            headerBot
                              ? headerProfile?.role.title ||
                                `@${headerProfile?.handle ?? headerBot.profile}`
                              : undefined
                          }
                          expanded={!switching && details}
                          disabled={!selection || switching}
                          onClick={() => toggleDetails(!details)}
                          media={
                            headerBot ? (
                              <PebbleAvatar
                                bot={headerBot}
                                workspace={workspace}
                                client={client}
                                presence={avatarPresence[headerBot.profile]}
                              />
                            ) : selection?.kind === 'room' ? (
                              <CrewAvatar
                                room={selection.room}
                                workspace={workspace}
                                client={client}
                              />
                            ) : undefined
                          }
                        />
                        <div className="header-actions">
                          {requestCount > 0 && (
                            <IconButton
                              variant="glass"
                              size="icon-float"
                              glyphSize="navigation"
                              className="request-indicator"
                              label={`${requestCount} ${requestCount === 1 ? 'request' : 'requests'} to review`}
                              icon={Inbox}
                              onClick={() => {
                                void Promise.resolve(management.requests)
                                  .then((requests) => {
                                    const request = requests.find(
                                      (request) =>
                                        request.state === 'pending' &&
                                        bots.some((bot) => bot.profile === request.actor),
                                    );
                                    const bot = bots.find((bot) => bot.profile === request?.actor);
                                    if (request && bot) {
                                      setRequestFocus(request.id);
                                      setArea('chat');
                                      void open(bot);
                                    } else {
                                      const main = bots.find(
                                        (bot) => bot.profile === workspace?.orchestrator,
                                      );
                                      const pending = requests.find(
                                        (request) => request.state === 'pending',
                                      );
                                      if (main && pending) {
                                        setRequestFocus(pending.id);
                                        setArea('chat');
                                        void open(main);
                                      }
                                    }
                                  })
                                  .catch(fail);
                              }}
                            />
                          )}
                          {selection?.kind === 'bot' && capabilities.voice && (
                            <IconButton
                              variant="glass"
                              size="icon-float"
                              label="Voice chat"
                              icon={Phone}
                              glyphSize="navigation"
                              disabled={running || busy || actionBlocked}
                              onClick={() => voicePanel.current?.open()}
                            />
                          )}
                        </div>
                      </header>
                      <ChatNotices>
                        {error && (
                          <ChatNotice
                            key="error"
                            tone="error"
                            onDismiss={() => setError('')}
                            actions={
                              (attachmentUncertain || streamState === 'lost') && (
                                <>
                                  {attachmentUncertain && (
                                    <>
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => void checkAttachmentSend()}
                                      >
                                        Check send outcome
                                      </Button>
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => void checkAttachmentSend(true)}
                                      >
                                        Discard pending files
                                      </Button>
                                    </>
                                  )}
                                  {streamState === 'lost' && (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => session.current?.retry()}
                                    >
                                      {owner ? 'Try reconnecting now' : 'Disconnect and reconnect'}
                                    </Button>
                                  )}
                                </>
                              )
                            }
                          >
                            {error}
                          </ChatNotice>
                        )}
                        {selection?.kind === 'bot' && approvalsFailing === selection.sessionId && (
                          <ChatNotice key="approvals" tone="quiet">
                            Can't check approval requests. Retrying.
                          </ChatNotice>
                        )}
                      </ChatNotices>
                      <ChatViewport
                        ref={transcriptPane}
                        style={switching ? { visibility: 'hidden' } : undefined}
                        inert={switching}
                        className={`pc-transcript transcript ${pickingAgents ? 'choosing-agents' : ''}`}
                        role={pickingAgents ? undefined : 'log'}
                        aria-live={pickingAgents ? undefined : 'off'}
                        onWheel={(event) => {
                          if (event.deltaY < 0) earlierIntent.current = true;
                          detailsAnchor.current = undefined;
                          transcriptFollow.current?.readerInput();
                        }}
                        onPointerDown={(event) => {
                          if (event.pointerType === 'mouse' && event.target === event.currentTarget)
                            transcriptFollow.current?.readerInput();
                        }}
                        onTouchStart={() => {
                          detailsAnchor.current = undefined;
                          earlierIntent.current = true;
                        }}
                        onTouchMove={() => transcriptFollow.current?.readerInput()}
                        onKeyDown={(event) => {
                          if (['ArrowUp', 'PageUp', 'Home'].includes(event.key))
                            earlierIntent.current = true;
                          if (
                            ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(
                              event.key,
                            )
                          )
                            transcriptFollow.current?.readerInput();
                        }}
                        onScroll={(event) => {
                          if (pickingAgents || orgOpen) return;
                          const pane = event.currentTarget;
                          if (transcriptFollow.current?.ownsScroll || scrollAnimating.current)
                            return;
                          transcriptFollow.current?.interrupt();
                          setFollowing(pane.scrollHeight - pane.scrollTop - pane.clientHeight < 96);
                          rememberScroll();
                          acknowledgeRead();
                          if (
                            earlierIntent.current &&
                            !followLatest.current &&
                            pane.scrollTop < 120
                          )
                            void loadOlderHistory();
                        }}
                      >
                        {selection?.kind === 'bot' &&
                          historyPage?.sessionId === selection.sessionId &&
                          historyPage.older && (
                            <div
                              data-earlier-history
                              className="flex flex-col items-center gap-1 py-3"
                            >
                              <Button
                                variant="quiet"
                                size="sm"
                                disabled={olderLoading}
                                onClick={() => void loadOlderHistory()}
                              >
                                Earlier messages
                              </Button>
                              <div className="w-32">
                                <LoadingBar
                                  active={olderLoading}
                                  label="Loading earlier messages"
                                />
                              </div>
                              {olderError && (
                                <p role="status" className="text-xs text-muted-foreground">
                                  {olderError}
                                </p>
                              )}
                            </div>
                          )}
                        <LiveTranscript
                          hasEarlier={
                            !!historyPage?.older &&
                            selection?.kind === 'bot' &&
                            historyPage.sessionId === selection.sessionId
                          }
                          mentions={mentions}
                          text={liveText}
                          projection={sendProjection.current}
                          files={sharedFiles}
                          onTextLayout={followLiveText}
                          suppressedTools={agentExchanges.suppressedTools}
                          readCursor={readCursor(selection)}
                          onReply={(quote) => {
                            if (!selection) return;
                            setReply({ key: draftKey(selection), quote });
                            requestAnimationFrame(() => composer.current?.focus());
                          }}
                          cards={[
                            ...agentExchanges.cards,
                            ...(selection?.kind === 'bot' && voiceCalls?.key === draftKey(selection)
                              ? voiceCalls.entries.map((call) => ({
                                  id: `voice-call-${call.id}`,
                                  createdAt: call.endedAt,
                                  content: <VoiceCallEntry call={call} />,
                                }))
                              : []),
                            ...commandCards(
                              commandReceipts,
                              selection?.kind === 'bot' ? selection.sessionId : undefined,
                            ),
                            ...nativeCards.filter((card) => !card.needsInput),
                            ...questionCards.filter((card) => !card.needsInput),
                            ...secretCards.filter((card) => !card.needsInput),
                            ...requestCards.filter((card) => !card.needsInput),
                          ]}
                          footer={
                            <>
                              {selection?.kind === 'bot' &&
                              (capabilities.voice || capabilities.secrets) ? (
                                <VoiceChat
                                  key={selection.sessionId}
                                  ref={voicePanel}
                                  client={client}
                                  sessionId={selection.sessionId}
                                  running={running}
                                  inputBlocked={awaitingInput}
                                  onActiveChange={setVoiceActive}
                                  barTarget={voiceBarTarget}
                                  agentName={selection.bot.name}
                                  avatar={
                                    <PebbleAvatar
                                      bot={selection.bot}
                                      workspace={workspace}
                                      client={client}
                                      presence={avatarPresence[selection.bot.profile]}
                                    />
                                  }
                                  onOpenSettings={(request) =>
                                    navigate(() => {
                                      setVoiceSettingsRequest(request);
                                      setAgentSettingsTab('voice');
                                      setEditProfile(selection.bot.profile);
                                      setSettingsTab('agents');
                                      setSettings(true);
                                    })
                                  }
                                  onCallEnded={(call) => {
                                    if (selected.current === selection)
                                      observeCalls(selection, [call]);
                                  }}
                                />
                              ) : undefined}
                            </>
                          }
                          ownerColor={
                            selection?.kind === 'bot'
                              ? workspace?.bots.find((b) => b.profile === selection.bot.profile)
                                  ?.appearance.color
                              : undefined
                          }
                          client={client}
                          sessionId={selection?.kind === 'bot' ? selection.sessionId : undefined}
                          conversationKey={selection ? draftKey(selection) : ''}
                          onReact={
                            capabilities.reactions && connectionAvailable
                              ? reactToMessage
                              : undefined
                          }
                          messages={messages}
                          onDownloadFile={(file) => {
                            if (selection?.kind !== 'bot') return;
                            void client
                              .downloadFile(selection.sessionId, file.id)
                              .then((blob) => {
                                const url = URL.createObjectURL(blob),
                                  a = document.createElement('a');
                                a.href = url;
                                a.download = file.name;
                                a.click();
                                setTimeout(() => URL.revokeObjectURL(url), 1000);
                              })
                              .catch(fail);
                          }}
                          title={title}
                          crew={selection?.kind === 'room'}
                          running={running}
                          activity={running && stopping ? 'Stopping' : activity}
                          authorName={authorName}
                          authorAvatar={authorAvatar}
                        >
                          {!selection && !switching && (
                            <div className="welcome">
                              <h2>
                                {streamState !== 'live' ? 'Connecting…' : 'Choose a conversation'}
                              </h2>
                              {streamState === 'live' && !bots.length && (
                                <Button variant="secondary" onClick={() => addPebble()}>
                                  Add existing agents
                                </Button>
                              )}
                            </div>
                          )}
                          {selection && !messages.length && !stream && !running && (
                            <span className="empty-chat" aria-hidden="true" />
                          )}
                          {removedDraft && (
                            <section className="recovered-draft">
                              <h3>Unsent draft</h3>
                              <p className="preserve-whitespace">{removedDraft}</p>
                              <Button
                                variant="secondary"
                                onClick={() => void navigator.clipboard.writeText(removedDraft)}
                              >
                                Copy draft
                              </Button>
                              <Button variant="secondary" onClick={() => setRemovedDraft('')}>
                                Dismiss
                              </Button>
                            </section>
                          )}
                        </LiveTranscript>
                        {agentExchanges.viewer}
                      </ChatViewport>
                    </div>
                    {!pickingAgents && !switching && (
                      <div className="relative shrink-0">
                        {showLatest && (
                          <Button
                            variant="secondary"
                            className="jump-latest"
                            onClick={jumpToLatest}
                          >
                            ↓ Latest messages
                          </Button>
                        )}
                        <RequestDiscoveryStatus management={management} />
                        {attentionItems.length > 0 && (
                          <div
                            className="pc-composer-wrap composer-wrap"
                            style={inputMinimized ? { paddingBottom: 0 } : undefined}
                          >
                            <ConversationAttention
                              key={selection ? draftKey(selection) : ''}
                              navigation={attentionNavigation}
                              items={attentionItems}
                              focusId={requestFocus}
                              minimized={inputMinimized}
                              onMinimize={() =>
                                attentionDocks.minimize(attentionKey, attentionItems)
                              }
                              onExpand={() => attentionDocks.expand(attentionKey)}
                            />
                          </div>
                        )}
                        <div
                          hidden={awaitingInput}
                          inert={awaitingInput}
                          style={awaitingInput ? { display: 'none' } : undefined}
                          className="pc-composer-wrap composer-wrap"
                          onDragOver={(e) => {
                            if (selection?.kind === 'bot' && client.supportsAttachments)
                              e.preventDefault();
                          }}
                          onDrop={(e) => {
                            if (
                              !actionBlocked &&
                              selection?.kind === 'bot' &&
                              client.supportsAttachments
                            ) {
                              e.preventDefault();
                              uploads.add([...e.dataTransfer.files]);
                            }
                          }}
                        >
                          {uploads.error && (
                            <p className="upload-error" role="alert">
                              {uploads.error}
                            </p>
                          )}
                          {!!uploads.files.length && (
                            <ul className="attachment-chips pc-composer-width">
                              {uploads.files.map((file) => (
                                <Attachment
                                  asChild
                                  key={file.key}
                                  size="sm"
                                  className="flex-nowrap"
                                  state={file.status === 'ready' ? 'done' : file.status}
                                >
                                  <li data-status={file.status}>
                                    <AttachmentMedia>
                                      <Icon name="file" />
                                    </AttachmentMedia>
                                    <AttachmentContent>
                                      <AttachmentTitle>{file.name}</AttachmentTitle>
                                      <AttachmentDescription>
                                        {file.status === 'error' ? file.error : fileSize(file.size)}
                                      </AttachmentDescription>
                                    </AttachmentContent>
                                    {file.status === 'uploading' && (
                                      <span className="sr-only" role="status">
                                        Uploading {file.name}
                                      </span>
                                    )}
                                    <AttachmentActions>
                                      {file.status === 'error' && (
                                        <AttachmentAction
                                          variant="quiet"
                                          aria-label={`Retry ${file.name}`}
                                          onClick={() => uploads.retry(file)}
                                        >
                                          <Icon name="refresh" />
                                        </AttachmentAction>
                                      )}
                                      <AttachmentAction
                                        variant="quiet"
                                        aria-label={`Remove ${file.name}`}
                                        disabled={busy}
                                        onClick={() => uploads.remove(file)}
                                      >
                                        <Icon name="close" />
                                      </AttachmentAction>
                                    </AttachmentActions>
                                  </li>
                                </Attachment>
                              ))}
                            </ul>
                          )}

                          <ConversationInput
                            draft={inputDraft.current}
                            field={composer}
                            client={client}
                            conversation={selection ? draftKey(selection) : ''}
                            active={
                              !pickingAgents && !starting && (!settings || settingsTab === 'agents')
                            }
                            target={
                              selection?.kind === 'bot'
                                ? { kind: 'bot', sessionId: selection.sessionId }
                                : selection?.kind === 'room'
                                  ? {
                                      kind: 'room',
                                      bots:
                                        workspace?.bots.filter((bot) =>
                                          rows(selection.room.members).some(
                                            (member) => member.profile === bot.profile,
                                          ),
                                        ) ?? [],
                                    }
                                  : undefined
                            }
                            title={title}
                            busy={busy}
                            blocked={actionBlocked}
                            running={running}
                            stopping={stopping}
                            uploads={uploads}
                            onEdit={(value) => {
                              draftEdits.current++;
                              if (selected.current)
                                drafts.current.set(draftKey(selected.current), value);
                            }}
                            onSend={(command) => void send(command)}
                            onStop={() => void stop()}
                            quote={replyQuote}
                            onClearQuote={() => setReply(undefined)}
                            panel={
                              modelPicker &&
                              selection?.kind === 'bot' &&
                              selection.sessionId === modelPicker ? (
                                <ModelPicker
                                  key={modelPicker}
                                  client={client}
                                  sessionId={modelPicker}
                                  onClose={() => setModelPicker(undefined)}
                                  onResult={(output) => {
                                    addCommandReceipt(
                                      commandReceipt(modelPicker, '/model', output, 'model-switch'),
                                    );
                                    setFollowing(true);
                                  }}
                                />
                              ) : undefined
                            }
                            beforeAction={
                              selection?.kind === 'bot' &&
                              dictationAvailable && (
                                <Dictation
                                  key={selection.sessionId}
                                  ref={dictation}
                                  disabled={dictationBlocked}
                                  onActiveChange={() => {
                                    dictated.current = '';
                                  }}
                                  onWords={(words) => showDictated(words)}
                                  onText={(spoken) => {
                                    showDictated(spoken);
                                    dictated.current = '';
                                    sendLatest.current();
                                  }}
                                  onError={setError}
                                />
                              )
                            }
                          >
                            {capabilities.attachments && selection?.kind === 'bot' && (
                              <>
                                <input
                                  ref={attachmentInput}
                                  type="file"
                                  className="sr-only"
                                  tabIndex={-1}
                                  aria-label="Choose attachments"
                                  multiple
                                  onChange={(e) => {
                                    uploads.add([...(e.target.files ?? [])]);
                                    e.target.value = '';
                                  }}
                                />
                                <Menu
                                  label="Add attachment"
                                  placement="composer"
                                  className="flex h-9 shrink-0 items-center self-end pointer-coarse:h-11"
                                  disabled={busy || actionBlocked || uploads.files.length >= 5}
                                  items={[
                                    {
                                      label: 'File',
                                      icon: File,
                                      action: () => {
                                        if (attachmentInput.current) {
                                          attachmentInput.current.accept = '';
                                          attachmentInput.current.click();
                                        }
                                      },
                                    },
                                    {
                                      label: 'Photo',
                                      icon: Image,
                                      action: () => {
                                        if (attachmentInput.current) {
                                          attachmentInput.current.accept =
                                            'image/png,image/jpeg,image/webp';
                                          attachmentInput.current.click();
                                        }
                                      },
                                    },
                                  ]}
                                >
                                  <Icon name="plus" />
                                </Menu>
                              </>
                            )}
                          </ConversationInput>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </Chat>
            <DetailsDock
              open={dockOpen}
              document={!!documentReader.state}
              expanded={documentPage}
              onFrame={restoreDetailsAnchor}
            >
              <div
                id="pebble-details"
                className="pc-details details-panel"
                style={documentReader.state ? { display: 'none' } : undefined}
                inert={!!documentReader.state}
              >
                {detailsContent}
              </div>
              {documentReader.state && (
                <DocumentReader
                  state={documentReader.state}
                  onClose={documentReader.close}
                  onRetry={documentReader.open}
                  expanded={documentPage}
                  onToggleExpanded={phone ? undefined : documentReader.toggleExpanded}
                />
              )}
            </DetailsDock>
          </WorkspacePanels>
          {workDialog && work.catalog && workspace && (
            <Drawer
              title={
                workDialog.kind === 'task' || workDialog.kind === 'new-task'
                  ? 'Task'
                  : 'Project board'
              }
              variant="dialog"
              sizing="content"
              restoreFocus={() =>
                document.querySelector<HTMLElement>(
                  workDialog.kind === 'task'
                    ? `[data-task-id="${CSS.escape(workDialog.id)}"] button`
                    : '.pc-work-header [data-create-task]',
                ) ?? document.querySelector<HTMLElement>('.pc-rail-header [aria-label="New"]')
              }
              onBeforeClose={() => {
                if (!dirtyEditor.current) return true;
                pendingNavigation.current = () => setWorkDialog(undefined);
                setConfirmNavigation(true);
                return false;
              }}
              onClose={() => setWorkDialog(undefined)}
            >
              <WorkDialog
                key={
                  workDialog.kind +
                  ('board' in workDialog ? workDialog.board : '') +
                  ('id' in workDialog ? workDialog.id : '')
                }
                target={workDialog}
                showBoardActions={tasksEnabled}
                visibleBoard={area === 'tasks' ? workBoard : undefined}
                client={client}
                workspace={workspace}
                catalog={work.catalog}
                onDirtyChange={onDirtyChange}
                onNavigate={navigate}
                onClose={() => setWorkDialog(undefined)}
                onSaved={() => {
                  work.reload();
                  setWorkRevision((n) => n + 1);
                }}
                onOpenBoard={(board) => {
                  setWorkBoard(board);
                  setArea('tasks');
                  setOrgOpen(false);
                  setSettings(false);
                  setWorkDialog(undefined);
                  setNav(false);
                }}
              />
            </Drawer>
          )}
          {settings && settingsTab === 'agents' && (
            <Drawer
              title="Edit pebble"
              variant="dialog"
              onBeforeClose={() => {
                if (!dirtyEditor.current) return true;
                pendingNavigation.current = () => setSettings(false);
                setConfirmNavigation(true);
                return false;
              }}
              onClose={() => setSettings(false)}
            >
              {settingsContent}
            </Drawer>
          )}
          {pickingAgents && (
            <Drawer
              title="New pebble"
              variant="dialog"
              onBeforeClose={() => {
                if (!dirtyEditor.current) return true;
                pendingNavigation.current = () => setPickingAgents(false);
                setConfirmNavigation(true);
                return false;
              }}
              onClose={() => setPickingAgents(false)}
            >
              <Suspense fallback={<LoadingBar active label="Loading pebble setup" />}>
                <NewPebble
                  client={client}
                  finish={finishing}
                  state={workspace!}
                  onDirtyChange={onDirtyChange}
                  connected={connectionAvailable}
                  onClose={() => navigate(() => setPickingAgents(false))}
                  onDone={async (profile, introduce) => {
                    await loadRoster(client, true);
                    if (current.current === client) {
                      setPickingAgents(false);
                      if (profile) {
                        const bot = workspaceRef.current?.bots.find((b) => b.profile === profile);
                        if (bot) {
                          await open(bot);
                          if (introduce) {
                            try {
                              await client.invoke('agent.welcome', {
                                profile: bot.profile,
                                id: bot.id,
                              });
                            } catch {
                              setError(
                                'Your agent’s introduction could not be confirmed. Check this chat before requesting another.',
                              );
                            }
                          }
                        }
                      }
                    }
                  }}
                />
              </Suspense>
            </Drawer>
          )}
          <SearchOverlay
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            client={client}
            onBot={(profile, detail) => {
              const bot = bots.find((b) => b.profile === profile);
              if (bot) openFromNavigation(bot, detail);
            }}
            onRoom={openSearchRoom}
            roster={roster}
            rosterAvatar={(entry: RosterEntry) => {
              const bot = entry.kind === 'pebble' && bots.find((b) => b.profile === entry.key);
              const room =
                entry.kind === 'crew' && rooms.find((r) => String(r.room_id) === entry.key);
              return bot ? (
                <PebbleAvatar bot={bot} workspace={workspace} client={client} mainBadge={false} />
              ) : room ? (
                <CrewAvatar room={room} workspace={workspace} client={client} />
              ) : null;
            }}
            onRoster={(entry) => {
              if (entry.kind === 'pebble') {
                const bot = bots.find((b) => b.profile === entry.key);
                if (bot) openFromNavigation(bot);
              } else {
                const room = rooms.find((r) => String(r.room_id) === entry.key);
                if (room) openSearchRoom(room);
              }
            }}
          />
          <AlertDialog
            open={unavailableChat !== undefined}
            onOpenChange={(open) => {
              if (!open) setUnavailableChat(undefined);
            }}
          >
            <AlertDialogContent size="sm">
              <AlertDialogHeader>
                <AlertDialogTitle>Can’t open {unavailableChat}’s chat</AlertDialogTitle>
                <AlertDialogDescription>No active Bot Chat in Hermes.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="justify-items-center group-data-[size=sm]/alert-dialog-content:grid-cols-1">
                <AlertDialogCancel variant="secondary" className="min-w-20 max-md:min-h-11">
                  Close
                </AlertDialogCancel>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog
            open={groupToDelete !== undefined}
            onOpenChange={(open) => {
              if (!open && !deletingGroup) setGroupToDelete(undefined);
            }}
          >
            <AlertDialogContent size="sm">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {groupToDelete?.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently closes the group chat and stops work in it.
                </AlertDialogDescription>
              </AlertDialogHeader>
              {groupDeleteError && (
                <Alert variant="destructive">
                  <AlertDescription>{groupDeleteError}</AlertDescription>
                </Alert>
              )}
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deletingGroup}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={deletingGroup}
                  onClick={(event) => {
                    event.preventDefault();
                    void deleteGroup();
                  }}
                >
                  {deletingGroup ? 'Deleting…' : 'Delete group'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <DiscardChanges
            open={confirmNavigation}
            onOpenChange={setConfirmNavigation}
            onDiscard={() => {
              dirtyEditor.current = false;
              setConfirmNavigation(false);
              pendingNavigation.current?.();
              pendingNavigation.current = undefined;
            }}
          />
          {review && (
            <Drawer title="Review deletion" onClose={closeReview}>
              <RequestReview
                client={client}
                draft={management.reviewDraftFor(review)}
                onDraft={(value) => management.setReviewDraft(review, value)}
                request={review}
                busy={reviewBusy}
                onDecision={(a, c, context) => void decideReview(a, c, context)}
                onInspect={() =>
                  void client
                    .invoke('requests.reconcile', { id: review.id })
                    .then((r) => setError(text(object(r).message)))
                    .catch(fail)
                }
              />
            </Drawer>
          )}
        </main>
      </DocumentActions.Provider>
    </ConnectionRecovery.Provider>
  );
}
