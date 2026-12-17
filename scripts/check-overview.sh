#!/usr/bin/env bash
# Fails if any page route is missing from public/overview/index.html.
# Add intentional exclusions to IGNORE. Run by .git/hooks/pre-commit.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
IGNORE="overview version local design box-breathing api components"
routes=$( { for d in app/*/; do n=$(basename "$d"); compgen -G "$d"'page.*' >/dev/null || compgen -G "$d"'*/page.*' >/dev/null && echo "$n"; done
  for d in public/*/; do [ -f "$d/index.html" ] && basename "$d"; done
  for f in public/*.html; do basename "$f" .html; done; } | sort -u)
listed=$(grep -o 'href="/[^"/#?]*' public/overview/index.html | sed 's/href="\///' | sort -u)
missing=$(comm -23 <(echo "$routes") <(echo "$listed") | grep -vxF -f <(tr ' ' '\n' <<<"$IGNORE") || true)
if [ -n "$missing" ]; then
  echo "overview: these pages are not on /overview (public/overview/index.html):" >&2
  echo "$missing" | sed 's/^/  \//' >&2
  echo "Add a card for each (and bump 'Updated'), or add to IGNORE in scripts/check-overview.sh." >&2
  exit 1
fi
