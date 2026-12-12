const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const pkg = require('./package.json')

const gamesDirs = ['puzzlescript/packages/puzzlescript/games', 'extra-games']
const outputFile = 'libretro-database/dat/PuzzleScript.dat'
const extension = 'pz'
const metaDataKeywords = /^(title|author|homepage)\s+(.+)$/i
const preludeEnd = /^(=+|objects)$/i

function hash(algorithm, contents) {
    return crypto.createHash(algorithm).update(contents).digest('hex').toUpperCase()
}

function quote(value) {
    return `"${String(value).replaceAll('"', '\'')}"`
}

// Reads the title, author and homepage from the prelude, which ends at the first section.
function readMetaData(contents) {
    const out = {}
    for (const line of contents.toString().split(/\r?\n/)) {
        const trimmed = line.trim()
        if (preludeEnd.test(trimmed)) {
            break
        }
        const match = trimmed.match(metaDataKeywords)
        if (match) {
            out[match[1].toLowerCase()] = match[2].trim()
        }
    }
    return out
}

// Returns the homepage as an https:// URL, or null if it isn't a valid web address.
function normalizeHomepage(homepage) {
    const href = 'https://' + homepage.replace(/^https?:\/\//i, '')
    try {
        const url = new URL(href)
        if (url.username || url.password || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname)) {
            return null
        }
    } catch {
        return null
    }
    return href
}

// Prefers script.txt, otherwise uses the only file that isn't a readme.
function findScriptFile(gamePath) {
    const files = fs.readdirSync(gamePath, { withFileTypes: true })
        .filter(file => file.isFile())
        .map(file => file.name)
    if (files.includes('script.txt')) {
        return 'script.txt'
    }
    const candidates = files.filter(file => !/^readme/i.test(file) && path.extname(file) != '.md')
    return candidates.length == 1 ? candidates[0] : null
}

function readGame(gamesDir, slug) {
    const gamePath = path.join(gamesDir, slug)
    const scriptFile = findScriptFile(gamePath)
    if (!scriptFile) {
        console.warn(`Skipping ${slug}: could not determine the script file`)
        return null
    }
    const contents = fs.readFileSync(path.join(gamePath, scriptFile))
    const metaData = readMetaData(contents)
    const homepage = metaData.homepage && normalizeHomepage(metaData.homepage)
    if (metaData.homepage && !homepage) {
        console.warn(`Ignoring ${slug} homepage: ${metaData.homepage}`)
    }
    return {
        name: metaData.title || slug,
        developer: metaData.author,
        homepage,
        id: slug,
        rom: {
            name: `${slug}.${extension}`,
            size: contents.length,
            crc: zlib.crc32(contents).toString(16).toUpperCase().padStart(8, '0'),
            md5: hash('md5', contents),
            sha1: hash('sha1', contents)
        }
    }
}

// Drops games whose rom is identical to another's, keeping a named slug over a gist ID.
function uniqueGames(games) {
    const kept = new Map()
    for (const game of games) {
        const other = kept.get(game.rom.sha1)
        if (!other || (other.id.startsWith('gist-') && !game.id.startsWith('gist-'))) {
            kept.set(game.rom.sha1, game)
        }
    }
    return games.filter(game => {
        const keep = kept.get(game.rom.sha1)
        if (keep != game) {
            console.warn(`Skipping ${game.id}: same rom as ${keep.id}`)
        }
        return keep == game
    })
}

function formatGame(game) {
    const { rom } = game
    let params = ''
    for (const key of ['developer', 'homepage', 'id']) {
        if (game[key]) {
            params += `\n    ${key} ${quote(game[key])}`
        }
    }
    return `
game (
    name ${quote(game.name)}${params}
    rom ( name ${quote(rom.name)} size ${rom.size} crc ${rom.crc.toUpperCase()} md5 ${rom.md5.toUpperCase()} sha1 ${rom.sha1.toUpperCase()} )
)
`
}

function generate() {
    const games = uniqueGames(gamesDirs.flatMap(gamesDir => fs.readdirSync(gamesDir, { withFileTypes: true })
        .filter(file => file.isDirectory())
        .map(file => file.name)
        .sort()
        .map(slug => readGame(gamesDir, slug))
        .filter(Boolean)))

    let datOutput = `clrmamepro (
    name "PuzzleScript"
    description "PuzzleScript"
    version ${quote(pkg.version)}
    homepage ${quote(pkg.homepage)}
    extensions ${quote(extension)}
)
`
    for (const game of games) {
        datOutput += formatGame(game)
    }
    return datOutput
}

module.exports = { generate }

if (require.main === module) {
    fs.writeFileSync(outputFile, generate())
    console.log(`Wrote ${outputFile}`)
}
