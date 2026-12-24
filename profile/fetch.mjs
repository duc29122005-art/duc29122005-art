import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is unset. Skipping GitHub fetch.');
  process.exit(0);
}

const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url), 'utf8'));
if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(username)) throw new Error('Set a valid GitHub username in profile/config.json.');

async function graphql(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) throw new Error(`GitHub GraphQL returned HTTP ${response.status}.`);
  const result = await response.json();
  if (result.errors?.length) throw new Error(result.errors.map(({ message }) => message).join('\n'));
  return result.data;
}

const to = new Date();
const from = new Date(`${to.toISOString().slice(0, 10)}T00:00:00Z`);
from.setUTCDate(from.getUTCDate() - 364);
const languageFields = 'edges { size node { name color } } pageInfo { endCursor hasNextPage }';
const repositories = [];
let after = null;
let activity;
let followers;
let repoCount;
do {
  const { user } = await graphql(`query ($login: String!, $from: DateTime!, $to: DateTime!, $after: String, $firstPage: Boolean!) {
    user(login: $login) {
      followers @include(if: $firstPage) { totalCount }
      contributionsCollection(from: $from, to: $to) @include(if: $firstPage) {
        totalCommitContributions totalPullRequestContributions totalIssueContributions
        contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
      }
      repositories(first: 50, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC) {
        totalCount pageInfo { endCursor hasNextPage }
        nodes { id name url isFork stargazerCount languages(first: 100) { ${languageFields} } }
      }
    }
  }`, { login: username, from: from.toISOString(), to: to.toISOString(), after, firstPage: after === null });
  if (!user) throw new Error(`GitHub user ${username} was not found.`);
  if (!after) {
    activity = user.contributionsCollection;
    followers = user.followers.totalCount;
    repoCount = user.repositories.totalCount;
  }
  repositories.push(...user.repositories.nodes);
  after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
} while (after);

const languages = new Map();
for (const repo of repositories) {
  if (repo.isFork) continue;
  let page = repo.languages;
  while (page) {
    for (const { size, node: { name, color } } of page.edges) {
      languages.set(name, { name, color, size: (languages.get(name)?.size ?? 0) + size });
    }
    if (!page.pageInfo.hasNextPage) break;
    const { node } = await graphql(`query ($id: ID!, $after: String!) {
      node(id: $id) { ... on Repository { languages(first: 100, after: $after) { ${languageFields} } } }
    }`, { id: repo.id, after: page.pageInfo.endCursor });
    page = node.languages;
  }
}

const calendar = activity.contributionCalendar;
const data = {
  username,
  stats: {
    commits: activity.totalCommitContributions,
    pullRequests: activity.totalPullRequestContributions,
    issues: activity.totalIssueContributions,
    stars: repositories.reduce((total, repo) => total + repo.stargazerCount, 0),
    repos: repoCount,
    followers
  },
  repositories: repositories.map(({ name, url, isFork, stargazerCount }) => ({ name, url, isFork, stars: stargazerCount })),
  languages: [...languages.values()].sort((a, b) => b.size - a.size || a.name.localeCompare(b.name, 'en')),
  totalContributions: calendar.totalContributions,
  days: calendar.weeks.flatMap(week => week.contributionDays)
};
const destination = new URL('data/', import.meta.url);
await mkdir(destination, { recursive: true });
const temporary = new URL(`github-${process.pid}.tmp`, destination);
await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`);
await rename(temporary, new URL('github.json', destination));
console.log(`Saved public GitHub data for ${username}.`);
