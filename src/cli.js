import { resolveHubDir } from './hub.js';
import { linkProject, listProjects, resolveCurrentProject, resolveProjectSlug } from './projects.js';
import { addTask, listTasks, updateTask } from './tasks.js';
import {
  addComment,
  listComments,
  removeComment,
  updateComment,
} from './comments.js';
import { archiveProject, listArchives, restoreArchive } from './archive.js';
import { doctorHub } from './doctor.js';
import { startServer, VERSION } from './server.js';
import { findRunningServer, removeRuntime, stopServer, writeRuntime } from './runtime.js';
import {
  SKILL_TARGETS,
  chooseAgents,
  formatInstallResults,
  formatSkillStatus,
  installSkill,
  parseAgentList,
  skillStatus,
} from './skills.js';

const HELP = `Taskvas — local task board + prototype canvas

Usage: taskvas <command> [options]

Commands:
  start [--port 4317] [--no-open]                             Start the local web server (127.0.0.1)
  stop                                                        Stop the local web server started for this hub
  project link <slug> [dir] [--name <name>] [--desc <text>]   Link a folder to a hub project (creates it if missing)
  project list                                                List projects in the hub
  where                                                       Print the hub project path linked to the current folder
  task add <title> [--desc <text>] [--priority low|medium|high] [--tag <tag>]...
                                                              Add a task to the current project
  task list [--status todo|doing|done|blocked]                List tasks (optionally filtered by status)
  task update <id> [--title <text>] [--desc <text>] [--status <s>] [--priority <p>] [--tag <tag>]...
                                                              Update a task (--tag replaces all tags)
  comment list [--status open|resolved|all] [--prototype <id>] [--json]
                                                              List comments (default: all statuses)
  comment add <text> --prototype <taskId/proto> --frame <name> --x <0..1> --y <0..1>
                [--author human|agent] [--json]               Add a pinned comment to a frame
  comment reply <id> <text> [--author human|agent] [--json]   Reply to a comment
  comment resolve <id> [--json]                               Mark a comment resolved
  comment reopen <id> [--json]                                Reopen a resolved comment
  archive [<slug>] [--note <text>]                            Archive a project to a zip (default: project linked to cwd)
  archive list                                                List archives in the hub
  restore <slug|path.zip>                                     Restore an archive as an active project
  doctor [--strict]                                           Check hub integrity (links, tasks, prototypes, archives; --strict exits 1 on issues)
  skill install [agents...] [--agents <list>] [--all] [--home <dir>]
                                                              Install the @taskvas AI skill for Codex, Claude Code, Antigravity, Hermes, or OpenCode
  skill status [--home <dir>]                                 Show where the @taskvas skill is installed
  help                                                        Show this help

Options:
  --hub <dir>       Hub directory (default: $TASKVAS_HOME or ~/.taskvas)
  --project <slug>  Project for task and comment commands (default: project linked to the current folder)
`;

function splitGlobalFlags(args) {
  const rest = [];
  let hub;
  let project;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--hub') {
      const value = args[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error('Option --hub requires a directory.');
      }
      hub = value;
      i += 1;
    } else if (arg.startsWith('--hub=')) {
      hub = arg.slice('--hub='.length);
      if (!hub) throw new Error('Option --hub requires a directory.');
    } else if (arg === '--project') {
      const value = args[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error('Option --project requires a value.');
      }
      project = value;
      i += 1;
    } else if (arg.startsWith('--project=')) {
      project = arg.slice('--project='.length);
      if (!project) throw new Error('Option --project requires a value.');
    } else {
      rest.push(arg);
    }
  }
  return { hub, project, rest };
}

function parseCommandArgs(args, spec) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (!arg.startsWith('--')) {
      positionals.push(arg);
      continue;
    }
    const body = arg.slice(2);
    const eq = body.indexOf('=');
    const name = eq === -1 ? body : body.slice(0, eq);
    const inline = eq === -1 ? undefined : body.slice(eq + 1);
    const type = spec[name];
    if (!type) throw new Error(`Unknown option --${name}.`);
    if (type === 'boolean') {
      if (inline !== undefined) throw new Error(`Option --${name} does not take a value.`);
      flags[name] = true;
      continue;
    }
    let value = inline;
    if (value === undefined) {
      i += 1;
      value = args[i];
      if (value !== undefined && value.startsWith('--')) {
        throw new Error(`Option --${name} requires a value.`);
      }
    }
    if (value === undefined) throw new Error(`Option --${name} requires a value.`);
    if (type === 'multi') {
      if (!flags[name]) flags[name] = [];
      flags[name].push(value);
    } else {
      flags[name] = value;
    }
  }
  return { positionals, flags };
}

