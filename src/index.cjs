const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const util = require('node:util')
const ci = require('miniprogram-ci')
const { readInputs, writeOutput } = require('./lib.cjs')

function logProgress(update) {
  if (typeof update === 'string') {
    console.log(`[miniprogram-ci] ${update}`)
    return
  }

  if (update && typeof update === 'object') {
    console.log(`[miniprogram-ci] ${util.inspect(update, { depth: 2, colors: false })}`)
  }
}

async function main() {
  const inputs = readInputs()
  const tempDir = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'wechat-ci-'))
  const privateKeyPath = path.join(tempDir, 'private.key')

  try {
    fs.writeFileSync(privateKeyPath, inputs.privateKey, { mode: 0o600 })

    const project = new ci.Project({
      appid: inputs.appid,
      type: 'miniProgram',
      projectPath: inputs.projectPath,
      privateKeyPath,
      ignores: ['node_modules/**/*']
    })

    console.log(`Uploading ${inputs.projectPath} as ${inputs.version} with CI robot ${inputs.robot}`)

    await ci.upload({
      project,
      version: inputs.version,
      desc: inputs.description,
      robot: inputs.robot,
      setting: inputs.setting,
      onProgressUpdate: logProgress
    })

    writeOutput('version', inputs.version)
    writeOutput('description', inputs.description)
    writeOutput('project-path', inputs.projectPath)
    console.log(`WeChat Mini Program ${inputs.version} uploaded successfully`)
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : error)
  process.exitCode = 1
})

