// Finds the steps of the running job through the GitHub API.

const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, RUNNER_NAME } =
  process.env;

async function get(path, token) {
  const res = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/actions/${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw Object.assign(new Error(`GitHub API returned ${res.status}`), { status: res.status });
  return res.json();
}

async function fetchJob(token, jobId) {
  if (jobId) return get(`jobs/${jobId}`, token);
  for (let page = 1; ; page++) {
    const { jobs } = await get(
      `runs/${GITHUB_RUN_ID}/attempts/${GITHUB_RUN_ATTEMPT}/jobs?per_page=100&page=${page}`,
      token,
    );
    const job = jobs.find((j) => j.status === "in_progress" && j.runner_name === RUNNER_NAME);
    if (job || jobs.length < 100) return job;
  }
}

/** The API lags behind the runner, so wait until only the current post step is still running. */
export async function loadJob(token, jobId, { tries = 6, waitMs = 1000 } = {}) {
  let job;
  for (let i = 0; i < tries; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, waitMs));
    job = await fetchJob(token, jobId);
    const running = (job?.steps ?? []).filter((s) => s.status === "in_progress");
    if (running.length === 1 && running[0].name.startsWith("Post ")) break;
  }
  return job;
}

// The API cuts times down to whole seconds, so the real moment is half a second later on average.
const at = (time) => Date.parse(time) + 500;

/** `now` is the start of this post step, where recording stopped. */
export function toSteps(apiSteps, now) {
  return apiSteps
    .filter((s) => s.started_at && !(s.status === "in_progress" && s.name.startsWith("Post ")))
    .map((s) => ({
      name: s.name.replace(/(@[0-9a-f]{7})[0-9a-f]{33}\b/g, "$1"), // Actions pinned to a commit.
      start: at(s.started_at),
      end: Math.min(now, s.completed_at ? at(s.completed_at) : now),
      failed: s.conclusion === "failure",
    }))
    .filter((s) => s.end >= s.start);
}
