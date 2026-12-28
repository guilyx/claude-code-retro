/**
 * Flip to true only after `npm publish` has put claude-mixtape on npm.
 * Until then the site must not tell anyone to run `npx claude-mixtape`:
 * an unpublished name can be grabbed by someone else.
 */
export const CLI_PUBLISHED = false;
export const CLI_COMMAND = 'npx claude-mixtape';
