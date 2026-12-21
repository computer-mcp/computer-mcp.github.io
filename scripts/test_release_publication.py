import base64
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import release_publication as publication


class RemoteAPI:
    """Serve the repository's Git data API from the bare fixture remote."""

    def __init__(self, remote):
        self.remote, self.calls, self.verified = remote, [], True

    def git(self, *arguments, data=None, environment=None):
        return subprocess.run(["git", "-C", str(self.remote), *arguments], input=data, check=True,
                              capture_output=True, timeout=10, env=environment).stdout.decode().strip()

    def __call__(self, method, path, body):
        self.calls.append((method, path))
        if (method, path) == ("POST", "/git/blobs"):
            return {"sha": self.git("hash-object", "-w", "--stdin", data=base64.b64decode(body["content"]))}
        if (method, path) == ("POST", "/git/trees"):
            with tempfile.TemporaryDirectory() as directory:
                environment = {**os.environ, "GIT_INDEX_FILE": str(Path(directory) / "index")}
                self.git("read-tree", body["base_tree"], environment=environment)
                for entry in body["tree"]:
                    self.git("update-index", "--add", "--cacheinfo", f"{entry['mode']},{entry['sha']},{entry['path']}",
                             environment=environment)
                return {"sha": self.git("write-tree", environment=environment)}
        if (method, path) == ("POST", "/git/commits"):
            parents = [argument for parent in body["parents"] for argument in ("-p", parent)]
            commit = self.git("-c", "user.name=GitHub", "-c", "user.email=github@example.invalid",
                              "-c", "commit.gpgsign=false", "commit-tree", body["tree"], *parents,
                              "-m", body["message"])
            return {"sha": commit, "verification": {"verified": self.verified}}
        if (method, path) == ("POST", "/git/refs"):
            self.git("update-ref", body["ref"], body["sha"], "0" * 40)
            return {}
        if method == "PATCH" and path.startswith("/git/refs/heads/") and body["force"] is True:
            self.git("update-ref", path.removeprefix("/git/"), body["sha"])
            return {}
        raise AssertionError(f"Unexpected API request {method} {path}")


