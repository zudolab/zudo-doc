# PR Preview upload

The PR Checks workflow builds a prebuilt artifact with cf and uploads an
aliased Worker version to the existing adapter-only `zudo-doc-preview` service.
Wrangler still builds the server entry underneath cf. Keep its tool pin equal
to the root pin. The preview configuration comes from the same generated
Wrangler config as the existing service bootstrap; new resources or routing
settings stop the cf build until this translation is reviewed.

The artifact checks run before credentials are available. They require byte
parity against the CI site output, excluding only the private Worker modules
and the assets ignore file. The live job still reconciles the primary
subdomain setting, accepts only the stable PR alias and runs the existing
HTTP smoke tests. This does not change branch previews or production.

To roll back the upload migration, revert the PR workflow and its paired
tooling/test changes together. The previous upload uses the same isolated
Worker and alias; no domain changes, resource migration or manual production
deployment are needed.
