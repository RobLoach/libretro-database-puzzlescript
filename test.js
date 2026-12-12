const assert = require('assert')
const datfile = require('robloach-datfile')
const pkg = require('./package.json')
const { generate } = require('./index.js')

const hashes = { crc: 8, md5: 32, sha1: 40 }

datfile.parse(generate()).then(function (database) {
    const [header, ...games] = database
    assert.strictEqual(header.name, 'PuzzleScript', 'Header has the wrong name')
    assert.strictEqual(header.version, pkg.version, 'Header version should match package.json')
    assert.strictEqual(header.extensions, 'pz', 'Header extensions should be pz')
    assert.ok(games.length > 0, 'No games found')

    const romNames = new Set()
    const ids = new Set()
    const sha1s = new Set()
    for (const game of games) {
        assert.ok(game.name, `Game is missing a name: ${JSON.stringify(game)}`)
        assert.strictEqual(game.entries.length, 1, `${game.name} should have one rom`)
        const rom = game.entries[0]
        if (game.homepage) {
            assert.ok(game.homepage.startsWith('https://'), `${game.name} homepage should start with https://`)
        }
        assert.ok(/\.pz$/.test(rom.name), `${game.name} rom should end in .pz`)
        assert.ok(/^[1-9]\d*$/.test(rom.size), `${game.name} has an invalid size`)
        for (const [key, length] of Object.entries(hashes)) {
            assert.ok(new RegExp(`^[0-9A-F]{${length}}$`).test(rom[key]), `${game.name} has an invalid ${key}: ${rom[key]}`)
        }
        assert.ok(!romNames.has(rom.name), `Duplicate rom name: ${rom.name}`)
        romNames.add(rom.name)
        assert.ok(!sha1s.has(rom.sha1), `Duplicate rom: ${game.name}`)
        sha1s.add(rom.sha1)
        if (game.id) {
            assert.ok(!ids.has(game.id), `Duplicate id: ${game.id}`)
            ids.add(game.id)
        }
    }
    console.log(`${games.length} games OK`)
}).catch(function (err) {
    console.error(err.message)
    process.exitCode = 1
})
