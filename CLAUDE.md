# personal-webpage

## /overview must stay current

`public/overview/index.html` (https://www.grahampaasch.com/overview) is Graham's directory of every
page on the site. Whenever you add, rename, or remove a page (an `app/<route>/` page or a
`public/<route>/index.html`), update the overview in the same commit: add a card in the right
section with a one-line description, mark password pages with the lock, and bump the
"Updated <date>" line. `scripts/check-overview.sh` enforces this; it runs as the git pre-commit
hook and fails the commit if a route is missing. Truly internal routes go in its IGNORE list.
