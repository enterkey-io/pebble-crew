"""Which processes an activation replaces; no services, models or network."""
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
if "bot_web" not in sys.modules:
    spec = importlib.util.spec_from_file_location("bot_web", ROOT / "plugins/bot-web/__init__.py",
        submodule_search_locations=[str(ROOT / "plugins/bot-web")])
    module = importlib.util.module_from_spec(spec)
    sys.modules["bot_web"] = module
    spec.loader.exec_module(module)
from bot_web import host_install
from bot_web.host_install import (activation_report, atomic_write, changed_scopes, checksums_of, plan_update,
                                  release_files, runtime_evidence)
from bot_web.payload import payload_paths
from bot_web.version import VERSION
from bot_web.host_service import restart_plan

BASE = {"host_install.py": "1" * 64, "server.py": "2" * 64,
        "web-runtime/apps/web/dist/index.html": "3" * 64,
        "web-runtime/apps/owner-node/dist/main.mjs": "4" * 64}


class ReleaseActivationTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name).resolve()
        self.addCleanup(self.temporary.cleanup)

    def release(self, name, **changes):
        files = {**BASE, **changes}
        atomic_write(self.root / "releases" / name / "release.json", {"schema": 1, "files": files})
        return name

    def install(self, active, previous):
        atomic_write(self.root / "install.json", {"schema": 1, "origin": "https://owner.example", "web_port": 4001,
            "bridge_port": 4002, "node": "/usr/bin/node", "python": "/usr/bin/python", "hermes_source": "/tmp/hermes",
            "hermes_home": "/tmp/hermes-home", "operator_token": "p" * 43, "active_release": active,
            "previous_release": previous, "supervisor": "external"})

    def test_web_only_release_changes_only_the_web_part(self):
        old = self.release("a" * 24)
        new = self.release("b" * 24, **{"web-runtime/apps/web/dist/index.html": "5" * 64})
        self.assertEqual(changed_scopes(self.root, old, new), {"web"})
        self.assertEqual(changed_scopes(self.root, new, old), {"web"})

    def test_python_change_added_or_removed_file_is_a_plugin_change(self):
        old = self.release("a" * 24)
        self.assertEqual(changed_scopes(self.root, old, self.release("b" * 24, **{"server.py": "6" * 64})), {"plugin"})
        self.assertEqual(changed_scopes(self.root, old, self.release("c" * 24, **{"new_module.py": "7" * 64})), {"plugin"})
        both = self.release("d" * 24, **{"server.py": "6" * 64, "web-runtime/apps/web/dist/index.html": "5" * 64})
        self.assertEqual(changed_scopes(self.root, old, both), {"plugin", "web"})

    def test_unreadable_release_metadata_means_everything_changed(self):
        old = self.release("a" * 24)
        (self.root / "releases" / ("b" * 24)).mkdir(mode=0o700)
        self.assertEqual(changed_scopes(self.root, old, "b" * 24), {"web", "plugin"})
        self.assertEqual(changed_scopes(self.root, old, old), set())

    def test_only_web_changes_replace_a_child_in_place(self):
        self.assertEqual(restart_plan({"web"}), {"owner"})
        self.assertIsNone(restart_plan({"plugin"}))
        self.assertIsNone(restart_plan({"web", "plugin"}))
        self.assertIsNone(restart_plan(set()))
        self.assertIsNone(restart_plan({"unknown"}))

    def test_report_skips_profile_restarts_only_when_every_copy_matches(self):
        self.install(self.release("b" * 24, **{"web-runtime/apps/web/dist/index.html": "5" * 64}),
                     self.release("a" * 24))
        status = {"active_host": {"runtime": {"sha256": "h"}},
                  "profiles": [{"profile": "default", "sha256": "h"}, {"profile": "new", "state": "not-installed"}]}
        with patch.object(host_install, "runtime_status", return_value=status):
            report = activation_report(self.root)
        self.assertEqual(report["changed_parts"], ["web"])
        self.assertEqual(report["runtime_sync_required"], [])
        self.assertIn("no profile restart", report["next"])
        status["profiles"].append({"profile": "sage", "sha256": "old"})
        with patch.object(host_install, "runtime_status", return_value=status):
            report = activation_report(self.root)
        self.assertEqual(report["runtime_sync_required"], ["sage"])
        self.assertIn("sync-runtime --native-idle", report["next"])

    def test_report_never_claims_copies_match_when_status_is_unverified(self):
        self.install(self.release("b" * 24), None)
        with patch.object(host_install, "runtime_status", side_effect=ValueError("identity changed")):
            report = activation_report(self.root)
        self.assertEqual(report["changed_parts"], ["plugin", "web"])
        self.assertEqual(report["runtime_sync_required"], "unknown")


    def package(self, name, *, web="app", python=None):
        """A candidate plugin directory with the real code inventory and a small web runtime."""
        source = self.root / name
        plugin = ROOT / "plugins/bot-web"
        for path in payload_paths(plugin):
            target = source / path.relative_to(plugin)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, target)
        if python:
            (source / "server.py").write_text((source / "server.py").read_text() + python)
        runtime = source / "web-runtime"
        files = {}
        for item in ("package.json", "package-lock.json", "apps/owner-node/dist/main.mjs",
                     "apps/owner-worker/migrations/0001_owner.sql", "apps/web/dist/index.html",
                     "apps/web/dist/_headers", "apps/web/dist/version.json"):
            path = runtime / item
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(web if item.endswith("index.html") else "fixture")
            files[item] = hashlib.sha256(path.read_bytes()).hexdigest()
        (runtime / "payload.json").write_text(json.dumps({"schema": 1, "version": VERSION, "files": files}))
        return source

    def test_plan_for_a_web_only_package_needs_no_gateway_restart(self):
        active = self.package("active")
        release = "a" * 24
        atomic_write(self.root / "releases" / release / "release.json",
                     {"schema": 1, "files": checksums_of(release_files(active))})
        self.install(release, None)
        enrolled = runtime_evidence(active)["sha256"]
        status = {"active_host": {"runtime": {"sha256": enrolled}},
                  "profiles": [{"profile": "default", "sha256": enrolled}, {"profile": "sage", "sha256": enrolled}]}
        with patch.object(host_install, "runtime_status", return_value=status):
            same = plan_update(active, self.root)
            web = plan_update(self.package("web", web="new app"), self.root)
            python = plan_update(self.package("python", python="\n# changed\n"), self.root)
        self.assertEqual(same, {"changed_parts": [], "runtime_sync_required": [], "gateway_restart_required": False})
        self.assertEqual(web, {"changed_parts": ["web"], "runtime_sync_required": [], "gateway_restart_required": False})
        self.assertEqual(python["changed_parts"], ["plugin"])
        self.assertEqual(python["runtime_sync_required"], ["default", "sage"])
        self.assertTrue(python["gateway_restart_required"])


if __name__ == "__main__":
    unittest.main()
