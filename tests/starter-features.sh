#!/usr/bin/env bash
# Builds the starter in scratch copies and proves the v1.1 features, run from the repository root:
#
#   bash tests/starter-features.sh
#
# A  default starter      no feed, no llms-full.txt, no feed link; sitemap has <lastmod> from git
# B  + examples/journal   feed.xml (2 items, RSS 2.0), feed link in every head, <lastmod> from
#                         frontmatter (`updated`, else `date`)
# C  + team, llmsFull     Person JSON-LD tied to the Organization; llms-full.txt built
# D  planted faults       each new checker warning fires on its fault, and only warns (exit 0)
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
CHECK="$ROOT/plugins/calliope-vox/tools/check-site.mjs"
SITE=https://example.org
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
fail=0
ok()  { echo "  ok    $1"; }
bad() { echo "  FAIL  $1"; fail=1; }
expect() { if eval "$2"; then ok "$1"; else bad "$1"; fi; }

# Reuse installed dependencies when starter/node_modules exists, else install.
prepare() { # name
  local d="$WORK/$1"
  mkdir -p "$d" && (cd "$ROOT/starter" && tar --exclude=node_modules --exclude=dist --exclude=.astro -cf - .) | tar -xf - -C "$d"
  if [ -d "$ROOT/starter/node_modules" ]; then ln -s "$ROOT/starter/node_modules" "$d/node_modules"; else (cd "$d" && npm ci --silent); fi
  echo "$d"
}
commit() { # dir date message
  (cd "$1" && git add -A && GIT_AUTHOR_DATE="$2" GIT_COMMITTER_DATE="$2" git -c user.name=t -c user.email=t@example.org commit -q -m "$3")
}
build() { (cd "$1" && git -C . rev-parse >/dev/null 2>&1; SITE_URL=$SITE npm run build --silent >"$1/build.log" 2>&1) || { cat "$1/build.log"; exit 1; }; }
check() { node "$CHECK" --dist "$1/dist" --site "$SITE" --min-text 150 > "$1/check.log" 2>&1; }
has_warning() { grep -q "^warning .*$2" "$1/check.log"; }

echo "A. default starter"
A=$(prepare a); (cd "$A" && git init -q && echo "dist/" > .gitignore.tmp && rm .gitignore.tmp)
commit "$A" 2026-06-01T10:00:00Z "initial"
printf '\n<!-- reviewed -->\n' >> "$A/src/pages/about/index.astro"; commit "$A" 2026-12-10T09:00:00Z "edit about"
build "$A"; check "$A" || { cat "$A/check.log"; bad "checker passes the default starter"; }
expect "no feed.xml (no collection)"            "[ ! -e $A/dist/feed.xml ]"
expect "no llms-full.txt (off by default)"       "[ ! -e $A/dist/llms-full.txt ]"
expect "no feed link in the head"                "! grep -q 'rel=\"alternate\"' $A/dist/index.html"
expect "home lastmod = its last commit"          "grep -q '<loc>$SITE/</loc><lastmod>2026-06-01' $A/dist/sitemap-0.xml"
expect "about lastmod = its last commit"         "grep -q '<loc>$SITE/about/</loc><lastmod>2026-12-10' $A/dist/sitemap-0.xml"
expect "no 'no feed' warning on a non-blog site" "! has_warning $A 'feed'"
expect "no Person warning on the default pages"  "! has_warning $A 'Person'"

echo "B. + journal (feed, frontmatter lastmod)"
B=$(prepare b); cp -R "$ROOT/starter/examples/journal/src/." "$B/src/"
(cd "$B" && git init -q); commit "$B" 2026-06-01T10:00:00Z "initial"
build "$B"; check "$B" || { cat "$B/check.log"; bad "checker passes the journal site"; }
expect "feed.xml exists"                          "[ -s $B/dist/feed.xml ]"
expect "feed is RSS 2.0 with two items"           "grep -q '<rss version=\"2.0\"' $B/dist/feed.xml && [ \$(grep -o '<item>' $B/dist/feed.xml | wc -l) -eq 2 ]"
expect "feed items link to absolute post URLs"    "grep -q '<link>$SITE/journal/first-post/</link>' $B/dist/feed.xml"
expect "home links the feed (rel=alternate)"      "grep -q '<link rel=\"alternate\" type=\"application/rss+xml\"[^>]*href=\"/feed.xml\"' $B/dist/index.html"
expect "post links the feed too"                  "grep -q 'rel=\"alternate\"' $B/dist/journal/first-post/index.html"
expect "post lastmod = frontmatter updated"       "grep -q '<loc>$SITE/journal/second-post/</loc><lastmod>2026-12-01' $B/dist/sitemap-0.xml"
expect "post lastmod = frontmatter date"          "grep -q '<loc>$SITE/journal/first-post/</loc><lastmod>2026-11-03' $B/dist/sitemap-0.xml"
expect "no 'no feed' warning when a feed exists"  "! has_warning $B 'feed'"
expect "llms-full.txt still off"                  "[ ! -e $B/dist/llms-full.txt ]"