function projectCommand(args, { hubDir, cwd, out }) {
  const [subcommand, ...rest] = args;
  if (subcommand === 'link') {
    const { positionals, flags } = parseCommandArgs(rest, { name: 'string', desc: 'string' });
    if (positionals.length === 0) {
      throw new Error(
        'Usage: taskvas project link <slug> [dir] [--name <name>] [--desc <text>]'
      );
    }
    if (positionals.length > 2) throw new Error('Too many arguments for "project link".');
    const [slug, dir] = positionals;
    const result = linkProject(hubDir, {
      slug,
      dir: dir || cwd,
      name: flags.name,
      description: flags.desc || '',
    });
    out(`${result.created ? 'Created' : 'Linked'} project "${result.slug}" -> ${result.projectDir}`);
    out(`Folder: ${result.dir}`);
    return 0;
  }

  if (subcommand === 'list') {
    const { positionals } = parseCommandArgs(rest, {});
    if (positionals.length > 0) throw new Error('"project list" does not take arguments.');
    const projects = listProjects(hubDir);
    if (projects.length === 0) {
      out('No projects in hub.');
      return 0;
    }
    for (const project of projects) {
      out(`${project.slug.padEnd(24)} ${project.name}`);
    }
    return 0;
  }

  throw new Error(
    subcommand ? `Unknown "project" subcommand "${subcommand}".` : 'Usage: taskvas project <link|list> ...'
  );
}

function taskProject(hubDir, cwd, flags, globalProject) {
  return flags.project || globalProject || resolveProjectSlug(hubDir, cwd);
}

function taskCommand(args, { hubDir, cwd, out, err, project }) {
  const [subcommand, ...rest] = args;

  if (subcommand === 'add') {
    const { positionals, flags } = parseCommandArgs(rest, {
      project: 'string',
      desc: 'string',
      priority: 'string',
      tag: 'multi',
    });
    const title = positionals.join(' ').trim();
    if (!title) {
      throw new Error(
        'Usage: taskvas task add <title> [--desc <text>] [--priority low|medium|high] [--tag <tag>]...'
      );
    }
    const slug = taskProject(hubDir, cwd, flags, project);
    const task = addTask(hubDir, slug, {
      title,
      description: flags.desc === undefined ? '' : flags.desc,
      priority: flags.priority,
      tags: flags.tag === undefined ? [] : flags.tag,
    });
    out(`Created ${task.id}: ${task.title}`);
    return 0;
  }

  if (subcommand === 'list') {
    const { positionals, flags } = parseCommandArgs(rest, { project: 'string', status: 'string' });
    if (positionals.length > 0) throw new Error('"task list" does not take positional arguments.');
    const slug = taskProject(hubDir, cwd, flags, project);
    const { tasks, warnings } = listTasks(hubDir, slug, { status: flags.status });
    for (const warning of warnings) err(`Warning: ${warning.file}: ${warning.message}`);
    if (tasks.length === 0) {
      out(`No tasks in project "${slug}".`);
      return 0;
    }
    for (const task of tasks) {
      const tags = task.tags.length ? `  ${task.tags.map((tag) => `#${tag}`).join(' ')}` : '';
      out(`${task.id}  ${task.status.padEnd(8)} ${task.priority.padEnd(6)} ${task.title}${tags}`);
    }
    return 0;
  }

  if (subcommand === 'update') {
    const { positionals, flags } = parseCommandArgs(rest, {
      project: 'string',
      title: 'string',
      desc: 'string',
      status: 'string',
      priority: 'string',
      tag: 'multi',
    });
    if (positionals.length !== 1) {
      throw new Error(
        'Usage: taskvas task update <id> [--title <text>] [--desc <text>] [--status <s>] [--priority <p>] [--tag <tag>]...'
      );
    }
    const patch = {};
    if (flags.title !== undefined) patch.title = flags.title;
    if (flags.desc !== undefined) patch.description = flags.desc;
    if (flags.status !== undefined) patch.status = flags.status;
    if (flags.priority !== undefined) patch.priority = flags.priority;
    if (flags.tag !== undefined) patch.tags = flags.tag;
    if (Object.keys(patch).length === 0) {
      throw new Error('Nothing to update: pass at least one of --title, --desc, --status, --priority, --tag.');
    }
    const slug = taskProject(hubDir, cwd, flags, project);
    const task = updateTask(hubDir, slug, positionals[0], patch);
    out(`Updated ${task.id}: ${task.status}, ${task.priority}`);
    return 0;
  }

  throw new Error(
    subcommand ? `Unknown "task" subcommand "${subcommand}".` : 'Usage: taskvas task <add|list|update> ...'
  );
}

