const fs = require('node:fs')
const path = require('node:path')

function getInput(env, name, required = false) {
  const key = `INPUT_${name.replace(/-/g, '_').toUpperCase()}`
  const value = env[key] || ''

  if (required && !value.trim()) {
    throw new Error(`Missing required action input: ${name}`)
  }

  return value
}

function normalizePrivateKey(value) {
  const trimmed = value.trim()
  const normalized = (trimmed.includes('\n')
    ? trimmed
    : trimmed.replace(/\\n/g, '\n')).replace(/\r\n/g, '\n')

  if (!/^-----BEGIN (?:RSA )?PRIVATE KEY-----/.test(normalized) ||
    !/-----END (?:RSA )?PRIVATE KEY-----$/.test(normalized)) {
    throw new Error('private-key is not a valid PEM private key')
  }

  return `${normalized}\n`
}

function parseRobot(value) {
  const robot = Number(value)

  if (!Number.isInteger(robot) || robot < 1 || robot > 30) {
    throw new Error('robot must be an integer from 1 to 30')
  }

  return robot
}

function parseSetting(value) {
  let setting

  try {
    setting = JSON.parse(value || '{}')
  } catch (error) {
    throw new Error(`setting must be valid JSON: ${error.message}`)
  }

  if (!setting || Array.isArray(setting) || typeof setting !== 'object') {
    throw new Error('setting must be a JSON object')
  }

  return setting
}

function resolveProjectPath(workspace, value, appid) {
  const projectPath = path.resolve(workspace, value || 'dist/wx')
  const configPath = path.join(projectPath, 'project.config.json')

  if (!fs.existsSync(configPath)) {
    throw new Error(`project.config.json was not found in ${projectPath}`)
  }

  let config
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  } catch (error) {
    throw new Error(`Unable to read ${configPath}: ${error.message}`)
  }

  if (config.appid && config.appid !== appid) {
    throw new Error(`AppID mismatch: action input is ${appid}, project.config.json contains ${config.appid}`)
  }

  return projectPath
}

function defaultVersion(workspace) {
  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(workspace, 'package.json'), 'utf8'))
    if (packageJson.version) return packageJson.version
  } catch (_) {}

  throw new Error('version is required when package.json has no version')
}

function defaultDescription(env) {
  const runNumber = env.GITHUB_RUN_NUMBER || 'local'
  const shortSha = (env.GITHUB_SHA || 'unknown').slice(0, 7)
  return `GitHub Actions #${runNumber} (${shortSha})`
}

function singleLine(value, name, maxLength) {
  const normalized = value.replace(/\s+/g, ' ').trim()

  if (!normalized) {
    throw new Error(`${name} cannot be empty`)
  }

  if (maxLength && normalized.length > maxLength) {
    throw new Error(`${name} must be ${maxLength} characters or fewer`)
  }

  return normalized
}

function readInputs(env = process.env, workspace = process.cwd()) {
  const appid = getInput(env, 'appid', true).trim()

  return {
    appid,
    privateKey: normalizePrivateKey(getInput(env, 'private-key', true)),
    projectPath: resolveProjectPath(
      workspace,
      getInput(env, 'project-path') || 'dist/wx',
      appid
    ),
    version: singleLine(
      getInput(env, 'version') || defaultVersion(workspace),
      'version',
      64
    ),
    description: singleLine(
      getInput(env, 'description') || defaultDescription(env),
      'description',
      200
    ),
    robot: parseRobot(getInput(env, 'robot') || '1'),
    setting: parseSetting(getInput(env, 'setting') || '{}')
  }
}

function writeOutput(name, value, outputPath = process.env.GITHUB_OUTPUT) {
  if (!outputPath) return
  fs.appendFileSync(outputPath, `${name}=${value}\n`)
}

module.exports = {
  defaultDescription,
  defaultVersion,
  normalizePrivateKey,
  parseRobot,
  parseSetting,
  readInputs,
  resolveProjectPath,
  singleLine,
  writeOutput
}

