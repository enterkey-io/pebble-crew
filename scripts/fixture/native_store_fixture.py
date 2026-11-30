"""Fixture-only seeding of a disposable native session store on every tested Hermes build.

Hermes 0.23 serves session storage through its storage interface and its ``SessionDB``
forwarder carries only the documented verbs; 0.21 builds only have ``SessionDB``. These
helpers touch synthetic homes created by the smokes, never an owner installation.
"""
from contextlib import contextmanager
from pathlib import Path


def storage_interface():
    try:
        import persistence_assembly
    except ImportError:
        return None
    return persistence_assembly


@contextmanager
def store(home):
    """A writable native store for ``home`` (a disposable fixture profile)."""
    assembly = storage_interface()
    if assembly is None:
        from hermes_state import SessionDB
        db = SessionDB(db_path=Path(home) / 'state.db')
        try:
            yield _Legacy(db)
        finally:
            db.close()
        return
    handle = assembly.open_persistence(assembly.profile_scope(home=Path(home)))
    try:
        yield _Interface(handle)
    finally:
        handle.close()


class _Interface:
    def __init__(self, handle):
        self.handle = handle

    def create_canonical(self, session_id, *, hidden=False):
        from persistence.conversation.sessions import NewSession
        self.handle.sessions.create(NewSession(session_id=session_id, source='cli'))
        self.handle.sessions.set_title(session_id, 'Bot Chat')
        if hidden:
            self.handle.sessions.set_hidden(session_id, True)

    def canonical_id(self):
        record = self.handle.sessions.get_by_title('Bot Chat')
        return str(record.session_id) if record else None

    def set_archived(self, session_id):
        self.handle.sessions.set_archived(session_id, True)

    def tip(self, session_id):
        return str(self.handle.lineage.tip(session_id))

    def append(self, session_id, role, content):
        import time
        from persistence.conversation.messages import NewMessage
        message = NewMessage.from_live({'role': role, 'content': content, 'timestamp': time.time()})
        return int(self.handle.messages.append(session_id, message))

    def rewrite_active(self, session_id):
        """Rewrite the live transcript in place: same messages, new row ids."""
        from persistence.conversation.messages import NewMessage, ReplaceMode
        rows = [NewMessage.from_live(m.as_openai_message()) for m in self.handle.messages.read_conversation(session_id)]
        self.handle.messages.replace_transcript(session_id, rows, ReplaceMode.PRESERVE_EXISTING_ARCHIVE)


class _Legacy:
    def __init__(self, db):
        self.db = db

    def create_canonical(self, session_id, *, hidden=False):
        self.db.create_session(session_id, 'cli')
        self.db.set_session_title(session_id, 'Bot Chat')
        if hidden:
            self.db.set_session_hidden(session_id, True)

    def canonical_id(self):
        row = self.db.get_session_by_title('Bot Chat')
        return row['id'] if row else None

    def set_archived(self, session_id):
        self.db.set_session_archived(session_id, True)

    def tip(self, session_id):
        return self.db.get_compression_tip(session_id)

    def append(self, session_id, role, content):
        return self.db.append_message(session_id, role, content)

    def rewrite_active(self, session_id):
        rows = self.db.get_messages_as_conversation(session_id)
        self.db.replace_messages(session_id, rows, active_only=True)