function parseCoordinate(flags, name) {
  const raw = flags[name];
  if (raw === undefined) {
    throw new Error(
      'Usage: taskvas comment add <text> --prototype <taskId/proto> --frame <name> --x <0..1> --y <0..1> [--author human|agent]'
    );
  }
  const value = typeof raw === 'string' ? Number(raw) : Number.NaN;
  if (raw === '' || !Number.isFinite(value)) {
    throw new Error(`Option --${name} must be a finite number between 0 and 1.`);
  }
  return value;
}

function formatAnchor(anchor) {
  return `(${Number(anchor.x).toFixed(2)}, ${Number(anchor.y).toFixed(2)})`;
}

function oneLineText(value) {
  return String(value).replace(/\s+/g, ' ').trim();
}

function commentProject(hubDir, cwd, project) {
  return project || resolveProjectSlug(hubDir, cwd);
}

function commentCommand(args, { hubDir, cwd, out, project }) {
  const [subcommand, ...rest] = args;
  const slugFor = (flags = {}) => commentProject(hubDir, cwd, flags.project || project);

  if (subcommand === 'list') {
    const { positionals, flags } = parseCommandArgs(rest, {
      project: 'string',
      status: 'string',
      prototype: 'string',
      json: 'boolean',
    });
    if (positionals.length > 0) throw new Error('"comment list" does not take positional arguments.');
    const status = flags.status === undefined || flags.status === 'all' ? undefined : flags.status;
    const slug = slugFor(flags);
    const comments = listComments(hubDir, slug, {
      status,
      prototypeId: flags.prototype,
    });
    if (flags.json) {
      out(JSON.stringify(comments));
      return 0;
    }
    if (comments.length === 0) {
      out(`No comments in project "${slug}".`);
      return 0;
    }
    for (const comment of comments) {
      const replies = comment.replies.length
        ? `  [${comment.replies.length} ${comment.replies.length === 1 ? 'reply' : 'replies'}]`
        : '';
      out(
        `${comment.id}  ${comment.status.padEnd(8)} ${comment.prototypeId}  ${comment.frame}  ` +
          `${formatAnchor(comment.anchor)}  ${comment.author}  ${oneLineText(comment.body)}${replies}`
      );
    }
    return 0;
  }

  if (subcommand === 'add') {
    const { positionals, flags } = parseCommandArgs(rest, {
      project: 'string',
      prototype: 'string',
      frame: 'string',
      x: 'string',
      y: 'string',
      author: 'string',
      json: 'boolean',
    });
    const text = positionals.join(' ').trim();
    if (!text) {
      throw new Error(
        'Usage: taskvas comment add <text> --prototype <taskId/proto> --frame <name> --x <0..1> --y <0..1> [--author human|agent]'
      );
    }
    if (!flags.prototype || !flags.frame) {
      throw new Error(
        'Usage: taskvas comment add <text> --prototype <taskId/proto> --frame <name> --x <0..1> --y <0..1> [--author human|agent]'
      );
    }
    const anchor = { x: parseCoordinate(flags, 'x'), y: parseCoordinate(flags, 'y') };
    const comment = addComment(hubDir, slugFor(flags), {
      prototypeId: flags.prototype,
      frame: flags.frame,
      anchor,
      body: text,
      author: flags.author === undefined ? 'agent' : flags.author,
    });
    if (flags.json) {
      out(JSON.stringify(comment));
      return 0;
    }
    out(
      `Added ${comment.id}: ${comment.prototypeId} ${comment.frame} ${formatAnchor(comment.anchor)}`
    );
    return 0;
  }

  if (subcommand === 'reply') {
    const { positionals, flags } = parseCommandArgs(rest, {
      project: 'string',
      author: 'string',
      json: 'boolean',
    });
    const id = positionals[0];
    const text = positionals.slice(1).join(' ').trim();
    if (!id || !text) {
      throw new Error('Usage: taskvas comment reply <id> <text> [--author human|agent] [--json]');
    }
    const comment = updateComment(hubDir, slugFor(flags), id, {
      reply: { body: text, author: flags.author === undefined ? 'agent' : flags.author },
    });
    if (flags.json) {
      out(JSON.stringify(comment));
      return 0;
    }
    out(
      `Replied to ${comment.id} (${comment.replies.length} ${comment.replies.length === 1 ? 'reply' : 'replies'}).`
    );
    return 0;
  }

  if (subcommand === 'resolve' || subcommand === 'reopen') {
    const { positionals, flags } = parseCommandArgs(rest, {
      project: 'string',
      json: 'boolean',
    });
    if (positionals.length !== 1) {
      throw new Error(`Usage: taskvas comment ${subcommand} <id> [--json]`);
    }
    const status = subcommand === 'resolve' ? 'resolved' : 'open';
    const comment = updateComment(hubDir, slugFor(flags), positionals[0], { status });
    if (flags.json) {
      out(JSON.stringify(comment));
      return 0;
    }
    out(`${subcommand === 'resolve' ? 'Resolved' : 'Reopened'} ${comment.id}.`);
    return 0;
  }

  throw new Error(
    subcommand
      ? `Unknown "comment" subcommand "${subcommand}".`
      : 'Usage: taskvas comment <list|add|reply|resolve|reopen> ...'
  );
}

