import { resolveHubDir } from './hub.js';
import { linkProject, listProjects, resolveCurrentProject } from './projects.js';

const HELP = `Taskvas — local task board + prototype canvas

Usage: taskvas <command> [options]

Commands:
  project link <slug> [dir] [--name <name>] [--desc <text>]   Link a folder to a hub project (creates it if missing)
  project list                                                List projects in the hub
  where                                                       Print the hub project path linked to the current folder
  help                                                        Show this help

Global options:
  --hub <dir>   Hub directory (default: $TASKVAS_HOME or ~/.taskvas)
`;

function splitHubFlag(args) {
  const rest = [];
  let hub;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--hub') {
      if (i + 1 >= args.length) throw new Error('Option --hub requires a directory.');
      hub = args[i + 1];
      i += 1;
    } else if (arg.startsWith('--hub=')) {
      hub = arg.slice('--hub='.length);
      if (!hub) throw new Error('Option --hub requires a directory.');
    } else {
      rest.push(arg);
    }
  }
  return { hub, rest };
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

export async function main(argv, io = {}) {
  const out = io.stdout || ((line) => console.log(line));
  const err = io.stderr || ((line) => console.error(line));
  const cwd = typeof io.cwd === 'function' ? io.cwd() : io.cwd || process.cwd();
  const env = io.env || process.env;

  try {
    const { hub, rest } = splitHubFlag(argv);
    const hubDir = resolveHubDir({ hub, env });
    const [command, ...args] = rest;

    if (!command || command === 'help' || command === '--help' || command === '-h') {
      out(HELP);
      return 0;
    }

    if (command === 'where') {
      if (args.length > 0) throw new Error('"where" does not take arguments.');
      out(resolveCurrentProject(hubDir, cwd).dir);
      return 0;
    }

    if (command === 'project') return projectCommand(args, { hubDir, cwd, out });

    throw new Error(`Unknown command "${command}". Run "taskvas help".`);
  } catch (error) {
    err(`taskvas: ${error.message}`);
    return 1;
  }
}