echo "C. + team page, llms-full switched on"
C=$(prepare c); cp -R "$ROOT/starter/examples/journal/src/." "$C/src/"; cp -R "$ROOT/starter/examples/team/src/." "$C/src/"
sed -i.bak 's/llmsFull: false as boolean/llmsFull: true as boolean/' "$C/src/site.config.ts" && rm "$C/src/site.config.ts.bak"
(cd "$C" && git init -q); commit "$C" 2026-06-01T10:00:00Z "initial"
build "$C"; check "$C" || { cat "$C/check.log"; bad "checker passes the team site"; }
expect "llms-full.txt built from the posts"       "grep -q 'Dates that tell the truth' $C/dist/llms-full.txt && grep -q 'complete HTML at every address\|real HTML file' $C/dist/llms-full.txt"
expect "llms-full.txt is not in the sitemap"      "! grep -q llms-full $C/dist/sitemap-0.xml"
expect "two Person items on /team/"               "[ \$(grep -o '\"@type\":\"Person\"' $C/dist/team/index.html | wc -l) -eq 2 ]"
expect "Person worksFor the Organization @id"     "grep -q '\"worksFor\":{\"@id\":\"$SITE/#organization\"}' $C/dist/team/index.html"
expect "no Person warning once marked up"         "! has_warning $C 'Person'"

echo "D. planted faults: each warns, none fails"
fault() { # name, mutation, expected warning regex
  rm -rf "$WORK/bad" && cp -R "$1/dist" "$WORK/bad"
  (cd "$WORK/bad" && eval "$2")
  if node "$CHECK" --dist "$WORK/bad" --site "$SITE" --min-text 150 > "$WORK/bad.log" 2>&1; then rc=0; else rc=$?; fi
  if [ $rc -eq 0 ] && grep -Eq "^warning .*$3" "$WORK/bad.log"; then ok "$4"; else bad "$4 (exit $rc)"; grep -E '^(warning|ERROR)' "$WORK/bad.log" | head -5; fi
}
fault "$C" "sed -i.bak 's#<meta name=\"description\" content=\"[^\"]*\"#<meta name=\"description\" content=\"Too short\"#' about/index.html" "/about/: meta description is 9 characters" "short meta description"
fault "$C" "sed -i.bak \"s#<meta name=\\\"description\\\" content=\\\"[^\\\"]*\\\"#<meta name=\\\"description\\\" content=\\\"\$(printf 'word %.0s' \$(seq 1 45))\\\"#\" about/index.html" "/about/: meta description is 224 characters" "long meta description"
fault "$C" "sed -i.bak 's#<title>[^<]*</title>#<title>About</title>#' about/index.html" "/about/: title is 5 characters" "short title"
fault "$C" "sed -i.bak 's#<lastmod>[^<]*</lastmod>##g' sitemap-0.xml" "sitemap: no <lastmod>" "sitemap without lastmod"
fault "$C" "sed -i.bak 's#<lastmod>[^<]*</lastmod>#<lastmod>2026-12-22</lastmod>#g' sitemap-0.xml" "sitemap: every URL has the same" "same lastmod on every URL (shallow clone symptom)"
fault "$C" "rm feed.xml; sed -i.bak 's#<link rel=\"alternate\"[^>]*>##; s#href=\"/feed.xml\"#href=\"/\"#' index.html journal/*/index.html about/index.html team/index.html journal/index.html" "feed: 2 posts but no RSS" "blog without a feed"
fault "$C" "sed -i.bak 's#<script type=\"application/ld+json\">{\"@context\":\"https://schema.org\",\"@type\":\"Person\"[^<]*</script>##g' team/index.html" "/team/: suggestion: a team page, but no Person" "team page without Person markup"
# A new-style warning never turns an otherwise clean site red; llms-full.txt is never a rule.
rm -rf "$WORK/bad" && cp -R "$B/dist" "$WORK/bad" && rm -f "$WORK/bad/llms.txt"
expect "a site without llms.txt or llms-full.txt passes" "node \"$CHECK\" --dist $WORK/bad --site $SITE --min-text 150 >/dev/null"

echo; [ $fail -eq 0 ] && echo "all starter feature checks passed" || { echo "FAILED"; exit 1; }