function archiveCommand(args, { hubDir, cwd, out, err }) {
  const [subcommand, ...rest] = args;

  if (subcommand === 'list') {
    const { positionals } = parseCommandArgs(rest, {});
    if (positionals.length > 0) throw new Error('"archive list" does not take arguments.');
    const { archives, warnings } = listArchives(hubDir);
    for (const warning of warnings) err(`Warning: ${warning.file}: ${warning.message}`);
    if (archives.length === 0) {
      out('No archives in hub.');
      return 0;
    }
    for (const archive of archives) {
      const note = archive.note ? `  "${archive.note}"` : '';
      const counts = archive.counts;
      out(
        `${archive.file}  ${archive.slug}  ${archive.name}  ${archive.archivedAt}  ` +
          `${counts.tasks} tasks (${counts.done} done)  ${counts.prototypes} prototypes${note}`
      );
    }
    return 0;
  }

  const { positionals, flags } = parseCommandArgs(args, { note: 'string' });
  if (positionals.length > 1) throw new Error('Too many arguments for "archive".');
  const slug = positionals[0] || resolveProjectSlug(hubDir, cwd);
  const result = archiveProject(hubDir, slug, { note: flags.note || '' });
  out(`Archived "${result.manifest.slug}" -> ${result.file}`);
  out(
    `Tasks: ${result.manifest.counts.tasks} (${result.manifest.counts.done} done), ` +
      `prototypes: ${result.manifest.counts.prototypes}`
  );
  if (result.snapshot && !result.snapshot.ok) {
    err(`Warning: hub snapshot failed: ${result.snapshot.error}`);
  }
  return 0;
}

function restoreCommand(args, { hubDir, out, err }) {
  const { positionals, flags } = parseCommandArgs(args, { force: 'boolean' });
  if (positionals.length !== 1) {
    throw new Error('Usage: taskvas restore <slug|path.zip>');
  }
  const result = restoreArchive(hubDir, positionals[0], { force: Boolean(flags.force) });
  out(`Restored "${result.slug}" -> ${result.dir}`);
  if (result.snapshot && !result.snapshot.ok) {
    err(`Warning: hub snapshot failed: ${result.snapshot.error}`);
  }
  return 0;
}

function doctorCommand(args, { hubDir, out }) {
  const { positionals, flags } = parseCommandArgs(args, { strict: 'boolean' });
  if (positionals.length > 0) throw new Error('"doctor" does not take arguments.');
  const report = doctorHub(hubDir);
  out(`Hub: ${hubDir}`);
  if (report.ok) {
    out('No issues found.');
    return 0;
  }
  out(`Found ${report.issues.length} issue(s):`);
  for (const issue of report.issues) {
    out(`  [${issue.code}] ${issue.message}`);
  }
  return flags.strict ? 1 : 0;
}

async function startCommand(args, { hubDir, out }) {
  const { positionals, flags } = parseCommandArgs(args, { port: 'string', 'no-open': 'boolean' });
  if (positionals.length > 0) throw new Error('"start" does not take positional arguments.');
  let port = 4317;
  if (flags.port !== undefined) {
    if (!/^\d+$/.test(flags.port)) throw new Error(`Invalid port ${JSON.stringify(flags.port)} (expected 0-65535).`);
    port = Number(flags.port);
    if (port < 0 || port > 65535) throw new Error(`Invalid port ${flags.port} (expected 0-65535).`);
  }
  const existing = await findRunningServer(hubDir);
  if (existing) {
    throw new Error(
      `Taskvas is already running at ${existing.url} (pid ${existing.pid}). Run "taskvas stop" first.`
    );
  }
  const server = await startServer({ hubDir, port, open: !flags['no-open'] });
  writeRuntime(hubDir, {
    pid: process.pid,
    host: server.host,
    port: server.port,
    url: server.url,
    version: VERSION,
    startedAt: new Date().toISOString(),
  });
  let stopping = false;
  const shutdown = async (code) => {
    if (stopping) return;
    stopping = true;
    removeRuntime(hubDir, process.pid);
    try {
      await server.close();
    } finally {
      process.exit(code);
    }
  };
  process.once('SIGINT', () => {
    shutdown(130);
  });
  process.once('SIGTERM', () => {
    shutdown(143);
  });
  out(`Taskvas running at ${server.url}`);
  out(`Hub: ${hubDir}`);
  out('Stop with: taskvas stop');
  return 0;
}

