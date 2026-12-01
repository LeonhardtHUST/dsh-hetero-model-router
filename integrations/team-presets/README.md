# Team Presets shared-router adapter (reference patch)

Target: `dsh-agent-team-presets@0.3.6`, commit
`b571eb5918a59ffd3536372e6ebb10f759cb60f6`.

This patch is the creation-seam adapter described in the compatibility plan. It
does not replace Team Presets ownership of Teams, members, personas, Skills or
permissions; it only asks the shared `ctx.heteroModelRouter` service for an
exact member route immediately before `startActivation`.

## Apply

```sh
git clone https://github.com/bloodarea/dsh-agent-team-presets.git
cd dsh-agent-team-presets
git checkout b571eb5918a59ffd3536372e6ebb10f759cb60f6
git apply /path/to/0001-shared-router.patch
pnpm install
pnpm typecheck   # requires DSH_CHECKOUT per upstream tooling
pnpm bundle
```

## Binding

The member schema gains an optional `routingMode`:

| `routingMode` | Behavior |
|---|---|
| omitted | legacy: non-empty provider/model = fixed; empty = inherit |
| `fixed` | existing provider/model/effort is validated by the shared router |
| `inherit` | use the parent Session's exact route |
| `policy` | use the active heterogeneous tier's role route |

The adapter sends `binding`, `requestedRoute`, the calling Agent and the spawn
signal to:

```ts
ctx.heteroModelRouter.resolveTeamPresetMember(request)
```

The service performs:

- Session tier resolution.
- Host `subagentModelSelectionPolicy` intersection.
- Exact model/effort capability resolution.
- Fixed-route, inherit and policy binding handling.
- A detached `decisionId`, `policyRevision` and `costModelVersion` for audit.

The returned route is passed through the existing `routeRefusal()` and frozen
into the member snapshot. Team Presets remains the durable snapshot owner.

## Current limits

- The upstream Settings UI is not patched to expose `routingMode`; set it in
  the Team preset JSON/profile patch for now.
- Import/export round-trip fields are not patched to preserve `routingMode`.
- The patch only covers the summoned-member path. The solo-member Session model
  selection still uses the upstream route field and needs a separate adapter.
- `signal` is forwarded, but budget reservation and `DispatchMonitor` settle
  remain observed-only for this external entry.
- The patch was prepared and `git diff --check`/esbuild syntax-checked; it was
  **not** compiled against a full DSH source checkout in this environment.
