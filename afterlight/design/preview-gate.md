# Preview authorisation

Only a protected Vercel Preview is authorised. Do not publish production, promote a build, change visibility or spend money. A branch name alone did not guarantee the deployment target. A first deployment was routed to production. The project was paused, the deployment withdrawn, and the public alias and the deployment hostname both returned 404.

Before any Vercel build, require both system indicators to name the preview environment. Unknown targets, production, local invocation of the cloud entry point, and contradictory inputs must all fail before assets are generated. Ordinary local CI stays usable. Check the Vercel configuration uses this entry point, verify the remote target and commit and test anonymous access separately. Leave the project paused if public routing is detected.
