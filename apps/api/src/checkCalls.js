// npm run calls:check -w apps/api [folder link]
// Checks the "Calls you may need" Drive folder: that it opens for anyone with the link, and that it
// holds at least one recording. Then checks each recording opens too. Exits 1 if anything is wrong,
// so it can run before a deploy.
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { checkDriveFile, listFolderAudio, parseDriveFolderLink } from './lib/drive.js';

loadEnv({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const DEFAULT_FOLDER = 'https://drive.google.com/drive/folders/1WxzJQ7WijA-gVP_t3kIE0bULrsTgnD1L';
const link = process.argv[2] ?? process.env.CALLS_DRIVE_FOLDER ?? DEFAULT_FOLDER;
const folderId = parseDriveFolderLink(link);

if (!folderId) {
  console.error(`✗ "${link}" isn't a Google Drive folder link (https://drive.google.com/drive/folders/...).`);
  process.exit(1);
}

const { status, files } = await listFolderAudio(folderId);
if (status === 'unreachable') {
  console.error('✗ The folder didn’t open. Check the link, and share the folder as “Anyone with the link” (Viewer).');
  process.exit(1);
}
if (status === 'empty') {
  console.error('✗ The folder opens, but has no recordings in it (mp3, m4a, aac, wav, ogg, opus, webm or flac).');
  console.error('  Upload at least one, directly in the folder (not in a subfolder).');
  process.exit(1);
}

console.log(`✓ The folder opens and has ${files.length} recording${files.length === 1 ? '' : 's'}.`);
let broken = 0;
for (const file of files) {
  const result = await checkDriveFile(file.id);
  const mark = result === 'ok' ? '✓' : result === 'unknown' ? '?' : '✗';
  if (result === 'unavailable') broken += 1;
  console.log(`  ${mark} ${file.name}${result === 'unavailable' ? ' (won’t open: check its sharing)' : result === 'unknown' ? ' (Drive didn’t answer)' : ''}`);
}
process.exit(broken ? 1 : 0);
