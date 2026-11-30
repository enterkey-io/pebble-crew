"""Read-only access to a profile's native session store on every tested Hermes build.

Hermes 0.23 moved session storage behind its storage interface (``persistence_assembly``)
and reduced ``hermes_state.SessionDB`` to a deprecated forwarder; 0.21 builds only have
``SessionDB``. Both readers here open the existing store read-only: they never create,
migrate, repair or write it. Imported both as ``bot_web.native_store`` and, inside the
native gateway process, as a top-level module, so it has no package-relative imports.
"""
from contextlib import contextmanager
from pathlib import Path

CANONICAL_TITLE = 'Bot Chat'


def storage_interface():
    """Hermes's public storage entry point, or ``None`` on builds that predate it."""
    try:
        import persistence_assembly
    except ImportError:
        return None
    return persistence_assembly


@contextmanager
def reader(home):
    """Yield a read-only view of ``home``'s ``state.db``, or ``None`` when it is absent or a link."""
    path = Path(home) / 'state.db'
    if not path.is_file() or path.is_symlink():
        yield None
        return
    assembly = storage_interface()
    if assembly is None:
        from hermes_state import SessionDB
        db = SessionDB(db_path=path, read_only=True)
        try:
            yield _SessionDBView(db)
        finally:
            db.close()
        return
    with assembly.open_persistence_reader(path) as store:
        yield _StoreView(store)


def wrap(db):
    """The same read verbs over a store Hermes handed us (``server._session_db``): a
    storage-interface handle on 0.23+, a ``SessionDB`` on 0.21."""
    if hasattr(db, 'get_messages'):
        return _SessionDBView(db)
    return _StoreView(db)


class _StoreView:
    """Hermes >= 0.23: the documented storage-interface replacements for the old SessionDB verbs."""

    def __init__(self, store):
        self.store = store

    def canonical(self):
        record = self.store.sessions.get_by_title(CANONICAL_TITLE)
        return record.as_session_row() if record else None

    def session(self, session_id):
        record = self.store.sessions.get(session_id)
        return record.as_session_row() if record else None

    def tip(self, session_id):
        return self.store.lineage.tip(session_id)

    def lineage(self, session_id):
        """Compression lineage, root first through the tip."""
        return list(self.store.lineage.lineage(session_id))

    def messages(self, session_id, *, include_compacted=False, limit=None, offset=0, latest=False,
                 include_lineage=False):
        from persistence.conversation.messages import TranscriptRead, TranscriptView
        view = TranscriptView.DISPLAY if include_compacted else TranscriptView.ACTIVE
        rows = self.store.messages.read_transcript(
            session_id, TranscriptRead(view=view, limit=limit, offset=offset, latest=latest,
                                       include_lineage=include_lineage))
        return [row.as_wire_row() for row in rows]

    def row(self, session_id, row_id):
        """One stored row of the session by id, whatever its visibility, or ``None``."""
        from dataclasses import fields
        from persistence.conversation.messages import RowVisibility
        found = next((r for r in self.store.messages.read_around(session_id, row_id, window=0).window
                      if int(r.id) == row_id), None)
        if found is None:
            return None
        row = {f.name: getattr(found, f.name) for f in fields(found)
               if f.name not in {'visibility', 'compressed_summary'}}
        row.update(id=int(found.id), session_id=str(session_id),
                   active=int(found.visibility is RowVisibility.ACTIVE),
                   compacted=int(found.visibility is RowVisibility.COMPACTION_ARCHIVED))
        if isinstance(row.get('tool_calls'), tuple):
            row['tool_calls'] = list(row['tool_calls']) or None
        if found.compressed_summary:
            row['_compressed_summary'] = True
        return row

    def search(self, query, *, role_filter, limit, offset):
        """Active-row FTS hits as ``{'id', 'session_id', 'role'}``."""
        hits = self.store.search.search_messages(
            query, role_filter=role_filter, include_inactive=False, limit=limit, offset=offset,
            fields={'id', 'session_id', 'role', 'timestamp'})
        return [{'id': int(hit.message_id), 'session_id': str(hit.session_id), 'role': hit.role} for hit in hits]


class _SessionDBView:
    """Hermes 0.21: the SessionDB verbs those builds were tested with."""

    def __init__(self, db):
        self.db = db

    def canonical(self):
        return self.db.get_session_by_title(CANONICAL_TITLE)

    def session(self, session_id):
        return self.db.get_session(session_id)

    def tip(self, session_id):
        return self.db.get_compression_tip(session_id) or session_id

    def lineage(self, session_id):
        return list(self.db.get_compression_lineage(session_id))

    def messages(self, session_id, *, include_compacted=False, limit=None, offset=0, latest=False,
                 include_lineage=False):
        return self.db.get_messages(session_id, include_inactive=False, include_compacted=include_compacted,
                                    limit=limit, offset=offset, latest=latest,
                                    **({'include_ancestors': True} if include_lineage else {}))

    def row(self, session_id, row_id):
        rows = self.db.get_messages_around(session_id, row_id, window=0).get('window', [])
        return next((row for row in rows if row.get('id') == row_id), None)

    def search(self, query, *, role_filter, limit, offset):
        # The private implementation omits the public wrapper's query logging.
        rows = self.db._search_messages_impl(query, role_filter=role_filter, include_inactive=False,
                                             limit=limit, offset=offset, fields={'id', 'session_id', 'role', 'timestamp'})
        return [{'id': row['id'], 'session_id': row['session_id'], 'role': row.get('role')} for row in rows]
