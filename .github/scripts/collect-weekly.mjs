import {writeFile} from 'node:fs/promises';
import {githubWeek,parseGithubTrending} from '../../access-server/github-weekly.mjs';

const response = await fetch('https://github.com/trending?since=weekly', {
  headers:{'User-Agent':'Louie-Weekly-Open-Source-Digest', Accept:'text/html', 'Accept-Language':'en-US,en;q=0.9'},
  signal:AbortSignal.timeout(30_000)
});
if (!response.ok) throw Error('GitHub Trending HTTP ' + response.status);
const projects = parseGithubTrending(await response.text());
if (!projects.length) throw Error('GitHub Trending returned no readable repositories');
const now = Date.now();
await writeFile('github-weekly-feed.json', JSON.stringify({
  week:githubWeek(now), collectedAt:new Date(now).toISOString(), projects
}, null, 2) + '\n');
