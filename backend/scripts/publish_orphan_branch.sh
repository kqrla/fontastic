#!/bin/sh
# Create an orphan branch that contains only the fontbridge backend.
#
#   sh backend/scripts/publish_orphan_branch.sh [branch-name]
#
# The new branch's root is the contents of backend/, and the compose file is
# rewritten to mount the project root instead of ./backend. Run from the repo
# root. This clears the working tree of the branch it creates, so commit or
# stash anything you care about first.

set -eu

BRANCH="${1:-fontbridge-backend}"
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

if [ -n "$(git status --porcelain)" ]; then
  echo "working tree is dirty; commit or stash first" >&2
  exit 1
fi

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

git archive HEAD backend | tar -x -C "$STAGE"
cp docker-compose.base44.yml "$STAGE/docker-compose.base44.yml"

git checkout --orphan "$BRANCH"
git rm -rf . >/dev/null

cp -R "$STAGE/backend/." .
cp "$STAGE/docker-compose.base44.yml" .
sed -i 's|\${BASE44_PROJECT_ROOT}/backend:/app|${BASE44_PROJECT_ROOT}:/app|' docker-compose.base44.yml

git add -A
git commit -m "feat: fontbridge backend (orphan branch)"

echo
echo "created orphan branch '$BRANCH' with the backend at its root"
echo "push it with: git push -u origin $BRANCH"