async function stopCommand(args, { hubDir, out }) {
  const { positionals } = parseCommandArgs(args, {});
  if (positionals.length > 0) throw new Error('"stop" does not take positional arguments.');
  const result = await stopServer({ hubDir });
  if (result.stopped) {
    out(`Stopped Taskvas at ${result.url} (pid ${result.pid}).`);
  } else if (result.reason === 'stale') {
    out('Taskvas is not running (removed stale server record).');
  } else {
    out('Taskvas is not running.');
  }
  return 0;
}

async function skillCommand(args, { out }) {
  const [subcommand, ...rest] = args;
  const spec = { agents: 'string', agent: 'multi', all: 'boolean', home: 'string' };

  if (subcommand === 'install') {
    const { positionals, flags } = parseCommandArgs(rest, spec);
    const home = flags.home;
    let targets;
    if (flags.all) {
      targets = [...SKILL_TARGETS];
    } else {
      const selected = [
        ...positionals,
        ...(flags.agent || []),
        ...(flags.agents === undefined ? [] : [flags.agents]),
      ];
      if (selected.length === 0) {
        targets = await chooseAgents({ home });
        if (targets.length === 0) {
          out('No agents selected; nothing installed.');
          return 0;
        }
      } else {
        targets = parseAgentList(selected, SKILL_TARGETS);
      }
    }
    const results = installSkill({ targets, home });
    out('Taskvas @taskvas skill:');
    out(formatInstallResults(results));
    return 0;
  }

  if (subcommand === 'status' || subcommand === 'list') {
    const { positionals, flags } = parseCommandArgs(rest, { home: 'string' });
    if (positionals.length > 0) throw new Error('"skill status" does not take positional arguments.');
    out('Taskvas @taskvas skill:');
    out(formatSkillStatus(skillStatus({ home: flags.home })));
    return 0;
  }

  throw new Error(
    subcommand
      ? `Unknown "skill" subcommand "${subcommand}".`
      : 'Usage: taskvas skill <install|status> ...'
  );
}

export async function main(argv, io = {}) {
  const out = io.stdout || ((line) => console.log(line));
  const err = io.stderr || ((line) => console.error(line));
  const cwd = typeof io.cwd === 'function' ? io.cwd() : io.cwd || process.cwd();
  const env = io.env || process.env;

  try {
    const { hub, project, rest } = splitGlobalFlags(argv);
    const hubDir = resolveHubDir({ hub, env });
    const [command, ...args] = rest;

    if (!command || command === 'help' || command === '--help' || command === '-h') {
      out(HELP);
      return 0;
    }
    if (project && command !== 'task' && command !== 'comment') {
      throw new Error(
        'Option --project is only valid for task commands and comment commands.'
      );
    }

    if (command === 'where') {
      if (args.length > 0) throw new Error('"where" does not take arguments.');
      out(resolveCurrentProject(hubDir, cwd).dir);
      return 0;
    }

    if (command === 'start') return await startCommand(args, { hubDir, out });
    if (command === 'stop') return await stopCommand(args, { hubDir, out });
    if (command === 'project') return projectCommand(args, { hubDir, cwd, out });
    if (command === 'task') return taskCommand(args, { hubDir, cwd, out, err, project });
    if (command === 'comment') return commentCommand(args, { hubDir, cwd, out, project });
    if (command === 'archive') return archiveCommand(args, { hubDir, cwd, out, err });
    if (command === 'restore') return restoreCommand(args, { hubDir, out, err });
    if (command === 'doctor') return doctorCommand(args, { hubDir, out });
    if (command === 'skill') return await skillCommand(args, { out });

    throw new Error(`Unknown command "${command}". Run "taskvas help".`);
  } catch (error) {
    err(`taskvas: ${error.message}`);
    return 1;
  }
}
