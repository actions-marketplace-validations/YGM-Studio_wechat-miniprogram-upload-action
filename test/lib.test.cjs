const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const {
  defaultDescription,
  defaultVersion,
  normalizePrivateKey,
  parseRobot,
  parseSetting,
  readInputs,
  resolveProjectPath,
  singleLine
} = require('../src/lib.cjs')

const privateKey = [
  '-----BEGIN PRIVATE KEY-----',
  'dGVzdA==',
  '-----END PRIVATE KEY-----'
].join('\n')

test('normalizePrivateKey accepts multiline and escaped PEM content', () => {
  assert.equal(normalizePrivateKey(privateKey), `${privateKey}\n`)
  assert.equal(normalizePrivateKey(privateKey.replace(/\n/g, '\\n')), `${privateKey}\n`)
  assert.equal(normalizePrivateKey(privateKey.replace(/\n/g, '\r\n')), `${privateKey}\n`)
  assert.throws(() => normalizePrivateKey('invalid'), /valid PEM/)
})

test('parseRobot accepts only robot numbers from 1 to 30', () => {
  assert.equal(parseRobot('1'), 1)
  assert.equal(parseRobot('30'), 30)
  assert.throws(() => parseRobot('0'), /1 to 30/)
  assert.throws(() => parseRobot('1.5'), /1 to 30/)
})

test('parseSetting accepts JSON objects', () => {
  assert.deepEqual(parseSetting('{"es6":true}'), { es6: true })
  assert.throws(() => parseSetting('[]'), /JSON object/)
  assert.throws(() => parseSetting('{'), /valid JSON/)
})

test('resolveProjectPath validates the project AppID', () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'wechat-ci-test-'))
  const projectPath = path.join(workspace, 'dist', 'wx')

  try {
    fs.mkdirSync(projectPath, { recursive: true })
    fs.writeFileSync(
      path.join(projectPath, 'project.config.json'),
      JSON.stringify({ appid: 'wx123' })
    )

    assert.equal(resolveProjectPath(workspace, 'dist/wx', 'wx123'), projectPath)
    assert.throws(
      () => resolveProjectPath(workspace, 'dist/wx', 'wx456'),
      /AppID mismatch/
    )
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true })
  }
})

test('default metadata is stable and single line', () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'wechat-ci-test-'))

  try {
    fs.writeFileSync(path.join(workspace, 'package.json'), JSON.stringify({ version: '1.2.3' }))
    assert.equal(defaultVersion(workspace), '1.2.3')
    assert.equal(
      defaultDescription({ GITHUB_RUN_NUMBER: '42', GITHUB_SHA: 'abcdef123456' }),
      'GitHub Actions #42 (abcdef1)'
    )
    assert.equal(singleLine(' release\n candidate ', 'description', 200), 'release candidate')
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true })
  }
})

test('readInputs returns validated action inputs', () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'wechat-ci-test-'))
  const projectPath = path.join(workspace, 'dist', 'wx')

  try {
    fs.mkdirSync(projectPath, { recursive: true })
    fs.writeFileSync(path.join(workspace, 'package.json'), JSON.stringify({ version: '2.0.0' }))
    fs.writeFileSync(path.join(projectPath, 'project.config.json'), JSON.stringify({ appid: 'wx123' }))

    const result = readInputs({
      INPUT_APPID: 'wx123',
      INPUT_PRIVATE_KEY: privateKey,
      INPUT_PROJECT_PATH: 'dist/wx',
      INPUT_ROBOT: '2',
      INPUT_SETTING: '{"es6":true}'
    }, workspace)

    assert.equal(result.version, '2.0.0')
    assert.equal(result.robot, 2)
    assert.deepEqual(result.setting, { es6: true })
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true })
  }
})