class ReleasePublication(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        base = Path(temporary.name)
        self.root, self.remote = base / 'source', base / 'remote.git'
        self.root.mkdir()
        self.git(base, 'init', '--bare', str(self.remote))
        self.git(self.root, 'init', '-b', 'master')
        self.git(self.root, 'remote', 'add', 'origin', str(self.remote))
        (self.root / 'public').mkdir()
        self.previous = {'release_tag': 'v1.2.3', 'version': '1.2.3'}
        self.write(self.previous)
        (self.root / '.gitignore').write_text('.cache/\n')
        (self.root / 'index.html').write_text('Website\n')
        self.git(self.root, 'add', '.')
        self.git(self.root, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test',
                 '-c', 'commit.gpgsign=false', 'commit', '-m', 'Fixture')
        self.git(self.root, 'push', 'origin', 'master')
        self.head = self.git(self.root, 'rev-parse', 'HEAD').strip()
        self.current = {'release_tag': 'v1.2.4', 'version': '1.2.4'}
        self.write(self.current)
        self.api = RemoteAPI(self.remote)
        for owner, name, value in ((publication, 'ROOT', self.root), (publication, 'rest', self.api),
                                   (publication, 'verify_record', lambda record: None)):
            patcher = patch.object(owner, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def git(self, root, *args):
        return subprocess.check_output(['git', '-C', str(root), *args], stderr=subprocess.PIPE,
                                       timeout=10).decode()

    def write(self, record):
        (self.root / publication.PATH).write_text(json.dumps(record) + '\n')

    def proposals(self):
        return self.git(self.remote, 'for-each-ref', '--format=%(objectname)',
                        'refs/heads/' + publication.BRANCH).split()

    def test_signed_proposal_contains_only_verified_record_and_preserves_index(self):
        index = (self.root / '.git/index').read_bytes()
        commit, tree = publication.propose(self.head)
        self.assertEqual(self.proposals(), [commit])
        self.assertEqual(self.git(self.root, 'diff', '--name-only', self.head, commit).strip(), publication.PATH)
        self.assertEqual(json.loads(self.git(self.root, 'show', commit + ':' + publication.PATH)), self.current)
        self.assertEqual(self.git(self.root, 'rev-parse', commit + '^{tree}').strip(), tree)
        self.assertEqual(self.git(self.root, 'rev-parse', 'HEAD').strip(), self.head)
        self.assertEqual((self.root / '.git/index').read_bytes(), index)
        self.assertFalse((self.root / '.cache/release-publication/index').exists())

    def test_current_record_does_not_create_a_proposal(self):
        self.write(self.previous)
        self.assertEqual(publication.propose(self.head), (None, None))
        self.assertEqual(self.api.calls, [])

    def test_unpublished_root_needs_no_proposal_and_accepts_first_delivery(self):
        self.previous = {'release_tag': None, 'version': None}
        self.write(self.previous)
        self.git(self.root, 'add', publication.PATH)
        self.git(self.root, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test',
                 '-c', 'commit.gpgsign=false', 'commit', '--amend', '--no-edit')
        self.git(self.root, 'push', '--force', 'origin', 'master')
        self.head = self.git(self.root, 'rev-parse', 'HEAD').strip()
        self.assertEqual(self.git(self.root, 'rev-list', '--count', 'HEAD').strip(), '1')
        self.assertEqual(publication.propose(self.head), (None, None))
        self.assertEqual(self.api.calls, [])
        self.write(self.current)
        commit, _ = publication.propose(self.head)
        self.assertEqual(self.proposals(), [commit])

    def test_unpublished_proposal_has_a_valid_title(self):
        self.write({'release_tag': None, 'version': None})
        commit, _ = publication.propose(self.head)
        self.assertEqual(self.git(self.root, 'log', '-1', '--format=%s', commit).strip(),
                         'Record no published Computer MCP release')

    def test_unsigned_or_changed_official_record_is_not_published(self):
        self.api.verified = False
        with self.assertRaisesRegex(ValueError, 'verified signed'):
            publication.propose(self.head)
        self.assertEqual(self.proposals(), [])
        self.api.calls.clear()
        with patch.object(publication, 'verify_record', side_effect=ValueError('Public digest differs')):
            with self.assertRaisesRegex(ValueError, 'Public digest'):
                publication.propose(self.head)
        self.assertEqual(self.api.calls, [])

    def test_unrelated_changes_or_changed_master_stop_publication(self):
        (self.root / 'index.html').write_text('Unverified source\n')
        with self.assertRaisesRegex(ValueError, 'Only the generated'):
            publication.propose(self.head)
        self.assertEqual(self.api.calls, [])
        (self.root / 'index.html').write_text('Website\n')
        self.git(self.remote, 'update-ref', 'refs/heads/master', '0' * 40, self.head)
        with self.assertRaises(subprocess.CalledProcessError):
            publication.propose(self.head)
        self.assertEqual(self.api.calls, [])

    def test_different_remote_blob_is_rejected_before_branch_write(self):
        with patch.object(publication, 'rest', return_value={'sha': 'a' * 40}):
            with self.assertRaisesRegex(ValueError, 'different release bytes'):
                publication.propose(self.head)
        self.assertEqual(self.proposals(), [])


class ReleaseVerification(unittest.TestCase):
    def test_unpublished_record_verifies_latest_without_a_tag(self):
        for tag in (None, 'v1.2.3'):
            with self.subTest(tag=tag), patch.object(publication.subprocess, 'run') as run:
                publication.verify_record({'release_tag': tag})
                self.assertEqual(run.call_args.args[0][-2:], ['verify-public', tag or 'latest'])
                self.assertTrue(run.call_args.kwargs['check'])


if __name__ == '__main__':
    unittest.main()
