# Can a reusable GitHub workflow fetch files from its own repository at its own ref?

Date: 2026-12-19
Method: one web search (standard mode) while designing `astro-quality.yml` and `astro-deploy.yml`; the GitHub docs pages were returned as search results and summarised, not read in full.

## Question

The shared site checker (`plugins/calliope-vox/tools/check-site.mjs`) lives in this repository. A site's workflow calls `astro-quality.yml@v1`. Can the called workflow get the checker at the same ref (`v1`) automatically?

## Findings

| Claim | Source | Status |
|---|---|---|
| In a called workflow, `actions/checkout` fetches the **caller's** repository, not the called workflow's. | GitHub Docs, Reusable workflows: https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations | reported (search summary of the docs page) |
| The `github` context in a called workflow is the caller's. | Same page | reported |
| No context variable gives the called workflow's own ref or SHA; a workaround reads `job_workflow_ref`/`job_workflow_sha` from the job's OIDC token, which needs `id-token: write` from the caller. | Nextstrain workflow-context action: https://github.com/nextstrain/.github/blob/master/actions/workflow-context/action.yaml | reported |
| Pinning a reusable workflow by commit SHA guarantees everyone runs the same YAML; a tag or branch does not. | GitHub Docs, same page | reported |

## Decision taken

The workflows take an input `tools-ref` (default `v1`) and fetch the checker from `raw.githubusercontent.com/Vorski-Imagineering/calliope-vox/<tools-ref>/...`. Callers keep it equal to the ref they call. The self-test (`starter.yml`) passes the commit SHA. The OIDC route was not used: it would force `id-token: write` on the quality workflow, which has no other need for it.

Confirmed in practice (not on a source): the fetch works for both `v1` and a commit SHA in Actions runs of Vorski-Imagineering/calliope-vox#4 and TheCoherenceCompany/audax.earth#26.
